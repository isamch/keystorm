'use client'

import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import type { Wallet } from '@/lib/types'

export type StoreItemKind = 'title' | 'color' | 'frame'
export type StoreRarity = 'common' | 'rare' | 'epic' | 'legendary'

export type StoreItem = {
  id: string
  kind: StoreItemKind
  name: string
  description: string
  value: string
  rarity: StoreRarity
  priceSparks: number
  priceDiamonds: number
}

export type StoreEquipped = {
  title: string | null
  color: string | null
  frame: string | null
}

export type StoreState = {
  items: StoreItem[]
  owned: string[]
  equipped: StoreEquipped
  wallet: Wallet
}

export type StoreActionResult = {
  state: StoreState | null
  error: string | null
}

const KINDS: StoreItemKind[] = ['title', 'color', 'frame']
const RARITIES: StoreRarity[] = ['common', 'rare', 'epic', 'legendary']

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : fallback
}

function normalizeItem(value: unknown): StoreItem | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const id = text(row.id)
  const name = text(row.name)
  const kind = KINDS.includes(row.kind as StoreItemKind) ? (row.kind as StoreItemKind) : null
  if (!id || !name || !kind) return null
  return {
    id,
    kind,
    name,
    description: text(row.description) ?? '',
    value: text(row.value) ?? '',
    rarity: RARITIES.includes(row.rarity as StoreRarity) ? (row.rarity as StoreRarity) : 'common',
    priceSparks: number(row.priceSparks),
    priceDiamonds: number(row.priceDiamonds),
  }
}

function normalizeState(value: unknown): StoreState | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const items = Array.isArray(row.items)
    ? row.items.map(normalizeItem).filter((item): item is StoreItem => item !== null)
    : []
  if (!items.length) return null

  const owned = Array.isArray(row.owned)
    ? row.owned.filter((id): id is string => typeof id === 'string')
    : []
  const equippedRow = row.equipped && typeof row.equipped === 'object' ? (row.equipped as Record<string, unknown>) : {}
  const walletRow = row.wallet && typeof row.wallet === 'object' ? (row.wallet as Record<string, unknown>) : {}

  return {
    items,
    owned,
    equipped: {
      title: text(equippedRow.title),
      color: text(equippedRow.color),
      frame: text(equippedRow.frame),
    },
    wallet: {
      sparks: number(walletRow.sparks),
      diamonds: number(walletRow.diamonds),
    },
  }
}

function failure(error: unknown, fallback: string): StoreActionResult {
  return {
    state: null,
    error: error instanceof Error ? error.message : fallback,
  }
}

export async function getStoreState(): Promise<StoreState | null> {
  if (!isSupabaseConfigured()) return null
  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_store_state')
    if (error) return null
    return normalizeState(data)
  } catch {
    return null
  }
}

export async function purchaseStoreItem(itemId: string): Promise<StoreActionResult> {
  if (!isSupabaseConfigured()) return { state: null, error: 'The store needs a configured account backend.' }

  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('purchase_store_item', { p_item_id: itemId })
    if (error) return { state: null, error: error.message }
    const state = await getStoreState()
    return { state, error: state ? null : 'Purchase saved, but the store could not refresh.' }
  } catch (error) {
    return failure(error, 'Could not buy this item.')
  }
}

export async function equipStoreItem(itemId: string): Promise<StoreActionResult> {
  if (!isSupabaseConfigured()) return { state: null, error: 'The store needs a configured account backend.' }

  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('equip_store_item', { p_item_id: itemId })
    if (error) return { state: null, error: error.message }
    const state = await getStoreState()
    return { state, error: state ? null : 'Item equipped, but the store could not refresh.' }
  } catch (error) {
    return failure(error, 'Could not equip this item.')
  }
}

export async function unequipStoreKind(kind: StoreItemKind): Promise<StoreActionResult> {
  if (!isSupabaseConfigured()) return { state: null, error: 'The store needs a configured account backend.' }

  try {
    const supabase = getSupabaseBrowserClient()
    const { error } = await supabase.rpc('unequip_store_kind', { p_kind: kind })
    if (error) return { state: null, error: error.message }
    const state = await getStoreState()
    return { state, error: state ? null : 'Item removed, but the store could not refresh.' }
  } catch (error) {
    return failure(error, 'Could not remove this item.')
  }
}

export const STORE_ITEM_KINDS = KINDS
