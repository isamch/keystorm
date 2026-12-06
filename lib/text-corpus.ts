'use client'

import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import type { Lang } from '@/lib/types'

export type TextCategory = 'common' | 'prose' | 'code' | 'science' | 'history' | 'quotes'

export type TextTakeaway = {
  text: string
  sourceUrl?: string
}

export type TextGlossaryEntry = {
  term: string
  definition: string
}

export type RaceText = {
  id: string
  slug: string
  lang: Lang
  dir: 'ltr' | 'rtl'
  title: string
  category: TextCategory
  difficulty: number
  content: string
  chars: number
  sourceName: string | null
  sourceUrl: string | null
  author: string | null
  license: string
  summary: string | null
  takeaways: TextTakeaway[]
  glossary: TextGlossaryEntry[]
  codeLang: string | null
  codeNotes: string | null
  date?: string
  theme?: TextCategory
  fallback?: boolean
}

export type RaceTextOptions = {
  mode?: 'duel' | 'room' | 'battle-royale' | 'freeplay'
  lang?: Lang
  category?: TextCategory | null
  difficultyMin?: number
  difficultyMax?: number
  excludeId?: string | null
}

export const TEXT_CATEGORY_LABELS: Record<TextCategory, string> = {
  common: 'Common words',
  prose: 'Prose',
  code: 'Code',
  science: 'Science',
  history: 'History',
  quotes: 'Quotes',
}

const LANGS: Lang[] = ['en', 'ar', 'fr', 'arabizi', 'es', 'zgh']
const CATEGORIES: TextCategory[] = ['common', 'prose', 'code', 'science', 'history', 'quotes']

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function number(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function normalizeTakeaways(value: unknown): TextTakeaway[] {
  if (!Array.isArray(value)) return []

  return value.flatMap((item) => {
    if (typeof item === 'string' && item.trim()) return [{ text: item }]
    if (!item || typeof item !== 'object') return []

    const entry = item as { text?: unknown; sourceUrl?: unknown }
    const body = text(entry.text)
    if (!body) return []

    const sourceUrl = text(entry.sourceUrl)
    return sourceUrl ? [{ text: body, sourceUrl }] : [{ text: body }]
  })
}

function normalizeGlossary(value: unknown): TextGlossaryEntry[] {
  if (!Array.isArray(value)) return []

  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []

    const entry = item as { term?: unknown; definition?: unknown }
    const term = text(entry.term)
    const definition = text(entry.definition)
    return term && definition ? [{ term, definition }] : []
  })
}

export function normalizeRaceText(value: unknown): RaceText | null {
  if (!value || typeof value !== 'object') return null

  const row = value as Record<string, unknown>
  const id = text(row.id)
  const slug = text(row.slug)
  const content = text(row.content)

  if (!id || !slug || !content) return null

  const lang = LANGS.includes(row.lang as Lang) ? (row.lang as Lang) : 'en'
  const category = CATEGORIES.includes(row.category as TextCategory)
    ? (row.category as TextCategory)
    : 'prose'
  const theme = CATEGORIES.includes(row.theme as TextCategory) ? (row.theme as TextCategory) : undefined

  return {
    id,
    slug,
    lang,
    dir: row.dir === 'rtl' ? 'rtl' : 'ltr',
    title: text(row.title) ?? 'Daily text',
    category,
    difficulty: Math.min(5, Math.max(1, Math.round(number(row.difficulty, 1)))),
    content,
    chars: Math.round(number(row.chars, content.length)),
    sourceName: text(row.sourceName),
    sourceUrl: text(row.sourceUrl),
    author: text(row.author),
    license: text(row.license) ?? 'original',
    summary: text(row.summary),
    takeaways: normalizeTakeaways(row.takeaways),
    glossary: normalizeGlossary(row.glossary),
    codeLang: text(row.codeLang),
    codeNotes: text(row.codeNotes),
    date: text(row.date) ?? undefined,
    theme,
    fallback: typeof row.fallback === 'boolean' ? row.fallback : undefined,
  }
}

export async function fetchDailyText(
  lang: Lang,
  date?: string,
): Promise<{ text: RaceText | null; error: string | null }> {
  if (!isSupabaseConfigured()) return { text: null, error: null }

  try {
    const supabase = getSupabaseBrowserClient()
    const args: Record<string, string> = { p_lang: lang }
    if (date) args.p_date = date

    const { data, error } = await supabase.rpc('get_daily_text', args)
    if (error) return { text: null, error: error.message }

    return { text: normalizeRaceText(data), error: null }
  } catch (error) {
    return {
      text: null,
      error: error instanceof Error ? error.message : 'Could not load the daily text.',
    }
  }
}

export async function fetchRaceText(
  options: RaceTextOptions = {},
): Promise<{ text: RaceText | null; error: string | null }> {
  if (!isSupabaseConfigured()) return { text: null, error: null }

  try {
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase.rpc('get_race_text', {
      p_mode: options.mode ?? 'freeplay',
      p_lang: options.lang ?? 'en',
      p_category: options.category ?? null,
      p_difficulty_min: options.difficultyMin ?? 1,
      p_difficulty_max: options.difficultyMax ?? 5,
      p_exclude: options.excludeId ?? null,
    })

    if (error) return { text: null, error: error.message }
    return { text: normalizeRaceText(data), error: null }
  } catch (error) {
    return {
      text: null,
      error: error instanceof Error ? error.message : 'Could not load a race text.',
    }
  }
}
