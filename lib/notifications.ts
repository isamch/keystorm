'use client'

import { useCallback, useEffect, useState } from 'react'

import { playNotificationSound } from '@/lib/sound'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import type { AppNotification } from '@/lib/types'

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function normalize(value: unknown): AppNotification | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const id = typeof row.id === 'number' ? row.id : Number(row.id)
  const title = text(row.title)
  if (!Number.isFinite(id) || !title) return null
  const href = text(row.href)
  return {
    id,
    kind: text(row.kind) || 'system',
    title,
    body: text(row.body),
    href: href.startsWith('/') && !href.startsWith('//') ? href : null,
    readAt: text(row.read_at) || null,
    createdAt: text(row.created_at),
  }
}

export async function fetchNotifications(userId: string): Promise<AppNotification[]> {
  if (!isSupabaseConfigured()) return []
  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase
    .from('notifications')
    .select('id, kind, title, body, href, read_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20)

  if (error || !data) return []
  return data
    .map((item: unknown) => normalize(item))
    .filter((item: AppNotification | null): item is AppNotification => item !== null)
}

async function markRead(id: number): Promise<boolean> {
  if (!isSupabaseConfigured()) return false
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.rpc('mark_notification_read', { p_id: id })
  return !error
}

async function markAll(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.rpc('mark_all_notifications_read')
  return !error
}

export function useNotifications(userId?: string) {
  const [items, setItems] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(false)

  const reload = useCallback(async () => {
    if (!userId || !isSupabaseConfigured()) {
      setItems([])
      setLoading(false)
      return
    }
    setLoading(true)
    const next = await fetchNotifications(userId)
    setItems(next)
    setLoading(false)
  }, [userId])

  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) {
      setItems([])
      return
    }

    void reload()

    const supabase = getSupabaseBrowserClient()
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (payload: { new: unknown }) => {
          const item = normalize(payload.new)
          if (!item) return
          playNotificationSound()
          setItems((prev) => (prev.some((row) => row.id === item.id) ? prev : [item, ...prev].slice(0, 20)))
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [userId, reload])

  const read = useCallback(async (id: number) => {
    const stamp = new Date().toISOString()
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, readAt: stamp } : item)))
    const ok = await markRead(id)
    if (!ok) setItems((prev) => prev.map((item) => (item.id === id ? { ...item, readAt: null } : item)))
  }, [])

  const readAll = useCallback(async () => {
    const stamp = new Date().toISOString()
    setItems((prev) => prev.map((item) => ({ ...item, readAt: item.readAt ?? stamp })))
    const ok = await markAll()
    if (!ok) void reload()
  }, [reload])

  return {
    items,
    unread: items.filter((item) => item.readAt === null).length,
    loading,
    read,
    readAll,
    reload,
  }
}
