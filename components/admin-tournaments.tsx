'use client'

import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, Diamond, Loader2, Pencil, Plus, Save, Sparkles, Trash2, Trophy, X } from 'lucide-react'

import { fetchAdminTexts, type AdminText } from '@/lib/admin-api'
import {
  cancelTournament,
  fetchTournaments,
  saveTournament,
  type TournamentInput,
  type TournamentStatus,
  type TournamentSummary,
} from '@/lib/tournaments'

const STATUS_STYLE: Record<TournamentStatus, string> = {
  live: 'border-ok/30 bg-ok/[0.08] text-ok',
  scheduled: 'border-cold/30 bg-cold/[0.08] text-cold',
  finished: 'border-line bg-raise/70 text-mute',
  cancelled: 'border-err/25 bg-err/[0.06] text-err',
}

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

function blank(): TournamentInput {
  return {
    id: null,
    title: '',
    slug: '',
    description: '',
    textId: '',
    entryDiamonds: 0,
    prizeSparks: 1000,
    prizeDiamonds: 100,
    maxPlayers: null,
    startsAt: toLocalInput(new Date(Date.now() + 60 * 60 * 1000)),
    endsAt: toLocalInput(new Date(Date.now() + 3 * 60 * 60 * 1000)),
  }
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export function TournamentsPane() {
  const [rows, setRows] = useState<TournamentSummary[]>([])
  const [texts, setTexts] = useState<AdminText[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [draft, setDraft] = useState<TournamentInput | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [tournaments, published] = await Promise.all([
      fetchTournaments(100),
      fetchAdminTexts('', 'published', 200),
    ])
    setLoading(false)
    if (!tournaments) {
      setError('Could not load tournaments. Is migration 0030 applied?')
      return
    }
    setError(null)
    setRows(tournaments)
    setTexts(published?.rows ?? [])
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const startNew = () => {
    setDraft({ ...blank(), textId: texts[0]?.id ?? '' })
    setError(null)
    setNotice(null)
  }

  const startEdit = (row: TournamentSummary) => {
    setDraft({
      id: row.id,
      title: row.title,
      slug: row.slug,
      description: row.description,
      textId: row.textId,
      entryDiamonds: row.entryDiamonds,
      prizeSparks: row.prizeSparks,
      prizeDiamonds: row.prizeDiamonds,
      maxPlayers: row.maxPlayers,
      startsAt: toLocalInput(new Date(row.startsAt)),
      endsAt: toLocalInput(new Date(row.endsAt)),
    })
    setError(null)
    setNotice(null)
  }

  const patch = (values: Partial<TournamentInput>) => {
    setDraft((current) => (current ? { ...current, ...values } : current))
  }

  const save = async () => {
    if (!draft) return
    setSaving(true)
    setError(null)
    setNotice(null)
    const result = await saveTournament({
      ...draft,
      startsAt: fromLocalInput(draft.startsAt),
      endsAt: fromLocalInput(draft.endsAt),
    })
    setSaving(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setDraft(null)
    setNotice(draft.id ? 'Tournament updated.' : 'Tournament created.')
    await load()
  }

  const cancel = async (row: TournamentSummary) => {
    if (!window.confirm(`Cancel “${row.title}”? Entry fees will be refunded.`)) return
    setError(null)
    setNotice(null)
    const result = await cancelTournament(row.id)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setNotice(`Tournament cancelled. Refunded ${result.refunded ?? 0} entries.`)
    await load()
  }

  const field =
    'mt-1 w-full rounded-lg border border-line bg-ink/60 px-3 py-2 text-sm text-fg outline-none focus:border-warm/60'
  const locked = Boolean(draft?.id && rows.find((row) => row.id === draft.id)?.entries)

  return (
    <div className="mt-6 space-y-5">
      <section className="overflow-hidden rounded-xl border border-line bg-panel/70">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
          <div>
            <h2 className="text-lg font-bold">Tournaments</h2>
            <p className="mt-0.5 text-xs text-mute">
              Scheduled events with one shared text, a paid entry, and a top-three prize pool.
            </p>
          </div>
          {!draft && (
            <button
              type="button"
              onClick={startNew}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-warm px-3 text-xs font-bold text-warm-ink"
            >
              <Plus className="h-3.5 w-3.5" /> New tournament
            </button>
          )}
        </div>

        {draft ? (
          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold">{draft.id ? 'Edit tournament' : 'New tournament'}</h3>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-mute hover:text-fg"
              >
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
            </div>

            {locked && (
              <p className="mt-3 rounded-lg border border-warm/30 bg-warm/[0.06] px-3 py-2 text-xs text-warm">
                Players have already joined. Only the title and description can change until the event settles.
              </p>
            )}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-dim">
                Title
                <input
                  value={draft.title}
                  onChange={(event) => {
                    const title = event.target.value
                    patch({
                      title,
                      slug: draft.id || draft.slug ? draft.slug : slugify(title),
                    })
                  }}
                  maxLength={80}
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Slug
                <input
                  value={draft.slug}
                  onChange={(event) => patch({ slug: event.target.value })}
                  placeholder="friday-sprint"
                  disabled={locked}
                  className={`${field} disabled:opacity-60`}
                />
              </label>
              <label className="text-xs font-semibold text-dim sm:col-span-2">
                Description
                <textarea
                  value={draft.description}
                  onChange={(event) => patch({ description: event.target.value })}
                  rows={2}
                  maxLength={500}
                  className={`${field} resize-y`}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Shared text
                <select
                  value={draft.textId}
                  onChange={(event) => patch({ textId: event.target.value })}
                  disabled={locked}
                  className={`${field} disabled:opacity-60`}
                >
                  <option value="">Choose a published text</option>
                  {texts.map((text) => (
                    <option key={text.id} value={text.id}>
                      {text.title} · {text.lang} · {text.chars} chars
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-dim">
                Entry (diamonds)
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={draft.entryDiamonds}
                  onChange={(event) => patch({ entryDiamonds: Number(event.target.value) })}
                  disabled={locked}
                  className={`${field} disabled:opacity-60`}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Spark prize pool
                <input
                  type="number"
                  min={0}
                  value={draft.prizeSparks}
                  onChange={(event) => patch({ prizeSparks: Number(event.target.value) })}
                  disabled={locked}
                  className={`${field} disabled:opacity-60`}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Diamond prize pool
                <input
                  type="number"
                  min={0}
                  value={draft.prizeDiamonds}
                  onChange={(event) => patch({ prizeDiamonds: Number(event.target.value) })}
                  disabled={locked}
                  className={`${field} disabled:opacity-60`}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Player cap (optional)
                <input
                  type="number"
                  min={2}
                  max={10000}
                  value={draft.maxPlayers ?? ''}
                  onChange={(event) =>
                    patch({ maxPlayers: event.target.value ? Number(event.target.value) : null })
                  }
                  placeholder="Unlimited"
                  disabled={locked}
                  className={`${field} disabled:opacity-60`}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Starts
                <input
                  type="datetime-local"
                  value={draft.startsAt}
                  onChange={(event) => patch({ startsAt: event.target.value })}
                  disabled={locked}
                  className={`${field} disabled:opacity-60`}
                />
              </label>
              <label className="text-xs font-semibold text-dim sm:col-span-2">
                Ends
                <input
                  type="datetime-local"
                  value={draft.endsAt}
                  onChange={(event) => patch({ endsAt: event.target.value })}
                  disabled={locked}
                  className={`${field} disabled:opacity-60`}
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-warm px-3 text-xs font-bold text-warm-ink disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {draft.id ? 'Save changes' : 'Create tournament'}
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="inline-flex h-9 items-center rounded-lg border border-line px-3 text-xs font-semibold text-mute hover:text-fg"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-line/60">
            {loading && rows.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-5 py-10 text-xs text-mute">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading tournaments…
              </div>
            ) : rows.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <Trophy className="mx-auto h-6 w-6 text-mute" />
                <p className="mt-2 text-xs text-mute">No tournaments yet. Schedule the first one.</p>
              </div>
            ) : (
              rows.map((row) => (
                <div key={row.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{row.title}</p>
                    <p className="truncate text-[11px] text-mute">
                      /{row.slug} · {dateLabel(row.startsAt)} → {dateLabel(row.endsAt)}
                    </p>
                  </div>
                  <span className="text-[11px] text-mute">{row.entries} joined</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-warm">
                    <Sparkles className="h-3 w-3" /> {row.prizeSparks.toLocaleString()}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-cold">
                    <Diamond className="h-3 w-3" /> {row.prizeDiamonds.toLocaleString()}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[row.status]}`}
                  >
                    {row.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => startEdit(row)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-semibold text-dim hover:text-fg"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  {(row.status === 'scheduled' || row.status === 'live') && (
                    <button
                      type="button"
                      onClick={() => void cancel(row)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-semibold text-mute hover:border-err/40 hover:text-err"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Cancel
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {notice && <p className="border-t border-line px-5 py-2 text-xs font-semibold text-ok">{notice}</p>}
        {error && <p className="border-t border-line px-5 py-2 text-xs font-semibold text-err">{error}</p>}
      </section>

      <section className="rounded-xl border border-line bg-panel/70 p-5">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-warm" />
          <h2 className="text-sm font-bold">How settlement works</h2>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-mute">
          When the end time passes, the next tournament or detail page load ranks every submitted run and
          pays the top three automatically. First place takes 50%, second 30%, third 20% of the spark pool
          plus the collected diamond entry fees. Cancelling refunds every entry fee.
        </p>
      </section>
    </div>
  )
}
