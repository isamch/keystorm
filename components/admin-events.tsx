'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  CalendarDays,
  Check,
  Clock3,
  Copy,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'

import { AdminPagination, useAdminPagination } from '@/components/admin-controls'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EventCountdown, useEventClock } from '@/components/events/event-countdown'
import { EventStatusBadge } from '@/components/events/event-status-badge'
import { EVENT_THEME_STYLES } from '@/components/events/event-theme'
import {
  EVENT_KIND_LABELS,
  EVENT_STATUS_LABELS,
  EVENT_THEME_LABELS,
  deleteAdminEvent,
  fetchAdminEvents,
  saveAdminEvent,
  slugifyEventTitle,
  type EventInput,
  type EventKind,
  type EventStatus,
  type EventTheme,
  type PlatformEvent,
} from '@/lib/events'

function toLocalInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function fromLocalInput(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toISOString()
}

function dateLabel(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function blankEvent(): EventInput {
  return {
    id: null,
    slug: '',
    title: '',
    tagline: '',
    description: '',
    theme: 'aurora',
    kind: 'challenge',
    startsAt: toLocalInput(new Date(Date.now() + 60 * 60 * 1000)),
    endsAt: toLocalInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
    ctaLabel: 'Enter the arena',
    ctaHref: '/play',
    rewardMultiplier: 1.5,
    published: false,
    featured: false,
  }
}

function toDraft(row: PlatformEvent): EventInput {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    description: row.description,
    theme: row.theme,
    kind: row.kind,
    startsAt: toLocalInput(new Date(row.startsAt)),
    endsAt: toLocalInput(new Date(row.endsAt)),
    ctaLabel: row.ctaLabel,
    ctaHref: row.ctaHref,
    rewardMultiplier: row.rewardMultiplier,
    published: row.published,
    featured: row.featured,
  }
}

function previewStatus(draft: EventInput): EventStatus {
  if (!draft.published) return 'draft'
  const start = new Date(draft.startsAt).getTime()
  const end = new Date(draft.endsAt).getTime()
  const now = Date.now()
  if (now < start) return 'scheduled'
  if (now >= end) return 'finished'
  return 'live'
}

