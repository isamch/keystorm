'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowUpRight,
  Award,
  BarChart3,
  CalendarDays,
  Check,
  Copy,
  Crown,
  Flame,
  Gamepad2,
  Gauge,
  Keyboard as KeyboardIcon,
  Layers,
  Medal,
  RotateCcw,
  Settings2,
  Share2,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { CurrencyBadge } from '@/components/economy/currency'
import { frameRingClass } from '@/lib/cosmetics'
import { playFinishSound, playKeySound, playRewardSound } from '@/lib/sound'
import { useSession } from '@/lib/session'
import { useUserSettings } from '@/lib/user-settings'
import type { Achievement, AchievementTier, ProfileData } from '@/lib/types'

type Props = {
  data: ProfileData
}

export function Profile({ data }: Props) {
  const router = useRouter()
  const { me, isMe, weeklyWpm, weeklyAcc, recentRuns, rivals, joined, cosmetics, achievements } = data
  const handle = me.handle
  const unlockedAchievements = (achievements ?? []).filter((item) => item.unlocked).length
  const countryName = me.country === 'MA' ? 'Morocco' : me.country
  const rivalList = isMe ? rivals : rivals.filter((r) => r.handle !== handle)
  const topRival = rivalList[0]
  const speedGain = weeklyWpm[weeklyWpm.length - 1] - weeklyWpm[0]
  const accGain = weeklyAcc[weeklyAcc.length - 1] - weeklyAcc[0]
  const ladder = [
    { name: 'Bronze', min: 0 },
    { name: 'Silver', min: 900 },
    { name: 'Gold', min: 1200 },
    { name: 'Platinum', min: 1400 },
    { name: 'Diamond III', min: 1600 },
    { name: 'Diamond II', min: 1750 },
    { name: 'Diamond I', min: 1900 },
    { name: 'Master', min: 2050 },
    { name: 'Grandmaster', min: 2400 },
  ]
  const nextDivision = ladder.find((d) => d.min > me.rating)
  const currentDivision = [...ladder].reverse().find((d) => d.min <= me.rating) ?? ladder[0]
  const divisionProgress = nextDivision
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(((me.rating - currentDivision.min) / (nextDivision.min - currentDivision.min)) * 100),
        ),
      )
    : 100
  const gainLabel = (value: number, unit: string) =>
    `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(unit === 'pts' ? 1 : 0)} ${unit}`
  const { session } = useSession()
  const [copied, setCopied] = useState(false)
  const [tab, setTab] = useState<'overview' | 'settings'>('overview')
  const activeTab = isMe ? tab : 'overview'

  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/profile/${handle}`)
    } catch {}
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  const challenge = rivalHandle(isMe ? topRival?.handle : handle)

  return (
    <AppFrame active="profile">
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
          {/* Identity */}
          <header className="border-b border-line pb-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="flex items-center gap-5">
                <span
                  className={`grid h-16 w-16 shrink-0 place-items-center rounded-full bg-warm text-xl font-black text-warm-ink sm:h-20 sm:w-20 sm:text-2xl ${frameRingClass(cosmetics?.frame)}`}
                >
                  {handle.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <h1
                    className="truncate text-3xl font-black tracking-tight sm:text-4xl"
                    style={cosmetics?.color ? { color: cosmetics.color } : undefined}
                  >
                    @{handle}
                  </h1>
                  {cosmetics?.title && (
                    <span className="mt-1.5 inline-flex rounded-full border border-warm/30 bg-warm/[0.08] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-warm">
                      {cosmetics.title}
                    </span>
                  )}
                  <p className="mt-1 text-sm text-mute">
                    <span className="font-mono">{me.country}</span> · {me.name} · joined {joined}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      onClick={share}
                      className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-dim transition-colors duration-150 ease-out hover:bg-raise hover:text-fg"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-ok" /> : <Share2 className="h-3.5 w-3.5" />}
                      {copied ? 'Link copied' : 'Share profile'}
                    </button>
                    <Link
                      href={me.country === 'MA' ? '/leaderboard?scope=morocco' : '/leaderboard'}
                      className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-dim transition-colors duration-150 ease-out hover:bg-raise hover:text-fg"
                    >
                      #{me.countryRank} in {countryName} <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-4 sm:flex sm:flex-wrap sm:gap-x-10 sm:gap-y-4">
                <div>
                  <dt className="text-xs text-mute">{me.division}</dt>
                  <dd className="tabular font-mono text-4xl font-bold text-warm">{me.rating}</dd>
                  <dd className="mt-2 h-1 w-32 overflow-hidden rounded-full bg-line">
                    <span className="block h-full rounded-full bg-warm" style={{ width: `${divisionProgress}%` }} />
                  </dd>
                  <dd className="mt-1 text-[11px] text-mute">
                    {nextDivision
                      ? `${nextDivision.min - me.rating} to ${nextDivision.name}`
                      : 'Peak division'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-mute">Global rank</dt>
                  <dd className="tabular mt-1.5 font-mono text-2xl font-bold">
                    #{me.globalRank.toLocaleString('en-US')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-mute">Season record</dt>
                  <dd className="tabular mt-1.5 font-mono text-2xl font-bold">
                    {me.season.wins}–{me.season.losses}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-mute">Streak</dt>
                  <dd className="mt-1.5 flex items-center gap-1.5 font-mono text-2xl font-bold">
                    <Flame className="h-5 w-5 text-warm" /> {me.streak}
                  </dd>
                </div>
                {me.rp != null && (
                  <div>
                    <dt className="text-xs text-mute">Arena RP</dt>
                    <dd className="tabular mt-1.5 flex items-center gap-1.5 font-mono text-2xl font-bold text-warm">
                      <Trophy className="h-5 w-5" /> {me.rp.toLocaleString('en-US')}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              <Badge icon={<Flame className="h-3.5 w-3.5 text-warm" />}>{me.streak}-day streak</Badge>
              <Badge icon={<Target className="h-3.5 w-3.5 text-cold" />}>CPM · {me.bestWpm * 5}</Badge>
              <Badge icon={<Swords className="h-3.5 w-3.5 text-cold" />}>{me.season.wins} wins this season</Badge>
              {achievements && achievements.length > 0 && (
                <Badge icon={<Award className="h-3.5 w-3.5 text-ok" />}>
                  {unlockedAchievements}/{achievements.length} achievements
                </Badge>
              )}
              {isMe && session && (
                <>
                  <CurrencyBadge kind="diamonds" value={session.wallet.diamonds} />
                  <CurrencyBadge kind="sparks" value={session.wallet.sparks} />
                </>
              )}
            </div>
          </header>

          {achievements && achievements.length > 0 && <Achievements items={achievements} />}

          {isMe && (
            <div className="mt-6 flex gap-1 border-b border-line" role="tablist" aria-label="Profile sections">
              <button
                role="tab"
                aria-selected={tab === 'overview'}
                onClick={() => setTab('overview')}
                className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                  tab === 'overview'
                    ? 'border-warm text-fg'
                    : 'border-transparent text-mute hover:text-fg'
                }`}
              >
                <BarChart3 className="h-4 w-4" /> Overview
              </button>
              <button
                role="tab"
                aria-selected={tab === 'settings'}
                onClick={() => setTab('settings')}
                className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                  tab === 'settings'
                    ? 'border-warm text-fg'
                    : 'border-transparent text-mute hover:text-fg'
                }`}
              >
                <Settings2 className="h-4 w-4" /> Settings
              </button>
            </div>
          )}

          {activeTab === 'settings' ? (
            <SettingsPanel />
          ) : (
          <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold">Performance, 14 weeks</h2>
                <Link
                  href="/leaderboard"
                  className="flex items-center gap-1 text-sm text-dim transition-colors duration-150 hover:text-fg"
                >
                  Weekly league <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-6 grid gap-8 sm:grid-cols-2">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-dim">Speed, weekly median</h3>
                    <span className={`text-xs font-semibold ${speedGain >= 0 ? 'text-ok' : 'text-err'}`}>
                      {gainLabel(speedGain, 'WPM')}
                    </span>
                  </div>
                  <LineChart values={weeklyWpm} color="var(--color-warm)" pad={4} format={(v) => `${v}`} />
                </div>
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-dim">Accuracy</h3>
                    <span className={`text-xs font-semibold ${accGain >= 0 ? 'text-ok' : 'text-err'}`}>
                      {gainLabel(accGain, 'pts')}
                    </span>
                  </div>
                  <LineChart values={weeklyAcc} color="var(--color-cold)" pad={0.4} format={(v) => `${v.toFixed(1)}%`} />
                </div>
              </div>
              <div className="mt-2 flex justify-between font-mono text-xs text-mute">
                <span>Aug 3</span>
                <span>Sep 14</span>
                <span>This week</span>
              </div>

              <dl className="mt-8 grid grid-cols-3 border-y border-line py-5">
                <Small label="Best WPM" value={me.bestWpm} />
                <Small label="Median WPM" value={me.medianWpm} />
                <Small label="Accuracy" value={`${weeklyAcc[weeklyAcc.length - 1].toFixed(1)}%`} />
              </dl>

              <h2 className="mt-12 text-lg font-bold">Recent runs</h2>
              <ul className="mt-4 divide-y divide-line border-y border-line text-sm">
                {recentRuns.map((r) => (
                  <li
                    key={r.id}
                    className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-3 sm:grid-cols-[1fr_5rem_4rem_4rem_4rem_6rem]"
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{r.mode}</span>
                      {r.vs && <span className="text-mute"> vs {r.vs}</span>}
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        r.result === 'W' ? 'text-ok' : r.result === 'L' ? 'text-err' : 'text-dim'
                      }`}
                    >
                      {r.result === 'W' ? 'Win' : r.result === 'L' ? 'Loss' : r.result}
                    </span>
                    <span className="tabular text-right font-mono">{r.wpm} wpm</span>
                    <span className="tabular hidden text-right font-mono text-dim sm:block">{r.acc}%</span>
                    <span
                      className={`tabular hidden text-right font-mono sm:block ${
                        r.delta === null ? 'text-faint' : r.delta > 0 ? 'text-ok' : 'text-err'
                      }`}
                    >
                      {r.delta === null ? '—' : r.delta > 0 ? `+${r.delta}` : `−${Math.abs(r.delta)}`}
                    </span>
                    <span className="hidden text-right text-xs text-mute sm:block">{r.when}</span>
                  </li>
                ))}
              </ul>
            </section>

            <aside className="min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold">Rivals</h2>
                <Link
                  href="/leaderboard"
                  className="flex items-center gap-1 text-xs text-mute transition-colors duration-150 hover:text-fg"
                >
                  Board <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <p className="mt-1 text-sm text-mute">
                {isMe
                  ? 'Closest-rated friends, head to head this season.'
                  : `@${handle}'s closest-rated rivals this season.`}
              </p>
              <ul className="mt-5 flex flex-col gap-1">
                {rivalList.map((r) => {
                  const gap = r.rating - me.rating
                  return (
                    <li key={r.handle}>
                      <Link
                        href={`/profile/${encodeURIComponent(r.handle)}`}
                        className="flex items-center gap-3 border-b border-line py-3 transition-colors duration-150 hover:bg-raise/50"
                      >
                        <span className="w-6 font-mono text-xs text-mute">{r.flag}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-cold">{r.handle}</span>
                          <span className="tabular block font-mono text-xs text-mute">
                            {r.rating} · {gap > 0 ? `${gap} above` : `${Math.abs(gap)} below`}{' '}
                            {isMe ? 'you' : `@${handle}`}
                          </span>
                        </span>
                        <span className="tabular font-mono text-sm font-semibold">{r.record}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
              {rivalList.length === 0 && (
                <p className="mt-5 rounded-xl border border-line bg-panel/50 px-3 py-6 text-center text-sm text-mute">
                  No close rivals yet. Play a few ranked duels to find yours.
                </p>
              )}
              {topRival && (
                <p className="mt-5 text-sm text-dim">
                  {isMe ? (
                    <>
                      You and <span className="text-cold">{topRival.handle}</span> are{' '}
                      {Math.abs(topRival.gap)} rating apart.
                    </>
                  ) : (
                    <>
                      <span className="text-cold">@{handle}</span> is{' '}
                      {Math.abs(topRival.rating - me.rating)} rating from{' '}
                      <span className="text-cold">{topRival.handle}</span>.
                    </>
                  )}
                </p>
              )}
              {(!isMe || topRival) && (
                <button
                  onClick={() => router.push(challenge)}
                  className="mt-4 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98]"
                >
                  <Swords className="h-4 w-4" /> Challenge {isMe ? topRival?.handle : `@${handle}`}
                </button>
              )}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  href="/play/duel?opponent=bot"
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-dim transition-colors duration-150 hover:bg-raise hover:text-fg"
                >
                  Ghost practice
                </Link>
                <Link
                  href="/play/daily"
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-dim transition-colors duration-150 hover:bg-raise hover:text-fg"
                >
                  Daily #142
                </Link>
              </div>
              <p className="mt-4 flex items-start gap-2 border-t border-line pt-4 text-xs leading-relaxed text-mute">
                <Copy className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Challenge links open a 60-second practice duel against a ghost of their pace.
              </p>
            </aside>
          </div>
          )}
        </div>
      </main>
    </AppFrame>
  )
}

