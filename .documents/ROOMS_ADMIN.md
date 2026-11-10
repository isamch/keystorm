# Keystorm — Rooms & Owner Dashboard

**Status:** Working spec
**Date:** 2026-11-10
**Owner:** Isam
**Related:** `GAME_MODES.md`, `ARCHITECTURE_DATA.md`

## Room identity

Every room has two identifiers:

- **Room ID:** 6 digits, public, shareable, used to join.
- **Private code:** 4–6 characters, required only for private rooms. Never shown in the public list or URL.

| Visibility | Listed in `/rooms` | Join method |
|---|---|---|
| Public | Yes | Room ID |
| Private | No | Room ID + private code |

## Room lifecycle

`waiting → countdown → live → finished → closed`

- Host creates the room with a mode, capacity, visibility, and optional category.
- Players join by Room ID (public) or Room ID + code (private).
- Host starts when at least 2 players are ready.
- Rooms support 2–8 players; they do not need to be full.
- Room settings are snapshotted at creation or start, so owner changes do not rewrite a live room.

## Room rules

- 3 rounds, cumulative points, highest total wins.
- Same text for every player in a round.
- No rank/RP; no Diamonds/RP rewards.
- Private code is hashed; compare server-side only.
- Host can kick, transfer host, close; owner can close any room.
- Idle rooms expire (default 30 minutes).

## Owner dashboard

Route: `/admin`
Access: `owner` role only in production. Mock mode is open for development and shows a “Mock owner” banner.

### Sections

- **Battle Royale:** default total players (5), min/max, rounds (3), elimination mode, round duration, category/difficulty rotation.
- **Rooms:** max players (8), min players (2), public/private allowed, default visibility, code length, idle timeout.
- **Duel:** durations, bot fallback, category.
- **Daily:** attempts, unlock time, weekday rotation.
- **Text:** enabled categories/languages, daily category.
- **Economy:** Diamonds/Sparks/RP toggles and reward values (pending final approval).
- **Feature flags:** Store, Ranked BR, Rooms, Coach, maintenance mode.
- **Audit log:** actor, key, before, after, timestamp.

### Configuration rules

- Values come from `game_settings`, never from hardcoded component constants.
- Validate ranges and show inline errors.
- Save only changed fields.
- Apply to **new** rooms/matches; snapshot into the room row.
- Every change writes `admin_audit_log`.
- Default owner settings:

```json
{
  "br_default_players": 5,
  "br_min_players": 2,
  "br_max_players": 100,
  "br_rounds": 3,
  "br_elimination": "5-3-2-1",
  "br_round_seconds": 30,
  "duel_default_seconds": 60,
  "duel_bot_fallback": true,
  "daily_attempts": 3,
  "daily_category": "mixed",
  "room_min_players": 2,
  "room_max_players": 8,
  "room_rounds": 3,
  "room_default_visibility": "public",
  "room_code_length": 6,
  "room_idle_minutes": 30
}
```

## Supabase access

- `profiles.role`: `owner | admin | player` (start with `owner` + `player`).
- `game_settings`: public read of safe fields, owner-only write.
- `rooms`: public read only when `visibility = 'public'` and status is joinable; private rooms readable by host/members.
- `room_players`: own row insert/read; host can manage.
- Join, create, start, and settings updates go through RPC/Edge Functions; never trust the client for capacity or passwords.
