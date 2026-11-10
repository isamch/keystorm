# Keystorm — Roadmap & QA

**Status:** Working plan
**Date:** 2026-11-10
**Owner:** Isam

## Phase 0 — Documentation

- [x] Record BR 5 players / 3 rounds.
- [x] Record rooms 2–8, public/private, Room ID + code.
- [x] Record owner dashboard scope.
- [x] Record text categories and learning card.
- [x] Record Supabase data model.
- [ ] Review and adjust docs.

**Exit:** docs agree with the current product direction; old PRD claims marked superseded, not deleted.

## Phase 1 — Next.js mock front end

- [ ] Add mode/room/config types.
- [ ] Add `lib/mock-config.ts`, `lib/mock-rooms.ts`, mock API functions.
- [ ] `/play` mode hub.
- [ ] `/arena` 5-player / 3-round mock BR.
- [ ] `/rooms` public list + join by Room ID.
- [ ] `/room/[roomId]` lobby + private code + host controls.
- [ ] `/admin` owner dashboard with all settings.
- [ ] Update TopBar navigation.
- [ ] Mobile pass, typecheck, build.

**Exit:** all flows playable with mock data; admin changes affect new rooms; no dead links.

## Phase 2 — Supabase

- [ ] Add clients, env, migrations.
- [ ] Auth anonymous + account upgrade.
- [ ] Profiles/roles; owner seed.
- [ ] `game_settings` + audit log.
- [ ] Rooms + players + RPC + RLS.
- [ ] BR matches/rounds/scores.
- [ ] Text corpus tables + selection RPC.
- [ ] Realtime lobby/arena.
- [ ] Replace mock API bodies; UI unchanged.

**Exit:** two browsers can create/join public and private rooms, start, and see the same state.

## Phase 3 — Economy, store, ranked BR

- [ ] Wallet + ledger.
- [ ] Sparks/Diamonds rewards.
- [ ] Store cosmetics.
- [ ] Ranked BR accounts + RP + seasons.
- [ ] Anti-abuse and reconnect handling.

## Manual QA — mock phase

### Admin
- Default BR shows 5 players / 3 rounds.
- Change total players to 7; save; new arena uses 7.
- Existing room keeps its old player count.
- Invalid values show an error.
- Reset defaults works.
- Mobile admin page has no horizontal overflow.

### Rooms
- Create public room; it appears in `/rooms`.
- Create private room; it is absent from the public list.
- Join public by 6-digit Room ID.
- Join private with correct ID + code.
- Wrong code rejected.
- Room does not start with 1 player.
- Host starts with 2 players; 3 rounds complete.
- Copy Room ID; private code copy is host-only.
- Kick/leave/close behave correctly.

### Battle Royale
- 5 players, 3 rounds: 5→3, 3→2, 2→1.
- Same text for all in a round.
- Slowest eliminated; tie-break works.
- Winner shown once.
- Admin changing rounds to 2/4 produces a valid plan.

### Existing screens
- `/daily`, `/duel`, `/result`, `/leaderboard`, `/profile/isam` still work.
- No mobile horizontal overflow.
- `npm run typecheck` and `npm run build` pass.

## Known non-bugs

- Mock rooms disappear after local storage expiry.
- Mock opponents are simulated.
- Admin is open in dev; production requires owner auth.
- Private code is not recoverable after creation; host can regenerate later (not in mock v1).