function SettingsPanel() {
  const { settings, update, reset } = useUserSettings()

  return (
    <div className="mt-8 max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Player settings</h2>
          <p className="mt-1 text-sm text-mute">Saved on this device. Changes apply instantly across the arena.</p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-mute transition-colors hover:bg-raise hover:text-fg"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset defaults
        </button>
      </div>

      <div className="mt-6 grid gap-5">
        <section className="rounded-2xl border border-line bg-panel/60 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-warm/25 bg-warm/10 text-warm">
              <Volume2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-bold">Audio</h3>
              <p className="text-xs text-mute">Exact Alpaca Switch keys and polished finish sounds.</p>
            </div>
          </div>

          <div className="mt-5 divide-y divide-line">
            <SettingToggle
              label="Sound effects"
              description="Master switch for all game audio."
              checked={settings.soundEnabled}
              onChange={(value) => {
                update({ soundEnabled: value })
                if (value) playKeySound('key')
              }}
            />

            <div className={`py-4 ${settings.soundEnabled ? '' : 'opacity-40'}`}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold">Master volume</p>
                  <p className="mt-0.5 text-xs text-mute">Balance the arena against your own music.</p>
                </div>
                <span className="font-mono text-sm font-bold text-warm">{settings.volume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={settings.volume}
                disabled={!settings.soundEnabled}
                onChange={(event) => update({ volume: Number(event.target.value) })}
                className="mt-4 h-1.5 w-full cursor-pointer accent-warm disabled:cursor-not-allowed"
                aria-label="Master volume"
              />
            </div>

            <SettingToggle
              label="Alpaca Switch keys"
              description="Exact Alpaca press and release recordings on every key."
              checked={settings.keyboardSounds}
              onChange={(value) => update({ keyboardSounds: value })}
              disabled={!settings.soundEnabled}
              icon={<KeyboardIcon className="h-4 w-4" />}
            />
            <SettingToggle
              label="Finish & reward"
              description="Professional finish and reward chimes."
              checked={settings.finishSounds}
              onChange={(value) => update({ finishSounds: value })}
              disabled={!settings.soundEnabled}
              icon={<Sparkles className="h-4 w-4" />}
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => playKeySound('key')}
              disabled={!settings.soundEnabled || !settings.keyboardSounds}
              className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-dim transition-colors hover:bg-raise hover:text-fg disabled:opacity-40"
            >
              Test key
            </button>
            <button
              type="button"
              onClick={() => playFinishSound()}
              disabled={!settings.soundEnabled || !settings.finishSounds}
              className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-dim transition-colors hover:bg-raise hover:text-fg disabled:opacity-40"
            >
              Test finish
            </button>
            <button
              type="button"
              onClick={() => playRewardSound()}
              disabled={!settings.soundEnabled || !settings.finishSounds}
              className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-dim transition-colors hover:bg-raise hover:text-fg disabled:opacity-40"
            >
              Test reward
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-panel/60 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-cold/25 bg-cold/10 text-cold">
              <Gamepad2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-bold">Gameplay</h3>
              <p className="text-xs text-mute">Adjust how the arena looks while you type.</p>
            </div>
          </div>

          <div className="mt-5 divide-y divide-line">
            <SettingToggle
              label="On-screen keyboard"
              description="Hide it for a cleaner race. Typing sounds keep working."
              checked={settings.showKeyboard}
              onChange={(value) => update({ showKeyboard: value })}
              icon={<KeyboardIcon className="h-4 w-4" />}
            />
          </div>
        </section>
      </div>
    </div>
  )
}

