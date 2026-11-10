# Keystorm — Game Modes

**Status:** Working spec
**Date:** 2026-11-10
**Owner:** Isam
**Related:** `PRD.md`, `ROOMS_ADMIN.md`, `TEXT_CORPUS.md`

## Mode summary

| Mode | Players | Account | Rating | Text | Purpose |
|---|---|---|---|---|---|
| Duel | 2 | No | No (casual) | Same text for both | Fast 1v1 fun |
| Battle Royale (Arena) | 5 default | Account for ranked later | Future | Same text each round | Elimination spectacle |
| Custom Room | 2–8 | No | No | Same text each round | Play with friends |
| Daily Gauntlet | Solo | No | No | Same daily text | Habit / share card |
| Free Play | Solo | No | No | Player-chosen category | Practice |
| Coach | Solo | No | No | Drill text | Skill improvement |

Rooms are **custom Battle rooms** for now. Duel remains a separate quick-play mode.

## Battle Royale — MVP rules

- Default **5 players total** (owner + 4 opponents).
- **3 rounds**.
- **Option A elimination** (recommended and current default):
  - Round 1: 5 → 3 (slowest 2 eliminated)
  - Round 2: 3 → 2 (slowest 1 eliminated)
  - Round 3: 2 → 1 (head-to-head final)
- Every player in a round receives the **same text**.
- Round result is based on **net WPM**; tie-break: accuracy, then finish time.
- Text difficulty escalates by round.
- Disconnect: 5s grace, then eliminated.
- Owner can change total players and rounds from `/admin`. New rooms snapshot the settings; live rooms are unaffected.
- If the owner changes player count, the server derives a valid elimination plan. With 5/3 the plan above is the default.

## Custom Rooms

- Capacity: **minimum 2, maximum 8** players.
- Host can start when at least **2 players** are ready; the room does not have to be full.
- **3 rounds**, cumulative points; highest total wins. This keeps 2–3 player rooms fair without forcing early elimination.
- Every room has a **6-digit Room ID**.
- Visibility:
  - **Public:** listed in `/rooms`, join with Room ID.
  - **Private:** hidden from the list, join with Room ID + private code.
- Private code: **4–6 characters**, stored hashed server-side, never placed in a URL.
- Host controls: start, kick, transfer host, close room.
- Owner can close any room and change global room limits.

## Duel

- Casual 1v1, 30/60/120 seconds, same text for both.
- No signup required for casual play; anonymous session.
- No rank/RP in casual Duel.
- Bot fallback remains clearly labelled.

## Daily Gauntlet

- One text per day, deterministic; not random per player.
- Theme rotates by weekday; the UI shows the category.
- Language-specific text; leaderboards are per language.
- Learning card appears **after** the run, never during it.

## Free Play

- Player selects category, language, and duration, or presses Random.
- No rating; optional local run history.

## Play hub

`/play` is the mode hub, not a text browser:

- Duel
- Battle Royale
- Custom Rooms
- Daily Gauntlet
- Free Play
- Coach

Text categories belong inside each mode, not in the top-level navigation.
