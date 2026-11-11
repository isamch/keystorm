'use client'

import { createBrowserClient } from '@supabase/ssr'

import { supabaseConfig } from './config'

let client: ReturnType<typeof createBrowserClient> | null = null

export function getSupabaseBrowserClient() {
  if (!client) {
    const { url, anonKey } = supabaseConfig()
    client = createBrowserClient(url, anonKey)
  }
  return client
}