function SettingToggle({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  icon,
}: {
  label: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
  icon?: React.ReactNode
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`group flex w-full items-center justify-between gap-4 rounded-xl py-4 text-left transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm/45 disabled:cursor-not-allowed ${
        disabled ? 'opacity-40' : 'hover:opacity-90'
      }`}
    >
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-fg">
          {icon}
          {label}
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-mute">{description}</span>
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full border shadow-inner shadow-black/20 transition-colors duration-200 ease-out ${
          checked ? 'border-warm/70 bg-warm' : 'border-line bg-raise'
        }`}
      >
        <span
          className={`absolute left-1 top-1 h-5 w-5 rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition-transform duration-200 ease-out ${
            checked ? 'translate-x-5 bg-warm-ink' : 'translate-x-0 bg-fg/85'
          }`}
        />
      </span>
    </button>
  )
}

function rivalHandle(handle?: string) {
  return handle ? `/play/duel?opponent=${encodeURIComponent(handle)}` : '/play/duel'
}

function Badge({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-line bg-panel/60 px-3 py-1.5 text-xs font-medium text-dim">
      {icon}
      {children}
    </span>
  )
}

function Small({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-mute">{label}</dt>
      <dd className="tabular mt-1 font-mono text-xl font-bold">{value}</dd>
    </div>
  )
}

function LineChart({
  values,
  color,
  pad,
  format,
}: {
  values: number[]
  color: string
  pad: number
  format: (v: number) => string
}) {
  const w = 640
  const h = 180
  const min = Math.min(...values) - pad
  const max = Math.max(...values) + pad
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - ((v - min) / (max - min)) * h] as const)
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const [lx, ly] = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-4 h-auto w-full overflow-visible" role="img" aria-label="Weekly trend">
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1={0}
          x2={w}
          y1={h * f}
          y2={h * f}
          stroke="var(--color-line)"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={2.5}
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
      <circle cx={lx} cy={ly} r={4} fill={color} />
      <text
        x={lx - 8}
        y={ly - 12}
        textAnchor="end"
        fill="var(--color-fg)"
        fontSize={13}
        fontFamily="JetBrains Mono"
        fontWeight={700}
      >
        {format(values[values.length - 1])}
      </text>
    </svg>
  )
}

const ACHIEVEMENT_ICONS: Record<string, typeof Award> = {
  award: Award,
  zap: Zap,
  layers: Layers,
  swords: Swords,
  medal: Medal,
  trophy: Trophy,
  gauge: Gauge,
  target: Target,
  calendar: CalendarDays,
  crown: Crown,
  flame: Flame,
}

const TIER_STYLES: Record<AchievementTier, string> = {
  common: 'border-line text-dim',
  rare: 'border-cold/40 text-cold',
  epic: 'border-warm/50 text-warm',
  legendary: 'border-ok/50 text-ok',
}

function achievementProgress(item: Achievement): number {
  if (item.target <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((item.current / item.target) * 100)))
}

function formatAmount(value: number): string {
  return Number.isInteger(value) ? value.toLocaleString('en-US') : value.toFixed(1)
}

function Achievements({ items }: { items: Achievement[] }) {
  const unlocked = items.filter((item) => item.unlocked).length
  return (
    <section className="mt-8 border-b border-line pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Award className="h-5 w-5 text-warm" /> Achievements
          </h2>
          <p className="mt-1 text-sm text-mute">
            {unlocked} of {items.length} unlocked · earned across every mode.
          </p>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <AchievementCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  )
}

function AchievementCard({ item }: { item: Achievement }) {
  const Icon = ACHIEVEMENT_ICONS[item.icon] ?? Award
  const progress = achievementProgress(item)
  return (
    <article
      className={`flex h-full flex-col rounded-xl border p-4 transition-colors duration-150 ${
        item.unlocked ? 'border-warm/30 bg-warm/[0.04]' : 'border-line bg-panel/50'
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg border ${
            item.unlocked ? 'border-warm/40 bg-warm/10 text-warm' : 'border-line bg-panel text-faint'
          }`}
          aria-hidden
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className={`truncate text-sm font-semibold ${item.unlocked ? 'text-fg' : 'text-dim'}`}>{item.name}</p>
            {item.unlocked ? (
              <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-ok">
                <Check className="h-3.5 w-3.5" /> Unlocked
              </span>
            ) : (
              <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${TIER_STYLES[item.tier]}`}>
                {item.tier}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-mute">{item.description}</p>
        </div>
      </div>
      {!item.unlocked && (
        <div className="mt-auto pt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-line" role="presentation">
            <span className="block h-full rounded-full bg-warm/70" style={{ width: `${progress}%` }} />
          </div>
          <p className="tabular mt-1.5 font-mono text-[11px] text-mute">
            {formatAmount(item.current)} / {formatAmount(item.target)} {item.unit}
          </p>
        </div>
      )}
    </article>
  )
}
