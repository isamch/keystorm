'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Crown, RotateCcw, Save, ShieldCheck } from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import {
  CATEGORY_LABELS,
  DEFAULT_SETTINGS,
  type AdminLog,
  type GameSettings,
  loadAdminLog,
  logAdminChange,
  useGameSettings,
} from '@/lib/game'

export function AdminDashboard() {
  const { settings, update, reset } = useGameSettings()
  const [form, setForm] = useState<GameSettings>(settings)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [logs, setLogs] = useState<AdminLog[]>([])

  useEffect(() => setForm(settings), [settings])
  useEffect(() => setLogs(loadAdminLog()), [])

  const save = () => {
    const errors = validate(form)
    if (errors.length) {
      setError(errors[0])
      setSaved(false)
      return
    }
    const before = settings
    update(form)
    setLogs(logAdminChange(before, form))
    setError(null)
    setSaved(true)
  }

  const resetAll = () => {
    reset()
    setForm(DEFAULT_SETTINGS)
    setLogs(logAdminChange(settings, DEFAULT_SETTINGS))
    setError(null)
    setSaved(true)
  }

  return (
    <AppFrame active="admin">
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
          <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Link href="/play" className="inline-flex items-center gap-1.5 text-sm text-mute hover:text-fg">
                <ArrowLeft className="h-4 w-4" />
                Play
              </Link>
              <p className="mt-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-warm">
                <Crown className="h-4 w-4" />
                Owner
              </p>
              <h1 className="mt-2 text-4xl font-black tracking-tight">Game settings</h1>
              <p className="mt-2 max-w-xl text-sm text-mute">
                Change the defaults for every mode. New rooms and matches snapshot these values; live
                sessions are not rewritten.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-mute transition-colors hover:text-fg"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
              <button
                type="button"
                onClick={save}
                className="inline-flex items-center gap-2 rounded-lg bg-warm px-4 py-2 text-sm font-bold text-warm-ink transition-opacity hover:opacity-90"
              >
                <Save className="h-4 w-4" />
                Save changes
              </button>
            </div>
          </div>

          <div className="mt-5 flex items-start gap-3 rounded-xl border border-cold/25 bg-cold/5 px-4 py-3 text-sm text-cold">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <span className="font-semibold">Mock owner mode.</span> This page is open in development.
              Production access is restricted to the <span className="font-mono">owner</span> role and every
              save is written to the audit log.
            </p>
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-err/30 bg-err/10 px-4 py-3 text-sm text-err">{error}</p>
          )}
          {saved && !error && (
            <p className="mt-4 flex items-center gap-2 rounded-lg border border-ok/30 bg-ok/10 px-4 py-3 text-sm text-ok">
              <Check className="h-4 w-4" />
              Settings saved.
            </p>
          )}

          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <Section title="Battle Royale" note="Elimination arena defaults">
              <NumberField
                label="Total players"
                value={form.brDefaultPlayers}
                min={2}
                max={100}
                onChange={(v) => setForm({ ...form, brDefaultPlayers: v })}
                hint="Default is 5 total players."
              />
              <NumberField
                label="Rounds"
                value={form.brRounds}
                min={1}
                max={10}
                onChange={(v) => setForm({ ...form, brRounds: v })}
                hint="Default 3 rounds: 5 → 3 → 2 → 1."
              />
              <NumberField
                label="Round seconds"
                value={form.brRoundSeconds}
                min={10}
                max={120}
                onChange={(v) => setForm({ ...form, brRoundSeconds: v })}
              />
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  label="Min players"
                  value={form.brMinPlayers}
                  min={2}
                  max={100}
                  onChange={(v) => setForm({ ...form, brMinPlayers: v })}
                />
                <NumberField
                  label="Max players"
                  value={form.brMaxPlayers}
                  min={2}
                  max={100}
                  onChange={(v) => setForm({ ...form, brMaxPlayers: v })}
                />
              </div>
            </Section>

            <Section title="Custom rooms" note="Public and private lobbies">
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  label="Min players"
                  value={form.roomMinPlayers}
                  min={2}
                  max={8}
                  onChange={(v) => setForm({ ...form, roomMinPlayers: v })}
                />
                <NumberField
                  label="Max players"
                  value={form.roomMaxPlayers}
                  min={2}
                  max={8}
                  onChange={(v) => setForm({ ...form, roomMaxPlayers: v })}
                />
              </div>
              <NumberField
                label="Rounds"
                value={form.roomRounds}
                min={1}
                max={10}
                onChange={(v) => setForm({ ...form, roomRounds: v })}
              />
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-mute">Default visibility</span>
                <select
                  value={form.roomDefaultVisibility}
                  onChange={(e) =>
                    setForm({ ...form, roomDefaultVisibility: e.target.value as 'public' | 'private' })
                  }
                  className="mt-1.5 w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm text-fg outline-none focus:border-warm/60"
                >
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
              </label>
              <NumberField
                label="Private code length"
                value={form.roomCodeLength}
                min={4}
                max={6}
                onChange={(v) => setForm({ ...form, roomCodeLength: v })}
              />
            </Section>

            <Section title="Duel & Daily" note="Stored now; wired into the mock flows next">
              <NumberField
                label="Duel default seconds"
                value={form.duelDefaultSeconds}
                min={30}
                max={120}
                onChange={(v) => setForm({ ...form, duelDefaultSeconds: v })}
                hint="30, 60, or 120 seconds."
              />
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-line bg-ink/40 px-3 py-2.5">
                <span className="text-sm text-dim">Bot fallback in Duel</span>
                <input
                  type="checkbox"
                  checked={form.duelBotFallback}
                  onChange={(e) => setForm({ ...form, duelBotFallback: e.target.checked })}
                  className="h-4 w-4 accent-[var(--color-warm)]"
                />
              </label>
              <NumberField
                label="Daily attempts"
                value={form.dailyAttempts}
                min={1}
                max={5}
                onChange={(v) => setForm({ ...form, dailyAttempts: v })}
              />
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wider text-mute">Daily category</span>
                <select
                  value={form.dailyCategory}
                  onChange={(e) => setForm({ ...form, dailyCategory: e.target.value as GameSettings['dailyCategory'] })}
                  className="mt-1.5 w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm text-fg outline-none focus:border-warm/60"
                >
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
            </Section>

            <Section title="Feature flags" note="Mock toggles; wire to Supabase later">
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ['arena', 'Battle Royale'],
                    ['rooms', 'Custom rooms'],
                    ['store', 'Store'],
                    ['ranked', 'Ranked BR'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-line bg-ink/40 px-3 py-2.5"
                  >
                    <span className="text-sm text-dim">{label}</span>
                    <input
                      type="checkbox"
                      checked={form.flags[key]}
                      onChange={(e) =>
                        setForm({ ...form, flags: { ...form.flags, [key]: e.target.checked } })
                      }
                      className="h-4 w-4 accent-[var(--color-warm)]"
                    />
                  </label>
                ))}
              </div>
            </Section>

            <Section title="Audit log" note="Latest changes on this device">
              {logs.length === 0 ? (
                <p className="text-sm text-mute">No changes yet.</p>
              ) : (
                <ul className="space-y-2">
                  {logs.slice(0, 6).map((log) => (
                    <li key={log.id} className="rounded-lg border border-line bg-ink/40 px-3 py-2">
                      <p className="text-xs font-semibold text-dim">Game settings updated</p>
                      <p className="mt-0.5 font-mono text-[11px] text-mute">
                        {new Date(log.at).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
        </div>
      </main>
    </AppFrame>
  )
}

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-panel/70 p-5">
      <div className="mb-4">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        <p className="mt-0.5 text-xs text-mute">{note}</p>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

function NumberField({
  label,
  value,
  min,
  max,
  hint,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  hint?: string
  onChange: (value: number) => void
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-wider text-mute">{label}</span>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(Number(e.target.value))}
        className="tabular mt-1.5 w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm text-fg outline-none focus:border-warm/60"
      />
      {hint && <span className="mt-1 block text-[11px] text-mute">{hint}</span>}
    </label>
  )
}

function validate(settings: GameSettings): string[] {
  const errors: string[] = []
  if (settings.brDefaultPlayers < 2 || settings.brDefaultPlayers > 100) {
    errors.push('Battle Royale total players must be between 2 and 100.')
  }
  if (settings.brDefaultPlayers < settings.brMinPlayers || settings.brDefaultPlayers > settings.brMaxPlayers) {
    errors.push('BR default players must sit inside the min/max range.')
  }
  if (settings.brMinPlayers < 2 || settings.brMaxPlayers > 100 || settings.brMinPlayers > settings.brMaxPlayers) {
    errors.push('BR min/max must be valid (2–100).')
  }
  if (settings.brRounds < 1 || settings.brRounds > 10) errors.push('BR rounds must be 1–10.')
  if (settings.brRoundSeconds < 10 || settings.brRoundSeconds > 120) {
    errors.push('BR round seconds must be 10–120.')
  }
  if (settings.duelDefaultSeconds < 30 || settings.duelDefaultSeconds > 120) {
    errors.push('Duel seconds must be 30–120.')
  }
  if (settings.dailyAttempts < 1 || settings.dailyAttempts > 5) {
    errors.push('Daily attempts must be 1–5.')
  }
  if (settings.roomMinPlayers < 2 || settings.roomMaxPlayers > 8 || settings.roomMinPlayers > settings.roomMaxPlayers) {
    errors.push('Room players must be valid (2–8).')
  }
  if (settings.roomRounds < 1 || settings.roomRounds > 10) errors.push('Room rounds must be 1–10.')
  if (settings.roomCodeLength < 4 || settings.roomCodeLength > 6) {
    errors.push('Private code length must be 4–6.')
  }
  return errors
}
