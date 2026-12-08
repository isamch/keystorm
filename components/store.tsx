'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, Lock, Palette, ShoppingBag, Sparkles, Type, UserRound } from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { CurrencyBadge } from '@/components/economy/currency'
import { frameRingClass } from '@/lib/cosmetics'
import { SESSION_EVENT, useSession } from '@/lib/session'
import {
  equipStoreItem,
  getStoreState,
  purchaseStoreItem,
  unequipStoreKind,
  type StoreItem,
  type StoreItemKind,
  type StoreRarity,
  type StoreState,
} from '@/lib/store'

type StoreTab = 'all' | StoreItemKind

const TABS: { id: StoreTab; label: string; icon: typeof Sparkles }[] = [
  { id: 'all', label: 'All', icon: ShoppingBag },
  { id: 'title', label: 'Titles', icon: Type },
  { id: 'color', label: 'Name colours', icon: Palette },
  { id: 'frame', label: 'Frames', icon: UserRound },
]

const RARITY_STYLES: Record<StoreRarity, string> = {
  common: 'border-line text-mute',
  rare: 'border-cold/30 bg-cold/[0.06] text-cold',
  epic: 'border-warm/30 bg-warm/[0.06] text-warm',
  legendary: 'border-fuchsia-400/40 bg-fuchsia-400/[0.08] text-fuchsia-300',
}

