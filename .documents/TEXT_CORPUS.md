# Keystorm — Text Corpus & Learning

**Status:** Working spec
**Date:** 2026-11-10
**Owner:** Isam
**Related:** `GAME_MODES.md`, `PRD.md`

## Current state (before this spec)

- Daily text is one fixed string per language in `lib/mock-data.ts`.
- Duel uses one fixed `DUEL_TEXT`.
- `GAUNTLET.kind` is always “Common words”.
- No categories, difficulty, source, license, takeaways, or glossary.

## Selection rules

| Mode | Selection |
|---|---|
| Daily | Deterministic per date + language; same text for all players on that language. Not random per player. |
| Duel | Server picks from a curated pool; both players get the same text; avoid recent repeats. |
| Custom Room | Host picks category/difficulty, server picks; all players get the same text. |
| Battle Royale | Curated rounds; difficulty escalates; same text for every player in the round. |
| Free Play | Player chooses category/difficulty or Random. |

Randomness is **controlled**: it selects from reviewed texts, never generates word salad on the fly.

## Categories

Launch set:

1. Common words — drill; clearly labelled.
2. Prose / literature — meaningful paragraphs.
3. Code — Python, JavaScript, SQL, Markdown; valid, purposeful snippets.
4. Science & tech — explanations, verified facts.
5. History & culture — MENA/Morocco; native review.
6. Quotes — short, attributed, licensed.

Later: Mixed/chaos (numbers/symbols drill), Arabic poetry, Darija, Tamazight, community picks.

## Text record

```ts
type TextRecord = {
  id: string
  slug: string
  lang: Lang
  dir: 'ltr' | 'rtl'
  title: string
  category: TextCategory
  tags: string[]
  difficulty: 1 | 2 | 3 | 4 | 5
  content: string
  chars: number
  sourceName: string | null
  sourceUrl: string | null
  author: string | null
  license: string
  summary: string
  takeaways: { text: string; sourceUrl?: string }[]
  glossary: { term: string; definition: string }[]
  codeLang?: string
  codeNotes?: string
  status: 'draft' | 'review' | 'published'
  reviewedBy?: string
  reviewedAt?: string
}
```

## Learning card

Shown **after** a run, collapsed by default on mobile:

- Title, category, difficulty, source/license.
- One-sentence summary.
- 2–3 verified takeaways.
- 3–5 glossary terms.
- Code: “What this code does” + concepts.
- Arabic/Darija/Tamazight: vocabulary/culture note; native-reviewed.

Never show learning content during a rated race. It must not affect fairness.

## Code category

- Real code with a purpose, not random symbols.
- Valid syntax; no secrets, keys, or copied proprietary code.
- Start with short 1–5 line snippets; multi-line indentation is a later engine feature.
- Display with the project’s mono font; preserve exact whitespace.
- Post-race: explain the language, what it does, and the concepts.

## Sourcing & licensing

- Public domain, original, or explicitly licensed content.
- No scraping copyrighted books.
- Keep `source`, `author`, `license`, and `sourceUrl` for every published text.
- Arabic, Darija, and Tamazight texts require native review.
- Facts need a source; no invented trivia.
- “Common words” and “Mixed/chaos” are drills, not learning texts.

## Daily rotation

Follows the weekday theme, localised per language:

- Mon: common words
- Tue: literature / Arabic prose
- Wed: code
- Thu: quote
- Fri: mixed / numbers
- Sat: long-form
- Sun: community pick

If a theme has no suitable reviewed text in a language, fall back to prose and show the real category in the UI.
