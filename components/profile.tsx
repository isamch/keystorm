'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowUpRight,
  Award,
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  Crown,
  Flame,
  Gamepad2,
  Gauge,
  Keyboard as KeyboardIcon,
  Layers,
  Loader2,
  Medal,
  Palette,
  RotateCcw,
  Send,
  Settings2,
  Share2,
  ShoppingBag,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Type,
  UserRound,
  Volume2,
  Zap,
} from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { CurrencyBadge } from '@/components/economy/currency'
import { frameRingClass } from '@/lib/cosmetics'
import { createDuelChallenge } from '@/lib/duels'
import {
  playClaimSound,
  playFinishSound,
  playJoinSound,
  playKeySound,
  playNotificationSound,
  playRewardSound,
} from '@/lib/sound'
import { useSession } from '@/lib/session'
import { getStoreState, type StoreItem, type StoreItemKind, type StoreRarity, type StoreState } from '@/lib/store'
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
  const [tab, setTab] = useState<'overview' | 'achievements' | 'store' | 'settings'>('overview')
  const [challengeBusy, setChallengeBusy] = useState(false)
  const [challengeError, setChallengeError] = useState<string | null>(null)
  const [storeState, setStoreState] = useState<StoreState | null>(null)
  const [storeLoading, setStoreLoading] = useState(false)
  const activeTab: 'overview' | 'achievements' | 'store' | 'settings' =
    (tab === 'settings' || tab === 'store') && !isMe ? 'overview' : tab

  useEffect(() => {
    if (!isMe || !session?.id || activeTab !== 'store') return
    let active = true
    setStoreLoading(true)
    getStoreState().then((next) => {
      if (!active) return
      setStoreState(next)
      setStoreLoading(false)
    })
    return () => {
      active = false
    }
  }, [activeTab, isMe, session?.id])

  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/profile/${handle}`)
    } catch {}
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  const challengeHandle = isMe ? topRival?.handle : handle

  const challenge = async () => {
    if (!challengeHandle || challengeBusy) return
    if (!session) {
      router.push(`/login?next=${encodeURIComponent(`/profile/${challengeHandle}`)}`)
      return
    }
    setChallengeBusy(true)
    setChallengeError(null)
    const { match, error } = await createDuelChallenge(challengeHandle, 60)
    setChallengeBusy(false)
    if (error || !match) {
      setChallengeError(error ?? 'Could not send this challenge.')
      return
    }
    router.push(
      `/play/duel?match=${encodeURIComponent(match.code)}&opponent=${encodeURIComponent(challengeHandle)}`,
    )
  }

  return (
    <AppFrame active="profile">
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
          <header className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-panel/80 via-panel/35 to-ink/10 p-6 sm:p-8">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-warm/10 blur-3xl"
            />
            <div className="relative">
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
            </div>
          </header>

          <div className="mt-6 flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Profile sections">
            <button
              role="tab"
              aria-selected={activeTab === 'overview'}
              onClick={() => setTab('overview')}
              className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                activeTab === 'overview'
                  ? 'border-warm text-fg'
                  : 'border-transparent text-mute hover:text-fg'
              }`}
            >
              <BarChart3 className="h-4 w-4" /> Overview
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'achievements'}
              onClick={() => setTab('achievements')}
              className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                activeTab === 'achievements'
                  ? 'border-warm text-fg'
                  : 'border-transparent text-mute hover:text-fg'
              }`}
            >
              <Award className="h-4 w-4" /> Achievements
              {achievements && achievements.length > 0 && (
                <span className="rounded-full border border-line bg-ink/40 px-1.5 py-0.5 font-mono text-[10px] text-mute">
                  {unlockedAchievements}/{achievements.length}
                </span>
              )}
            </button>
            {isMe && (
              <>
                <button
                  role="tab"
                  aria-selected={activeTab === 'store'}
                  onClick={() => setTab('store')}
                  className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                    activeTab === 'store'
                      ? 'border-warm text-fg'
                      : 'border-transparent text-mute hover:text-fg'
                  }`}
                >
                  <ShoppingBag className="h-4 w-4" /> Store
                  {storeState && storeState.owned.length > 0 && (
                    <span className="rounded-full border border-line bg-ink/40 px-1.5 py-0.5 font-mono text-[10px] text-mute">
                      {storeState.owned.length}
                    </span>
                  )}
                </button>
                <button
                  role="tab"
                  aria-selected={activeTab === 'settings'}
                  onClick={() => setTab('settings')}
                  className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                    activeTab === 'settings'
                      ? 'border-warm text-fg'
                      : 'border-transparent text-mute hover:text-fg'
                  }`}
                >
                  <Settings2 className="h-4 w-4" /> Settings
                </button>
              </>
            )}
          </div>

          {activeTab === 'settings' ? (
            <SettingsPanel />
          ) : activeTab === 'store' ? (
            <ProfileStore
              state={storeState}
              loading={storeLoading}
              signedIn={Boolean(session?.id)}
              handle={handle}
            />
          ) : activeTab === 'achievements' ? (
            <Achievements items={achievements ?? []} />
          ) : (
          <>
          {achievements && achievements.length > 0 && (
            <AchievementPreview items={achievements} onViewAll={() => setTab('achievements')} />
          )}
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
              {challengeHandle && (
                <button
                  onClick={() => void challenge()}
                  disabled={challengeBusy}
                  className="mt-4 flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-gradient-to-r from-warm to-[#ff8a00] px-4 py-2.5 text-sm font-bold text-warm-ink transition-transform duration-100 ease-out active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
                >
                  {challengeBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {challengeBusy ? 'Sending challenge…' : `Challenge @${challengeHandle}`}
                </button>
              )}
              {challengeError && (
                <p className="mt-2 rounded-lg border border-err/30 bg-err/10 px-3 py-2 text-xs text-err">
                  {challengeError}
                </p>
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
                <Send className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Challenge sends a private 60-second invite. If they are offline, they can accept it from
                notifications later — never a silent bot.
              </p>
            </aside>
          </div>
          </>
          )}
        </div>
      </main>
    </AppFrame>
  )
}

const PROFILE_KIND_LABEL: Record<StoreItemKind, string> = {
  title: 'Title',
  color: 'Name colour',
  frame: 'Avatar frame',
}

const PROFILE_RARITY_STYLE: Record<StoreRarity, string> = {
  common: 'border-line text-mute',
  rare: 'border-cold/30 bg-cold/[0.06] text-cold',
  epic: 'border-warm/30 bg-warm/[0.06] text-warm',
  legendary: 'border-fuchsia-400/40 bg-fuchsia-400/[0.08] text-fuchsia-300',
}

function ProfileStore({
  state,
  loading,
  signedIn,
  handle,
}: {
  state: StoreState | null
  loading: boolean
  signedIn: boolean
  handle: string
}) {
  const owned = state ? state.items.filter((item) => state.owned.includes(item.id)) : []
  const latest = state ? [...state.items].slice(-6).reverse() : []
  const equippedCount = state
    ? (['title', 'color', 'frame'] as const).filter((kind) => state.equipped[kind]).length
    : 0

  return (
    <section className="mt-8 pb-8">
      <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-panel/70 via-panel/40 to-ink/10 p-5 sm:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-warm/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-warm">
              <ShoppingBag className="h-3.5 w-3.5" /> Your collection
            </p>
            <h2 className="mt-2 text-2xl font-black tracking-tight">Store</h2>
            <p className="mt-1 max-w-lg text-sm text-mute">
              Permanent unlocks, equipped slots, and the newest drops in one place.
            </p>
          </div>
          <Link
            href="/store"
            className="inline-flex items-center gap-1.5 rounded-lg bg-warm px-3 py-2 text-xs font-bold text-warm-ink"
          >
            Open store <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {state && (
          <div className="relative mt-5 grid gap-2 sm:grid-cols-3">
            <StoreSummary label="Purchases" value={String(state.owned.length)} />
            <StoreSummary label="Equipped" value={`${equippedCount}/3`} />
            <div className="rounded-xl border border-line bg-ink/30 px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">Wallet</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <CurrencyBadge kind="sparks" value={state.wallet.sparks} />
                <CurrencyBadge kind="diamonds" value={state.wallet.diamonds} />
              </div>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <p className="mt-6 flex items-center justify-center gap-2 rounded-2xl border border-line bg-panel/40 py-12 text-sm text-mute">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading your collection…
        </p>
      ) : !signedIn ? (
        <div className="mt-6 rounded-2xl border border-line bg-panel/40 px-4 py-10 text-center">
          <ShoppingBag className="mx-auto h-6 w-6 text-mute" />
          <p className="mt-3 text-sm font-semibold text-fg">Sign in to see your purchases.</p>
          <Link
            href="/login?next=/store"
            className="mt-4 inline-flex rounded-lg bg-warm px-4 py-2 text-sm font-bold text-warm-ink"
          >
            Sign in
          </Link>
        </div>
      ) : !state ? (
        <div className="mt-6 rounded-2xl border border-line bg-panel/40 px-4 py-10 text-center">
          <ShoppingBag className="mx-auto h-6 w-6 text-mute" />
          <p className="mt-3 text-sm font-semibold text-fg">The collection could not load.</p>
          <p className="mt-1 text-sm text-mute">Try again from the store page, or refresh this profile.</p>
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-2 sm:grid-cols-3">
            {(['title', 'color', 'frame'] as const).map((kind) => {
              const item = state.items.find((entry) => entry.id === state.equipped[kind])
              const Icon = kind === 'title' ? Type : kind === 'color' ? Palette : UserRound
              return (
                <div
                  key={kind}
                  className="flex items-center gap-3 rounded-xl border border-line bg-panel/40 px-4 py-3"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-ink/30 text-mute">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">
                      {PROFILE_KIND_LABEL[kind]}
                    </p>
                    <p className={`truncate text-sm font-semibold ${item ? 'text-fg' : 'text-faint'}`}>
                      {item?.name ?? 'Empty slot'}
                    </p>
                  </div>
                  {item && <Check className="ml-auto h-4 w-4 shrink-0 text-ok" aria-label="Equipped" />}
                </div>
              )
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold">What you bought</h3>
              <p className="mt-1 text-sm text-mute">Every permanent item on this account.</p>
            </div>
            <span className="text-xs text-mute">{owned.length} owned</span>
          </div>

          {owned.length > 0 ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {owned.map((item) => (
                <ProfileStoreCard
                  key={item.id}
                  item={item}
                  handle={handle}
                  owned
                  equipped={state.equipped[item.kind] === item.id}
                />
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-line bg-panel/40 px-4 py-10 text-center">
              <p className="text-sm font-semibold text-fg">No purchases yet.</p>
              <p className="mt-1 text-sm text-mute">Your first title, colour, or frame will show up here.</p>
              <Link
                href="/store"
                className="mt-4 inline-flex rounded-lg border border-line px-4 py-2 text-sm font-semibold text-dim hover:bg-raise hover:text-fg"
              >
                Browse the store
              </Link>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold">Latest products</h3>
              <p className="mt-1 text-sm text-mute">The newest additions to the catalog.</p>
            </div>
            <Link href="/store" className="text-xs font-semibold text-warm hover:opacity-80">
              See all
            </Link>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {latest.map((item) => (
              <ProfileStoreCard
                key={item.id}
                item={item}
                handle={handle}
                owned={state.owned.includes(item.id)}
                equipped={state.equipped[item.kind] === item.id}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}

function StoreSummary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-ink/30 px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">{label}</p>
      <p className="tabular mt-1 font-mono text-xl font-bold text-fg">{value}</p>
    </div>
  )
}

function ProfileStoreCard({
  item,
  handle,
  owned,
  equipped,
}: {
  item: StoreItem
  handle: string
  owned: boolean
  equipped: boolean
}) {
  return (
    <article
      className={`flex h-full flex-col rounded-xl border p-4 ${
        equipped ? 'border-warm/40 bg-warm/[0.04]' : 'border-line bg-panel/50'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${PROFILE_RARITY_STYLE[item.rarity]}`}
        >
          {item.rarity}
        </span>
        {equipped ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-warm">
            <Check className="h-3 w-3" /> Equipped
          </span>
        ) : owned ? (
          <span className="text-[10px] font-bold uppercase tracking-wider text-ok">Owned</span>
        ) : (
          <span className="flex items-center gap-1">
            {item.priceSparks > 0 && <CurrencyBadge kind="sparks" value={item.priceSparks} />}
            {item.priceDiamonds > 0 && <CurrencyBadge kind="diamonds" value={item.priceDiamonds} />}
          </span>
        )}
      </div>

      <div className="mt-3 flex min-h-20 items-center justify-center rounded-lg border border-line bg-gradient-to-br from-ink/50 to-panel/30 p-3">
        <ProfileStorePreview item={item} handle={handle} />
      </div>

      <div className="mt-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="truncate text-sm font-semibold text-fg">{item.name}</h4>
          <p className="mt-0.5 text-[11px] text-mute">{PROFILE_KIND_LABEL[item.kind]}</p>
        </div>
      </div>
      <p className="mt-2 flex-1 text-xs leading-relaxed text-mute">{item.description}</p>
    </article>
  )
}

function ProfileStorePreview({ item, handle }: { item: StoreItem; handle: string }) {
  if (item.kind === 'title') {
    return (
      <span className="rounded-full border border-warm/30 bg-warm/[0.08] px-2.5 py-1 text-center text-[11px] font-bold uppercase tracking-wider text-warm">
        {item.value}
      </span>
    )
  }

  if (item.kind === 'color') {
    return (
      <span className="flex items-center gap-2">
        <span
          className="h-6 w-6 rounded-full border border-white/20"
          style={{ backgroundColor: item.value }}
          aria-hidden
        />
        <span className="font-mono text-sm font-bold" style={{ color: item.value }}>
          @{handle}
        </span>
      </span>
    )
  }

  return (
    <span
      className={`grid h-12 w-12 place-items-center rounded-full bg-warm text-xs font-black text-warm-ink ${frameRingClass(item.value)}`}
    >
      {handle.slice(0, 2).toUpperCase()}
    </span>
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
              <p className="text-xs text-mute">Exact Alpaca Switch keys, finish sounds, alerts, and lobby cues.</p>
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
            <SettingToggle
              label="Alerts & lobby"
              description="Notifications, purchases, room joins, and ready checks."
              checked={settings.eventSounds}
              onChange={(value) => update({ eventSounds: value })}
              disabled={!settings.soundEnabled}
              icon={<Bell className="h-4 w-4" />}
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
            <button
              type="button"
              onClick={() => playNotificationSound()}
              disabled={!settings.soundEnabled || !settings.eventSounds}
              className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-dim transition-colors hover:bg-raise hover:text-fg disabled:opacity-40"
            >
              Test alert
            </button>
            <button
              type="button"
              onClick={() => playClaimSound()}
              disabled={!settings.soundEnabled || !settings.eventSounds}
              className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-dim transition-colors hover:bg-raise hover:text-fg disabled:opacity-40"
            >
              Test claim
            </button>
            <button
              type="button"
              onClick={() => playJoinSound()}
              disabled={!settings.soundEnabled || !settings.eventSounds}
              className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-dim transition-colors hover:bg-raise hover:text-fg disabled:opacity-40"
            >
              Test join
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

function AchievementPreview({ items, onViewAll }: { items: Achievement[]; onViewAll: () => void }) {
  const unlocked = items.filter((item) => item.unlocked).length
  const ordered = [...items].sort((a, b) => {
    if (a.unlocked !== b.unlocked) return Number(b.unlocked) - Number(a.unlocked)
    return achievementProgress(b) - achievementProgress(a)
  })
  return (
    <section className="mt-8 rounded-2xl border border-line bg-panel/40 p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Award className="h-5 w-5 text-warm" /> Achievements
            <span className="rounded-full border border-line bg-ink/40 px-2 py-0.5 font-mono text-[10px] font-semibold text-mute">
              {unlocked}/{items.length}
            </span>
          </h2>
          <p className="mt-1 text-sm text-mute">Your latest milestones, with everything else one tab away.</p>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-dim transition-colors hover:bg-raise hover:text-fg"
        >
          View all <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {ordered.slice(0, 4).map((item) => (
          <CompactAchievement key={item.id} item={item} />
        ))}
      </div>
    </section>
  )
}

function CompactAchievement({ item }: { item: Achievement }) {
  const Icon = ACHIEVEMENT_ICONS[item.icon] ?? Award
  const progress = achievementProgress(item)
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border p-3 ${
        item.unlocked ? 'border-warm/25 bg-warm/[0.04]' : 'border-line bg-ink/25'
      }`}
    >
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border ${
          item.unlocked ? 'border-warm/40 bg-warm/10 text-warm' : 'border-line bg-panel text-faint'
        }`}
        aria-hidden
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className={`truncate text-sm font-semibold ${item.unlocked ? 'text-fg' : 'text-dim'}`}>{item.name}</p>
          {item.unlocked ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-ok" aria-label="Unlocked" />
          ) : (
            <span className="shrink-0 font-mono text-[10px] text-mute">{progress}%</span>
          )}
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
          <span
            className={`block h-full rounded-full ${item.unlocked ? 'bg-ok/80' : 'bg-warm/60'}`}
            style={{ width: `${item.unlocked ? 100 : progress}%` }}
          />
        </div>
      </div>
    </div>
  )
}

function Achievements({ items }: { items: Achievement[] }) {
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'progress'>('all')
  const unlocked = items.filter((item) => item.unlocked).length
  const progress = items.length > 0 ? Math.round((unlocked / items.length) * 100) : 0
  const shown =
    filter === 'all'
      ? items
      : filter === 'unlocked'
        ? items.filter((item) => item.unlocked)
        : items.filter((item) => !item.unlocked)
  const filters: { id: typeof filter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: items.length },
    { id: 'unlocked', label: 'Unlocked', count: unlocked },
    { id: 'progress', label: 'In progress', count: items.length - unlocked },
  ]

  return (
    <section className="mt-8 pb-8">
      <div className="rounded-2xl border border-line bg-gradient-to-br from-panel/70 via-panel/40 to-ink/10 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Award className="h-5 w-5 text-warm" /> Achievements
            </h2>
            <p className="mt-1 text-sm text-mute">
              {unlocked} of {items.length} unlocked · earned across every mode.
            </p>
          </div>
          <div className="text-right">
            <span className="tabular font-mono text-3xl font-black text-warm">{progress}%</span>
            <p className="text-[11px] uppercase tracking-wider text-mute">complete</p>
          </div>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-line">
          <span className="block h-full rounded-full bg-gradient-to-r from-warm to-[#ff8a00]" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter achievements">
        {filters.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setFilter(entry.id)}
            aria-pressed={filter === entry.id}
            className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
              filter === entry.id
                ? 'border-warm/60 bg-warm/10 text-warm'
                : 'border-line bg-ink/30 text-mute hover:bg-raise hover:text-fg'
            }`}
          >
            {entry.label}
            <span className="ml-1.5 font-mono text-[10px] opacity-70">{entry.count}</span>
          </button>
        ))}
      </div>

      {shown.length > 0 ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((item) => (
            <AchievementCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <p className="mt-5 rounded-2xl border border-line bg-panel/40 px-4 py-10 text-center text-sm text-mute">
          {filter === 'unlocked' ? 'No achievements unlocked yet — finish a run to start.' : 'Nothing in progress right now.'}
        </p>
      )}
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
