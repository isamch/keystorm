'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Lock,
  Palette,
  ShoppingBag,
  Sparkles,
  Type,
  UserRound,
  X,
} from 'lucide-react'

import { AppFrame } from '@/components/AppFrame'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { CurrencyBadge } from '@/components/economy/currency'
import { frameRingClass } from '@/lib/cosmetics'
import { SESSION_EVENT, useSession } from '@/lib/session'
import { playClaimSound, playReadySound } from '@/lib/sound'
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
type PendingAction = { action: 'buy' | 'equip' | 'remove'; item: StoreItem }
type Toast = { tone: 'ok' | 'err'; message: string }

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

const KIND_LABEL: Record<StoreItemKind, string> = {
  title: 'Title',
  color: 'Name colour',
  frame: 'Avatar frame',
}

export function Store() {
  const { session, ready } = useSession()
  const reduce = useReducedMotion()
  const [state, setState] = useState<StoreState | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<StoreTab>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)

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

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const signedIn = Boolean(session)
  const wallet = state?.wallet ?? session?.wallet ?? { sparks: 0, diamonds: 0 }
  const items = state?.items ?? []
  const filtered = tab === 'all' ? items : items.filter((item) => item.kind === tab)
  const equippedSlots = (['title', 'color', 'frame'] as const).map((kind) => ({
    kind,
    item: items.find((item) => item.id === state?.equipped[kind]),
  }))

  const runAction = async () => {
    if (!pending || busy) return
    const { action, item } = pending
    setBusy(`${action}:${item.id}`)
    const result =
      action === 'buy'
        ? await purchaseStoreItem(item.id)
        : action === 'equip'
          ? await equipStoreItem(item.id)
          : await unequipStoreKind(item.kind)
    setBusy(null)
    setPending(null)

    if (result.error) {
      setToast({ tone: 'err', message: result.error })
      return
    }

    if (result.state) setState(result.state)
    if (action === 'buy') playClaimSound()
    else if (action === 'equip') playReadySound()
    setToast({
      tone: 'ok',
      message:
        action === 'buy'
          ? `${item.name} is now yours.`
          : action === 'equip'
            ? `${item.name} equipped.`
            : `${item.name} removed.`,
    })
    window.dispatchEvent(new Event(SESSION_EVENT))
  }

  const equippedName = pending
    ? items.find((item) => item.id === state?.equipped[pending.item.kind])?.name
    : null
  const nextSparks = pending ? wallet.sparks - pending.item.priceSparks : wallet.sparks
  const nextDiamonds = pending ? wallet.diamonds - pending.item.priceDiamonds : wallet.diamonds

  return (
    <AppFrame active="store">
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
          <header className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-panel/80 via-panel/35 to-ink/10 p-6 sm:p-8">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-warm/10 blur-3xl"
            />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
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
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {equippedSlots.map((slot) => {
                  const Icon = slot.kind === 'title' ? Type : slot.kind === 'color' ? Palette : UserRound
                  return (
                    <div
                      key={slot.kind}
                      className="flex items-center gap-3 rounded-xl border border-line bg-panel/40 px-4 py-3"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-ink/30 text-mute">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">
                          {KIND_LABEL[slot.kind]}
                        </p>
                        <p className={`truncate text-sm font-semibold ${slot.item ? 'text-fg' : 'text-faint'}`}>
                          {slot.item?.name ?? 'Empty slot'}
                        </p>
                      </div>
                      {slot.item && <Check className="ml-auto h-4 w-4 shrink-0 text-ok" aria-label="Equipped" />}
                    </div>
                  )
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2" role="tablist" aria-label="Store categories">
                {TABS.map((entry) => {
                  const Icon = entry.icon
                  const count =
                    entry.id === 'all' ? items.length : items.filter((item) => item.kind === entry.id).length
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
                      <span className="font-mono text-[10px] opacity-60">{count}</span>
                    </button>
                  )
                })}
                <span className="ml-auto text-xs text-mute">
                  {state.owned.length} owned · one equipped per slot
                </span>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="tabpanel">
                {filtered.map((item, index) => {
                  const owned = state.owned.includes(item.id)
                  const equipped = state.equipped[item.kind] === item.id
                  const canAfford =
                    wallet.sparks >= item.priceSparks && wallet.diamonds >= item.priceDiamonds
                  const working =
                    busy === `buy:${item.id}` ||
                    busy === `equip:${item.id}` ||
                    busy === `remove:${item.id}`

                  return (
                    <motion.article
                      key={item.id}
                      layout
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: reduce ? 0 : 0.24,
                        delay: reduce ? 0 : Math.min(index * 0.025, 0.2),
                        ease: [0.23, 1, 0.32, 1],
                      }}
                      whileHover={reduce ? undefined : { y: -3 }}
                      className={`group flex flex-col rounded-2xl border bg-panel/60 p-5 transition-colors ${
                        equipped ? 'border-warm/50 bg-warm/[0.03]' : 'border-line'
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

                      <div className="mt-4 flex min-h-24 items-center justify-center rounded-xl border border-line bg-gradient-to-br from-ink/50 to-panel/30 p-4 transition-colors group-hover:border-warm/20">
                        <ItemPreview item={item} handle={session?.handle ?? 'you'} />
                      </div>

                      <h2 className="mt-4 text-lg font-bold">{item.name}</h2>
                      <p className="mt-1 flex-1 text-xs leading-relaxed text-mute">{item.description}</p>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-4">
                        {owned ? (
                          <span className="text-xs font-semibold text-mute">{KIND_LABEL[item.kind]} slot</span>
                        ) : (
                          <span className="flex items-center gap-1.5">
                            {item.priceSparks > 0 && <CurrencyBadge kind="sparks" value={item.priceSparks} />}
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
                            onClick={() => setPending({ action: 'remove', item })}
                            disabled={busy !== null}
                            className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-mute transition-colors hover:bg-raise hover:text-fg disabled:opacity-40"
                          >
                            {working ? 'Removing…' : 'Remove'}
                          </button>
                        ) : owned ? (
                          <button
                            type="button"
                            onClick={() => setPending({ action: 'equip', item })}
                            disabled={busy !== null}
                            className="rounded-lg bg-warm px-3 py-2 text-xs font-bold text-warm-ink transition-transform active:scale-[0.98] disabled:opacity-40"
                          >
                            {working ? 'Equipping…' : 'Equip'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPending({ action: 'buy', item })}
                            disabled={busy !== null || !canAfford}
                            title={canAfford ? undefined : 'Not enough sparks or diamonds'}
                            className="rounded-lg bg-warm px-3 py-2 text-xs font-bold text-warm-ink transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {working ? 'Buying…' : canAfford ? 'Buy' : 'Need more'}
                          </button>
                        )}
                      </div>
                    </motion.article>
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

      <ConfirmDialog
        open={pending !== null}
        title={
          pending?.action === 'buy'
            ? `Unlock ${pending.item.name}?`
            : pending?.action === 'equip'
              ? `Equip ${pending.item.name}?`
              : `Remove ${pending?.item.name ?? 'item'}?`
        }
        description={
          pending?.action === 'buy'
            ? 'Permanent cosmetic. Your wallet updates immediately.'
            : pending?.action === 'equip'
              ? 'This changes how you appear across the arena.'
              : 'You keep the item in your collection and can equip it again later.'
        }
        confirmLabel={
          busy
            ? 'Processing…'
            : pending?.action === 'buy'
              ? 'Confirm purchase'
              : pending?.action === 'equip'
                ? 'Equip item'
                : 'Remove item'
        }
        tone={pending?.action === 'remove' ? 'danger' : 'warm'}
        busy={busy !== null}
        icon={
          pending?.action === 'buy' ? (
            <ShoppingBag className="h-5 w-5" />
          ) : pending?.action === 'equip' ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : (
            <AlertTriangle className="h-5 w-5" />
          )
        }
        onConfirm={() => void runAction()}
        onClose={() => {
          if (!busy) setPending(null)
        }}
      >
        {pending && (
          <div className="rounded-xl border border-line bg-ink/30 p-4">
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 items-center justify-center rounded-lg border border-line bg-panel/50 px-3 py-4">
                <ItemPreview item={pending.item} handle={session?.handle ?? 'you'} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-fg">{pending.item.name}</p>
                <p className="mt-0.5 text-xs text-mute">
                  {pending.item.rarity} · {KIND_LABEL[pending.item.kind]}
                </p>
              </div>
            </div>

            {pending.action === 'buy' ? (
              <div className="mt-4 space-y-2 border-t border-line pt-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-mute">Price</span>
                  <span className="flex items-center gap-1.5">
                    {pending.item.priceSparks > 0 && (
                      <CurrencyBadge kind="sparks" value={pending.item.priceSparks} />
                    )}
                    {pending.item.priceDiamonds > 0 && (
                      <CurrencyBadge kind="diamonds" value={pending.item.priceDiamonds} />
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-mute">After purchase</span>
                  <span className="flex items-center gap-1.5">
                    <CurrencyBadge kind="sparks" value={Math.max(0, nextSparks)} />
                    <CurrencyBadge kind="diamonds" value={Math.max(0, nextDiamonds)} />
                  </span>
                </div>
              </div>
            ) : pending.action === 'equip' ? (
              <p className="mt-3 border-t border-line pt-3 text-xs text-mute">
                {equippedName && equippedName !== pending.item.name
                  ? `Replaces ${equippedName} in the ${KIND_LABEL[pending.item.kind].toLowerCase()} slot.`
                  : `Fills the ${KIND_LABEL[pending.item.kind].toLowerCase()} slot.`}
              </p>
            ) : (
              <p className="mt-3 border-t border-line pt-3 text-xs text-mute">
                Your profile will show the empty slot until you equip something else.
              </p>
            )}
          </div>
        )}
      </ConfirmDialog>

      <AnimatePresence>
        {toast && (
          <motion.div
            key={`${toast.tone}:${toast.message}`}
            role="status"
            initial={reduce ? false : { opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: reduce ? 0 : 0.2 }}
            className={`fixed bottom-4 left-4 right-4 z-[90] flex items-start gap-3 rounded-xl border px-4 py-3 shadow-2xl shadow-black/40 sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm ${
              toast.tone === 'ok'
                ? 'border-ok/35 bg-[#0d1f17] text-ok'
                : 'border-err/35 bg-[#241010] text-err'
            }`}
          >
            {toast.tone === 'ok' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <p className="min-w-0 flex-1 text-sm font-semibold">{toast.message}</p>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="grid h-6 w-6 shrink-0 place-items-center rounded-md opacity-70 transition-colors hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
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
    <span
      className={`grid h-14 w-14 place-items-center rounded-full bg-warm text-sm font-black text-warm-ink ${frameRingClass(item.value)}`}
    >
      {handle.slice(0, 2).toUpperCase()}
    </span>
  )
}
