# Keystorm — Architecture & Data

**Status:** Working spec
**Date:** 2026-11-10
**Owner:** Isam
**Related:** `ROOMS_ADMIN.md`, `GAME_MODES.md`, `TEXT_CORPUS.md`

## Phase order

1. Documentation (this folder).
2. Next.js front end with mock data.
3. Supabase auth, Postgres, RPC, RLS, realtime.

Keep the mock API contract identical to the future Supabase RPC contract so UI code does not change.

## Front end

- Next.js App Router + TypeScript + Tailwind.
- Routes: `/play`, `/arena`, `/rooms`, `/room/[roomId]`, `/admin`; existing `/duel`, `/daily`, `/leaderboard`, `/profile/[handle]`.
- Mock state: `lib/mock-config.ts`, `lib/mock-rooms.ts`, `lib/mock-api.ts`.
- Config persistence in mock: cookie/localStorage; server pages read the cookie with a safe default.
- Room state persistence in mock: localStorage, with expiry and schema version.

### Mock API contract

```ts
getGameSettings(): Promise<GameSettings>
updateGameSettings(patch: Partial<GameSettings>): Promise<GameSettings>

listPublicRooms(): Promise<RoomSummary[]>
createRoom(input: CreateRoomInput): Promise<Room>
joinRoom(input: { roomId: string; code?: string }): Promise<Room>
getRoom(roomId: string): Promise<Room | null>
startRoom(roomId: string): Promise<Room>
leaveRoom(roomId: string): Promise<void>

getArenaConfig(): Promise<ArenaConfig>
startArena(): Promise<ArenaMatch>
```

## Supabase

### Tables

```sql
profiles(id uuid pk, handle text unique, role text default 'player',
         locale text, created_at timestamptz)

game_settings(id boolean pk default true,
              br_default_players int default 5,
              br_min_players int default 2,
              br_max_players int default 100,
              br_rounds int default 3,
              br_round_seconds int default 30,
              duel_default_seconds int default 60,
              duel_bot_fallback boolean default true,
              daily_attempts int default 3,
              daily_category text default 'mixed',
              room_min_players int default 2,
              room_max_players int default 8,
              room_rounds int default 3,
              room_default_visibility text default 'public',
              room_code_length int default 6,
              room_idle_minutes int default 30,
              flags jsonb default '{}',
              updated_by uuid,
              updated_at timestamptz)

admin_audit_log(id uuid pk, actor uuid, key text, before jsonb,
                after jsonb, created_at timestamptz)

rooms(id uuid pk, room_code text unique not null, visibility text not null,
      password_hash text, host_id uuid not null, status text not null,
      mode text not null default 'custom', max_players int not null,
      settings jsonb not null, created_at timestamptz,
      started_at timestamptz, ended_at timestamptz)

room_players(room_id uuid, user_id uuid, role text, ready boolean,
             joined_at timestamptz, primary key(room_id, user_id))

matches(id uuid pk, mode text, room_id uuid, started_at timestamptz,
        ended_at timestamptz, settings jsonb)

battle_entries(match_id uuid, user_id uuid, seed int, score int,
               eliminated_round int, primary key(match_id, user_id))

battle_rounds(match_id uuid, round_no int, text_id uuid,
              started_at timestamptz, ended_at timestamptz,
              primary key(match_id, round_no))

battle_round_scores(match_id uuid, round_no int, user_id uuid,
                    net_wpm numeric, accuracy numeric, finish_ms int,
                    primary key(match_id, round_no, user_id))

texts(id uuid pk, slug text unique, lang text, dir text, title text,
      category text, tags text[], difficulty int, content text,
      chars int, source_name text, source_url text, author text,
      license text, summary text, takeaways jsonb, glossary jsonb,
      code_lang text, code_notes text, status text,
      reviewed_by text, reviewed_at timestamptz)

text_pools(id uuid pk, mode text, lang text, category text,
           difficulty_min int, difficulty_max int, active boolean)

daily_texts(date date, lang text, text_id uuid,
            primary key(date, lang))
```

### RPC / Edge Functions

- `create_room(payload)` → generate 6-digit ID, hash private code, insert room + host.
- `join_room(room_id, code)` → compare hash, enforce capacity/status, insert player.
- `start_room(room_id)` → host-only, ready check, snapshot settings, create match/rounds.
- `leave_room`, `kick_player`, `transfer_host`, `close_room`.
- `get_game_settings` (safe fields), `update_game_settings` (owner only, audit).
- `get_race_text(mode, lang, category, duration)` → server-selected text.

### RLS

- `texts`: published rows readable by all.
- `rooms`: public joinable rooms readable by all; private rooms only host/members.
- `room_players`: own row + host visibility.
- `game_settings`: public read of gameplay defaults; owner-only write.
- `admin_audit_log`: owner-only read; writes only through server functions.
- Never expose `password_hash`.

### Realtime

- Room lobby: presence, ready, start, kick.
- Arena: round start, score updates, elimination, finish.
- Mock phase simulates these with timers; realtime replaces timers later.

## Security

- Server-authoritative capacity, passwords, scores, rewards.
- No password or private code in URLs or logs.
- Rate-limit join attempts.
- Room ID is not a secret; private code is.
- Owner role check on every settings write.