export function EventsPane() {
  const [rows, setRows] = useState<PlatformEvent[]>([])
  const [total, setTotal] = useState(0)
  const [serverNow, setServerNow] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | EventStatus>('all')
  const [reload, setReload] = useState(0)
  const [draft, setDraft] = useState<EventInput | null>(null)
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<PlatformEvent | null>(null)
  const [deleting, setDeleting] = useState(false)

  const { page, setPage, pageSize, setPageSize, offset, reset } = useAdminPagination(total, 10)
  const now = useEventClock(serverNow)

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(searchInput.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    reset()
  }, [query, statusFilter, reset])

  useEffect(() => {
    let active = true
    setLoading(true)
    void fetchAdminEvents(query, statusFilter, pageSize, offset).then((next) => {
      if (!active) return
      setLoading(false)
      if (!next) {
        setError('Could not load events. Is migration 0039 applied?')
        return
      }
      setError(null)
      setRows(next.rows)
      setTotal(next.total)
      setServerNow(next.now)
    })
    return () => {
      active = false
    }
  }, [query, statusFilter, pageSize, offset, reload])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  const refresh = useCallback(() => setReload((value) => value + 1), [])

  const startNew = () => {
    setDraft(blankEvent())
    setError(null)
    setNotice(null)
  }

  const startEdit = (row: PlatformEvent) => {
    setDraft(toDraft(row))
    setError(null)
    setNotice(null)
  }

  const duplicate = (row: PlatformEvent) => {
    setDraft({
      ...toDraft(row),
      id: null,
      title: `${row.title} (copy)`.slice(0, 90),
      slug: `${row.slug}-copy`.slice(0, 80),
      startsAt: toLocalInput(new Date(Date.now() + 60 * 60 * 1000)),
      endsAt: toLocalInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
      published: false,
      featured: false,
    })
    setNotice('Copied into a new draft. Review the dates before publishing.')
  }

  const patch = (values: Partial<EventInput>) => {
    setDraft((current) => (current ? { ...current, ...values } : current))
  }

  const save = async () => {
    if (!draft) return
    setSaving(true)
    setError(null)
    setNotice(null)
    const result = await saveAdminEvent({
      ...draft,
      startsAt: fromLocalInput(draft.startsAt),
      endsAt: fromLocalInput(draft.endsAt),
    })
    setSaving(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    const created = !draft.id
    setDraft(null)
    if (created) reset()
    setNotice(created ? 'Event created.' : 'Event updated.')
    refresh()
  }

  const remove = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setError(null)
    setNotice(null)
    const result = await deleteAdminEvent(pendingDelete.id)
    setDeleting(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    if (draft?.id === pendingDelete.id) setDraft(null)
    setNotice(`“${pendingDelete.title}” deleted.`)
    setPendingDelete(null)
    refresh()
  }

  const field =
    'mt-1 w-full rounded-lg border border-line bg-ink/60 px-3 py-2 text-sm text-fg outline-none placeholder:text-faint focus:border-warm/60'
  const theme = draft ? EVENT_THEME_STYLES[draft.theme] : EVENT_THEME_STYLES.aurora

  return (
    <div className="mt-6 space-y-5">
      <section className="overflow-hidden rounded-xl border border-line bg-panel/70">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
          <div>
            <h2 className="inline-flex items-center gap-2 text-lg font-bold">
              <Sparkles className="h-4 w-4 text-warm" aria-hidden />
              Platform events
            </h2>
            <p className="mt-0.5 text-xs text-mute">
              Time-limited surges that appear in the global banner and can multiply qualifying rewards.
            </p>
          </div>
          {!draft && (
            <button
              type="button"
              onClick={startNew}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-warm px-3 text-xs font-bold text-warm-ink"
            >
              <Plus className="h-3.5 w-3.5" /> New event
            </button>
          )}
        </div>

        {error && (
          <p className="mx-5 mt-4 rounded-lg border border-err/30 bg-err/10 px-3 py-2 text-xs text-err">{error}</p>
        )}
        {notice && (
          <p className="mx-5 mt-4 inline-flex items-center gap-2 rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-xs text-ok">
            <Check className="h-3.5 w-3.5" /> {notice}
          </p>
        )}

        {draft ? (
          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">{draft.id ? 'Edit event' : 'New event'}</h3>
                <p className="mt-0.5 text-xs text-mute">
                  Preview status: <span className="font-semibold text-dim">{EVENT_STATUS_LABELS[previewStatus(draft)]}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-mute hover:text-fg"
              >
                <X className="h-3.5 w-3.5" /> Close
              </button>
            </div>

            <div className={`mt-4 overflow-hidden rounded-xl border ${theme.border} bg-gradient-to-br ${theme.gradient} p-4`}>
              <div className="flex flex-wrap items-center gap-2">
                <EventStatusBadge status={previewStatus(draft)} />
                <span className="rounded-full border border-white/10 bg-black/20 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.15em] text-mute">
                  {EVENT_KIND_LABELS[draft.kind]}
                </span>
                {draft.featured && (
                  <span className="rounded-full border border-warm/30 bg-warm/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-warm">
                    Featured
                  </span>
                )}
              </div>
              <p className="mt-3 truncate text-lg font-black text-fg">{draft.title || 'Untitled event'}</p>
              <p className="mt-1 line-clamp-2 text-xs text-dim">{draft.tagline || 'Your tagline appears here.'}</p>
              {draft.rewardMultiplier > 1 && (
                <p className={`mt-2 inline-flex items-center gap-1 text-[11px] font-bold ${theme.text}`}>
                  <Sparkles className="h-3 w-3" aria-hidden />×{draft.rewardMultiplier} reward multiplier
                </p>
              )}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-dim">
                Title
                <input
                  value={draft.title}
                  onChange={(event) => {
                    const title = event.target.value
                    const auto = !draft.id && (!draft.slug || draft.slug === slugifyEventTitle(draft.title))
                    patch({ title, ...(auto ? { slug: slugifyEventTitle(title) } : {}) })
                  }}
                  maxLength={90}
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Slug
                <input
                  value={draft.slug}
                  onChange={(event) => patch({ slug: slugifyEventTitle(event.target.value) })}
                  placeholder="storm-surge"
                  maxLength={80}
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim sm:col-span-2">
                Tagline
                <input
                  value={draft.tagline}
                  onChange={(event) => patch({ tagline: event.target.value })}
                  maxLength={220}
                  placeholder="One line that sells the event"
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim sm:col-span-2">
                Description
                <textarea
                  value={draft.description}
                  onChange={(event) => patch({ description: event.target.value })}
                  rows={5}
                  maxLength={5000}
                  placeholder="Use blank lines to separate paragraphs."
                  className={`${field} resize-y`}
                />
              </label>

              <div className="sm:col-span-2">
                <span className="text-xs font-semibold text-dim">Theme</span>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {(Object.keys(EVENT_THEME_LABELS) as EventTheme[]).map((id) => {
                    const style = EVENT_THEME_STYLES[id]
                    const selected = draft.theme === id
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => patch({ theme: id })}
                        aria-pressed={selected}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                          selected ? 'border-warm/50 bg-warm/10 text-fg' : 'border-line bg-ink/40 text-mute hover:text-fg'
                        }`}
                      >
                        <span className={`h-4 w-4 rounded-full bg-gradient-to-br ${style.swatch}`} aria-hidden />
                        {EVENT_THEME_LABELS[id]}
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="text-xs font-semibold text-dim">
                Kind
                <select
                  value={draft.kind}
                  onChange={(event) => patch({ kind: event.target.value as EventKind })}
                  className={field}
                >
                  {(Object.keys(EVENT_KIND_LABELS) as EventKind[]).map((kind) => (
                    <option key={kind} value={kind}>
                      {EVENT_KIND_LABELS[kind]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-dim">
                Reward multiplier
                <input
                  type="number"
                  min={1}
                  max={5}
                  step={0.25}
                  value={draft.rewardMultiplier}
                  onChange={(event) => patch({ rewardMultiplier: Number(event.target.value) })}
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Starts
                <input
                  type="datetime-local"
                  value={draft.startsAt}
                  onChange={(event) => patch({ startsAt: event.target.value })}
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Ends
                <input
                  type="datetime-local"
                  value={draft.endsAt}
                  onChange={(event) => patch({ endsAt: event.target.value })}
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                CTA label
                <input
                  value={draft.ctaLabel}
                  onChange={(event) => patch({ ctaLabel: event.target.value })}
                  maxLength={40}
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                CTA link
                <input
                  value={draft.ctaHref}
                  onChange={(event) => patch({ ctaHref: event.target.value })}
                  maxLength={300}
                  placeholder="/play"
                  className={field}
                />
              </label>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-ink/40 px-3 py-3">
                <input
                  type="checkbox"
                  checked={draft.published}
                  onChange={(event) => patch({ published: event.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-[var(--warm)]"
                />
                <span>
                  <span className="block text-xs font-bold text-fg">Published</span>
                  <span className="mt-0.5 block text-[11px] text-mute">
                    Shows on the public events page and banner while live.
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-ink/40 px-3 py-3">
                <input
                  type="checkbox"
                  checked={draft.featured}
                  onChange={(event) => patch({ featured: event.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-[var(--warm)]"
                />
                <span>
                  <span className="block text-xs font-bold text-fg">Featured</span>
                  <span className="mt-0.5 block text-[11px] text-mute">
                    The banner prefers featured live events over other live events.
                  </span>
                </span>
              </label>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-warm px-3 text-xs font-bold text-warm-ink disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {draft.id ? 'Save changes' : 'Create event'}
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="inline-flex h-9 items-center rounded-lg border border-line px-3 text-xs font-semibold text-mute hover:text-fg"
              >
                Cancel
              </button>
              {draft.id && draft.published && (
                <Link
                  href={`/events/${draft.slug}`}
                  target="_blank"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-semibold text-mute hover:text-fg"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> View public page
                </Link>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 border-b border-line px-5 py-3">
              <label className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mute" />
                <input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search title, slug, or tagline"
                  data-admin-search
                  className="h-9 w-full rounded-lg border border-line bg-ink/60 pl-8 pr-3 text-sm text-fg outline-none placeholder:text-faint focus:border-warm/60"
                />
              </label>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as 'all' | EventStatus)}
                className="h-9 rounded-lg border border-line bg-ink/60 px-3 text-sm text-dim outline-none focus:border-warm/60"
              >
                <option value="all">All statuses</option>
                <option value="live">Live</option>
                <option value="scheduled">Scheduled</option>
                <option value="draft">Draft</option>
                <option value="finished">Finished</option>
              </select>
              {(searchInput || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('')
                    setStatusFilter('all')
                  }}
                  className="h-9 rounded-lg border border-line px-3 text-xs font-semibold text-mute transition-colors hover:text-fg"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="divide-y divide-line/60" aria-busy={loading}>
              {loading && rows.length === 0 ? (
                <div className="flex items-center justify-center gap-2 px-5 py-10 text-xs text-mute">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading events…
                </div>
              ) : rows.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-mute" aria-hidden />
                  <p className="mt-2 text-xs text-mute">
                    {searchInput || statusFilter !== 'all'
                      ? 'No events match these filters.'
                      : 'No events yet. Create the first surge.'}
                  </p>
                </div>
              ) : (
                rows.map((row) => {
                  const style = EVENT_THEME_STYLES[row.theme]
                  const target = row.status === 'scheduled' ? row.startsAt : row.endsAt
                  return (
                    <div
                      key={row.id}
                      className={`flex flex-wrap items-start gap-3 px-5 py-4 transition-colors hover:bg-raise/30 ${
                        loading ? 'opacity-60' : ''
                      }`}
                    >
                      <span className={`mt-1 h-8 w-1.5 shrink-0 rounded-full bg-gradient-to-b ${style.swatch}`} aria-hidden />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <EventStatusBadge status={row.status} />
                          {row.featured && (
                            <span className="rounded-full border border-warm/25 bg-warm/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-warm">
                              Featured
                            </span>
                          )}
                          {row.rewardMultiplier > 1 && (
                            <span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${style.chip}`}>
                              ×{row.rewardMultiplier}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 truncate text-sm font-bold text-fg">{row.title}</p>
                        <p className="truncate text-[11px] text-mute">
                          /events/{row.slug} · {EVENT_KIND_LABELS[row.kind]}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mute">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3 w-3" aria-hidden />
                            {dateLabel(row.startsAt)} → {dateLabel(row.endsAt)}
                          </span>
                          {row.status === 'live' || row.status === 'scheduled' ? (
                            <span className="inline-flex items-center gap-1">
                              <Clock3 className="h-3 w-3" aria-hidden />
                              {row.status === 'live' ? 'Ends in' : 'Starts in'}
                              <EventCountdown endsAt={target} now={now} compact />
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {row.published ? (
                          <Link
                            href={`/events/${row.slug}`}
                            target="_blank"
                            aria-label={`Open ${row.title}`}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute transition-colors hover:bg-raise hover:text-fg"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <span
                            title="Publish the event to open its public page"
                            className="grid h-8 w-8 cursor-not-allowed place-items-center rounded-lg border border-line/60 text-faint"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => startEdit(row)}
                          aria-label={`Edit ${row.title}`}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute transition-colors hover:bg-raise hover:text-fg"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicate(row)}
                          aria-label={`Duplicate ${row.title}`}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute transition-colors hover:bg-raise hover:text-fg"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(row)}
                          aria-label={`Delete ${row.title}`}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute transition-colors hover:border-err/40 hover:bg-err/10 hover:text-err"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>

            <AdminPagination
              page={page}
              pageSize={pageSize}
              total={total}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                reset()
              }}
              label="events"
            />
          </>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete event?"
        description={
          pendingDelete
            ? `“${pendingDelete.title}” and its public page will be removed. This cannot be undone.`
            : undefined
        }
        confirmLabel={deleting ? 'Deleting…' : 'Delete event'}
        cancelLabel="Keep event"
        tone="danger"
        busy={deleting}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void remove()}
      />
    </div>
  )
}