export function Store() {
  const { session, ready } = useSession()
  const [state, setState] = useState<StoreState | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<StoreTab>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    getStoreState().then((next) => {
      if (!active) return
      setState(next)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [session?.id])

  const signedIn = Boolean(session)
  const wallet = state?.wallet ?? session?.wallet ?? { sparks: 0, diamonds: 0 }
  const items = state?.items ?? []
  const filtered = tab === 'all' ? items : items.filter((item) => item.kind === tab)

  const handleResult = (next: StoreState | null, message: string, detail: string | null) => {
    if (next) setState(next)
    if (detail) {
      setError(detail)
      setNotice(null)
      return
    }
    setError(null)
    setNotice(message)
    window.dispatchEvent(new Event(SESSION_EVENT))
  }

  const buy = async (item: StoreItem) => {
    setBusy(item.id)
    const result = await purchaseStoreItem(item.id)
    setBusy(null)
    handleResult(result.state, `${item.name} unlocked.`, result.error)
  }

  const equip = async (item: StoreItem) => {
    setBusy(item.id)
    const result = await equipStoreItem(item.id)
    setBusy(null)
    handleResult(result.state, `${item.name} equipped.`, result.error)
  }

  const remove = async (kind: StoreItemKind, name: string) => {
    setBusy(kind)
    const result = await unequipStoreKind(kind)
    setBusy(null)
    handleResult(result.state, `${name} removed.`, result.error)
  }

  return (
    <AppFrame active="store">
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
          <header className="flex flex-col gap-5 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-mute">
                <ShoppingBag className="h-4 w-4 text-warm" /> Cosmetics
              </p>
              <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Store</h1>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-dim">
                Spend sparks and diamonds on permanent titles, name colours, and avatar frames. Equip one
                item per slot; nothing here ever expires.
              </p>
            </div>
            <div className="flex items-center gap-2" aria-label="Your wallet">
              <CurrencyBadge kind="sparks" value={wallet.sparks} />
              <CurrencyBadge kind="diamonds" value={wallet.diamonds} />
            </div>
          </header>

          {!ready || loading ? (
            <p className="py-16 text-center text-sm text-mute">Opening the store…</p>
          ) : !state ? (
            <div className="mt-8 rounded-2xl border border-line bg-panel/60 p-8 text-center">
              <Lock className="mx-auto h-6 w-6 text-mute" />
              <p className="mt-3 text-sm font-semibold text-fg">
                {signedIn ? 'The store could not load.' : 'Sign in to buy and equip cosmetics.'}
              </p>
              <p className="mt-1 text-sm text-mute">
                {signedIn
                  ? 'Refresh the page, or check that the store migration has been applied.'
                  : 'Sparks and diamonds live on your account, so the checkout needs a real session.'}
              </p>
              {!signedIn && (
                <Link
                  href="/login?next=/store"
                  className="mt-5 inline-flex rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink"
                >
                  Sign in
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="mt-8 flex flex-wrap items-center gap-2" role="tablist" aria-label="Store categories">
                {TABS.map((entry) => {
                  const Icon = entry.icon
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      role="tab"
                      aria-selected={tab === entry.id}
                      onClick={() => setTab(entry.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                        tab === entry.id
                          ? 'border-warm/60 bg-warm/10 text-warm'
                          : 'border-line bg-ink/30 text-mute hover:text-fg'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {entry.label}
                    </button>
                  )
                })}
                <span className="ml-auto text-xs text-mute">
                  {state.owned.length} owned · one equipped per slot
                </span>
              </div>

              {error && (
                <p className="mt-4 rounded-xl border border-err/30 bg-err/10 px-3 py-2 text-sm text-err">{error}</p>
              )}
              {notice && !error && (
                <p className="mt-4 rounded-xl border border-ok/30 bg-ok/10 px-3 py-2 text-sm text-ok">{notice}</p>
              )}

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="tabpanel">
                {filtered.map((item) => {
                  const owned = state.owned.includes(item.id)
                  const equipped = state.equipped[item.kind] === item.id
                  const canAfford =
                    wallet.sparks >= item.priceSparks && wallet.diamonds >= item.priceDiamonds
                  const working = busy === item.id || (busy === item.kind && equipped)

                  return (
                    <article
                      key={item.id}
                      className={`flex flex-col rounded-2xl border bg-panel/60 p-5 transition-colors ${
                        equipped ? 'border-warm/50' : 'border-line'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${RARITY_STYLES[item.rarity]}`}
                        >
                          {item.rarity}
                        </span>
                        {equipped ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-warm">
                            <Check className="h-3 w-3" /> Equipped
                          </span>
                        ) : owned ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-ok">Owned</span>
                        ) : null}
                      </div>

                      <div className="mt-4 flex min-h-24 items-center justify-center rounded-xl border border-line bg-ink/40 p-4">
                        <ItemPreview item={item} handle={session?.handle ?? 'you'} />
                      </div>

                      <h2 className="mt-4 text-lg font-bold">{item.name}</h2>
                      <p className="mt-1 flex-1 text-xs leading-relaxed text-mute">{item.description}</p>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-4">
                        {owned ? (
                          <span className="text-xs font-semibold text-mute">{item.kind} slot</span>
                        ) : (
                          <span className="flex items-center gap-1.5">
                            {item.priceSparks > 0 && (
                              <CurrencyBadge kind="sparks" value={item.priceSparks} />
                            )}
                            {item.priceDiamonds > 0 && (
                              <CurrencyBadge kind="diamonds" value={item.priceDiamonds} />
                            )}
                          </span>
                        )}

                        {!signedIn ? (
                          <Link
                            href="/login?next=/store"
                            className="rounded-lg border border-line px-3 py-2 text-xs font-bold text-dim transition-colors hover:bg-raise hover:text-fg"
                          >
                            Sign in
                          </Link>
                        ) : equipped ? (
                          <button
                            type="button"
                            onClick={() => void remove(item.kind, item.name)}
                            disabled={busy !== null}
                            className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-mute transition-colors hover:bg-raise hover:text-fg disabled:opacity-40"
                          >
                            {working ? 'Removing…' : 'Remove'}
                          </button>
                        ) : owned ? (
                          <button
                            type="button"
                            onClick={() => void equip(item)}
                            disabled={busy !== null}
                            className="rounded-lg bg-warm px-3 py-2 text-xs font-bold text-warm-ink disabled:opacity-40"
                          >
                            {working ? 'Equipping…' : 'Equip'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void buy(item)}
                            disabled={busy !== null || !canAfford}
                            title={canAfford ? undefined : 'Not enough sparks or diamonds'}
                            className="rounded-lg bg-warm px-3 py-2 text-xs font-bold text-warm-ink disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {working ? 'Buying…' : canAfford ? 'Buy' : 'Need more'}
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>

              {filtered.length === 0 && (
                <p className="py-16 text-center text-sm text-mute">No items in this slot yet.</p>
              )}
            </>
          )}
        </div>
      </main>
    </AppFrame>
  )
}

function ItemPreview({ item, handle }: { item: StoreItem; handle: string }) {
  if (item.kind === 'title') {
    return (
      <span className="rounded-full border border-warm/30 bg-warm/[0.08] px-3 py-1 text-center text-xs font-bold uppercase tracking-wider text-warm">
        {item.value}
      </span>
    )
  }

  if (item.kind === 'color') {
    return (
      <span className="flex items-center gap-3">
        <span
          className="h-8 w-8 rounded-full border border-white/20"
          style={{ backgroundColor: item.value }}
          aria-hidden
        />
        <span className="font-mono text-lg font-bold" style={{ color: item.value }}>
          @{handle}
        </span>
      </span>
    )
  }

  return (
    <span className={`grid h-14 w-14 place-items-center rounded-full bg-warm text-sm font-black text-warm-ink ${frameRingClass(item.value)}`}>
      {handle.slice(0, 2).toUpperCase()}
    </span>
  )
}
