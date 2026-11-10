# Keystorm

Competitive typing arena — the Next.js implementation of the [PRD](./.documents/PRD.md).

Originally exported as a React/Vite prototype from [Magic Patterns](https://www.magicpatterns.com/os/7CTDvE3EafBAavwJChdic6?file=9QBc8Gd7K9s368kc7zZmBs), now migrated to **Next.js 16 (App Router) + TypeScript + Tailwind CSS v4**.

## Getting started

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

Other scripts:

```bash
npm run build      # production build
npm run start      # serve the production build
npm run typecheck  # tsc --noEmit
```

## Routes

| Route | Screen |
|---|---|
| `/` | Landing page — animated hero, live typing demo, pillars, coach, languages, arena |
| `/play` | Mode hub — Duel, Battle Royale, Rooms, Daily |
| `/arena` | Mock Battle Royale — 5 players, 3 rounds, elimination |
| `/rooms` | Public room list, create room, join by Room ID |
| `/room/[roomId]` | Room lobby, private code, 3-round room race |
| `/admin` | Mock owner dashboard — settings for BR, rooms, flags |
| `/daily` | Daily Gauntlet (playable immediately) |
| `/duel` | Casual duel — matchmaking, countdown, race |
| `/result` | Result + Coach analysis + share card (reads the last run) |
| `/leaderboard` | Global / Arabic / Arabizi / Morocco leaderboard + weekly league |
| `/profile/isam` | Public profile, graphs, rivals |
| `/profile` | Redirects to `/profile/isam` |

## Project structure

```
app/            Next.js App Router routes, layout, global styles, run provider
components/     UI + the five screens (daily, duel, result, leaderboard, profile)
components/landing/
                Landing page: header, hero, live typing demo, sections
hooks/          useTyping — the typing engine (grapheme-aware, Arabic-safe)
lib/
  types.ts      Shared domain types
  mock-data.ts  All mock content (players, texts, ratings, coach data)
  mock-api.ts   Async mock API — swap these for fetch() when a backend exists
```

## Mock data

Everything is currently mocked:

- `lib/mock-data.ts` holds the fixtures.
- `lib/mock-api.ts` exposes async functions (`getGauntlet`, `getDuelSetup`,
  `getLeaderboard`, `getProfile`) with a small artificial latency.
- `lib/game.ts` holds mock owner settings, rooms, and arena helpers.
- Owner settings and rooms persist in `localStorage`; new rooms snapshot
  settings, and live rooms are not rewritten.
- `/admin` is open in mock mode; production requires the owner role.

The last completed run is kept in `sessionStorage` so `/result` survives a
refresh. Opening `/result` directly falls back to a sample run.

Planning docs for modes, rooms, text, economy, architecture, and QA live in
`.documents/`.
