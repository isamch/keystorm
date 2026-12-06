-- Server-authoritative online rooms.
--
-- Apply after 20261204000000_harden_run_integrity.sql. Rooms are created,
-- joined, started, timed, and scored through security-definer RPCs, so clients
-- never decide who won or when a round begins. Text and round clocks live on
-- the server; the browser only renders state and submits its own keystroke
-- summary for validation.
--
-- What this migration adds:
--   1. rooms / room_players / room_secrets / room_rounds / room_results /
--      room_texts tables with RLS.
--   2. room_summaries view for the public lobby list.
--   3. RPCs: create_room, join_room, leave_room, set_ready, kick_player,
--      ring_room, start_room, submit_room_result, advance_room.
--   4. Realtime publication for rooms, players, rounds, and results.
--   5. A starter set of server-owned race texts.

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9]{6}$'),
  host_id uuid not null references public.profiles(id) on delete cascade,
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  max_players integer not null default 8 check (max_players between 2 and 8),
  rounds integer not null default 3 check (rounds between 1 and 10),
  category text not null default 'mixed' check (category in ('mixed', 'code', 'prose', 'science', 'history', 'quotes')),
  status text not null default 'waiting' check (status in ('waiting', 'live', 'finished')),
  current_round integer not null default 0 check (current_round >= 0),
  round_seconds integer not null default 30 check (round_seconds between 10 and 120),
  ring_at timestamptz,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table if not exists public.room_secrets (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  private_code text not null check (private_code ~ '^[A-Z0-9]{4,6}$')
);

create table if not exists public.room_players (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  handle text not null,
  flag text not null default 'MA',
  ready boolean not null default false,
  is_host boolean not null default false,
  total_score integer not null default 0 check (total_score >= 0),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.room_rounds (
  room_id uuid not null references public.rooms(id) on delete cascade,
  round_no integer not null check (round_no between 1 and 10),
  body text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'live' check (status in ('live', 'done')),
  primary key (room_id, round_no),
  check (ends_at > starts_at)
);

create table if not exists public.room_results (
  room_id uuid not null references public.rooms(id) on delete cascade,
  round_no integer not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  wpm integer not null check (wpm >= 0 and wpm <= 400),
  accuracy numeric(5, 2) not null check (accuracy >= 0 and accuracy <= 100),
  mistakes integer not null default 0 check (mistakes >= 0),
  seconds numeric(6, 1) not null check (seconds >= 0),
  score integer not null check (score >= 0),
  created_at timestamptz not null default now(),
  primary key (room_id, round_no, user_id)
);

create table if not exists public.room_texts (
  id bigint generated always as identity primary key,
  category text not null check (category in ('mixed', 'code', 'prose', 'science', 'history', 'quotes')),
  body text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists rooms_lobby_idx on public.rooms (visibility, status, created_at desc);
create index if not exists room_players_room_idx on public.room_players (room_id, joined_at);
create index if not exists room_rounds_room_idx on public.room_rounds (room_id, round_no);
create index if not exists room_results_room_idx on public.room_results (room_id, round_no);
create index if not exists room_texts_category_idx on public.room_texts (category);

-- RLS helpers run as the table owner, so a policy on rooms can call them
-- without recursively re-entering rooms RLS.

create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.room_players
    where room_id = p_room_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_room_public(p_room_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.rooms
    where id = p_room_id and visibility = 'public'
  );
$$;

create or replace function public.is_room_host(p_room_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.rooms
    where id = p_room_id and host_id = auth.uid()
  );
$$;

revoke all on function public.is_room_member(uuid) from public;
revoke all on function public.is_room_public(uuid) from public;
revoke all on function public.is_room_host(uuid) from public;
grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.is_room_public(uuid) to authenticated;
grant execute on function public.is_room_host(uuid) to authenticated;

alter table public.rooms enable row level security;
alter table public.room_secrets enable row level security;
alter table public.room_players enable row level security;
alter table public.room_rounds enable row level security;
alter table public.room_results enable row level security;
alter table public.room_texts enable row level security;

drop policy if exists "Rooms are viewable by members and public players" on public.rooms;
create policy "Rooms are viewable by members and public players"
  on public.rooms for select to authenticated
  using (visibility = 'public' or public.is_room_member(id) or public.is_room_host(id));

drop policy if exists "Room players are viewable by the room" on public.room_players;
create policy "Room players are viewable by the room"
  on public.room_players for select to authenticated
  using (public.is_room_public(room_id) or public.is_room_member(room_id));

drop policy if exists "Room rounds are viewable by the room" on public.room_rounds;
create policy "Room rounds are viewable by the room"
  on public.room_rounds for select to authenticated
  using (public.is_room_public(room_id) or public.is_room_member(room_id));

drop policy if exists "Room results are viewable by the room" on public.room_results;
create policy "Room results are viewable by the room"
  on public.room_results for select to authenticated
  using (public.is_room_public(room_id) or public.is_room_member(room_id));

drop policy if exists "Private codes are visible to the host" on public.room_secrets;
create policy "Private codes are visible to the host"
  on public.room_secrets for select to authenticated
  using (public.is_room_host(room_id));

revoke all on public.rooms from anon, authenticated;
revoke all on public.room_secrets from anon, authenticated;
revoke all on public.room_players from anon, authenticated;
revoke all on public.room_rounds from anon, authenticated;
revoke all on public.room_results from anon, authenticated;
revoke all on public.room_texts from anon, authenticated;

grant select on public.rooms to authenticated;
grant select on public.room_secrets to authenticated;
grant select on public.room_players to authenticated;
grant select on public.room_rounds to authenticated;
grant select on public.room_results to authenticated;

create or replace view public.room_summaries
with (security_invoker = true)
as
select
  r.id,
  r.code,
  r.host_id,
  r.visibility,
  r.max_players,
  r.rounds,
  r.category,
  r.status,
  r.current_round,
  r.round_seconds,
  r.ring_at,
  r.created_at,
  r.started_at,
  r.finished_at,
  (select count(*)::int from public.room_players p where p.room_id = r.id) as player_count,
  (select p.handle from public.room_players p where p.room_id = r.id and p.is_host limit 1) as host_handle,
  (r.status = 'waiting' and r.created_at < now() - interval '30 minutes') as stale
from public.rooms r;

grant select on public.room_summaries to authenticated;

create or replace function public.create_room(
  p_visibility text default 'public',
  p_category text default 'mixed',
  p_max_players integer default 8,
  p_rounds integer default 3,
  p_round_seconds integer default 30
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_handle text;
  v_flag text;
  v_code text;
  v_room_id uuid;
  v_private_code text := null;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_i integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if p_visibility is null or p_visibility not in ('public', 'private') then
    raise exception 'Invalid visibility';
  end if;

  if p_category is null or p_category not in ('mixed', 'code', 'prose', 'science', 'history', 'quotes') then
    raise exception 'Invalid category';
  end if;

  if p_max_players is null or p_max_players < 2 or p_max_players > 8 then
    raise exception 'Invalid player limit';
  end if;

  if p_rounds is null or p_rounds < 1 or p_rounds > 10 then
    raise exception 'Invalid round count';
  end if;

  if p_round_seconds is null or p_round_seconds < 10 or p_round_seconds > 120 then
    raise exception 'Invalid round length';
  end if;

  select handle, coalesce(country, 'MA')
    into v_handle, v_flag
  from public.profiles
  where id = v_user;

  if not found then
    raise exception 'Profile not found';
  end if;

  for v_i in 1..20 loop
    v_code := lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
    begin
      insert into public.rooms (code, host_id, visibility, max_players, rounds, category, round_seconds)
      values (v_code, v_user, p_visibility, p_max_players, p_rounds, p_category, p_round_seconds)
      returning id into v_room_id;
      exit;
    exception
      when unique_violation then
        v_room_id := null;
    end;
  end loop;

  if v_room_id is null then
    raise exception 'Could not create a room right now';
  end if;

  insert into public.room_players (room_id, user_id, handle, flag, ready, is_host)
  values (v_room_id, v_user, v_handle, v_flag, false, true);

  if p_visibility = 'private' then
    v_private_code := '';
    for v_i in 1..4 loop
      v_private_code := v_private_code
        || substr(v_alphabet, floor(random() * length(v_alphabet))::int + 1, 1);
    end loop;
    insert into public.room_secrets (room_id, private_code)
    values (v_room_id, v_private_code);
  end if;

  return jsonb_build_object(
    'ok', true,
    'roomId', v_room_id,
    'code', v_code,
    'privateCode', v_private_code
  );
end;
$$;

revoke all on function public.create_room(text, text, integer, integer, integer) from public;
grant execute on function public.create_room(text, text, integer, integer, integer) to authenticated;

create or replace function public.join_room(
  p_code text,
  p_secret text default null
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_handle text;
  v_flag text;
  v_count integer;
  v_secret text;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if p_code is null or p_code !~ '^[0-9]{6}$' then
    raise exception 'Enter a valid 6-digit Room ID';
  end if;

  select * into v_room from public.rooms where code = p_code for update;

  if not found then
    raise exception 'Room not found. Check the 6-digit Room ID.';
  end if;

  if exists (
    select 1 from public.room_players
    where room_id = v_room.id and user_id = v_user
  ) then
    return jsonb_build_object('ok', true, 'roomId', v_room.id, 'code', v_room.code, 'joined', false);
  end if;

  if v_room.status <> 'waiting' then
    raise exception 'This room has already started';
  end if;

  if v_room.created_at < now() - interval '30 minutes' then
    raise exception 'This room has expired';
  end if;

  select count(*) into v_count from public.room_players where room_id = v_room.id;

  if v_count >= v_room.max_players then
    raise exception 'This room is full';
  end if;

  if v_room.visibility = 'private' then
    select private_code into v_secret from public.room_secrets where room_id = v_room.id;
    if v_secret is null or v_secret <> upper(trim(coalesce(p_secret, ''))) then
      raise exception 'Wrong private code';
    end if;
  end if;

  select handle, coalesce(country, 'MA')
    into v_handle, v_flag
  from public.profiles
  where id = v_user;

  if not found then
    raise exception 'Profile not found';
  end if;

  insert into public.room_players (room_id, user_id, handle, flag, ready, is_host)
  values (v_room.id, v_user, v_handle, v_flag, false, false);

  return jsonb_build_object('ok', true, 'roomId', v_room.id, 'code', v_room.code, 'joined', true);
end;
$$;

revoke all on function public.join_room(text, text) from public;
grant execute on function public.join_room(text, text) to authenticated;

create or replace function public.leave_room(p_room_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_was_host boolean;
  v_next uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;

  if not found then
    return jsonb_build_object('ok', true, 'deleted', true);
  end if;

  select is_host into v_was_host
  from public.room_players
  where room_id = p_room_id and user_id = v_user;

  if v_was_host is null then
    return jsonb_build_object('ok', true);
  end if;

  delete from public.room_players where room_id = p_room_id and user_id = v_user;

  select user_id into v_next
  from public.room_players
  where room_id = p_room_id
  order by joined_at asc
  limit 1;

  if v_next is null then
    delete from public.rooms where id = p_room_id;
    return jsonb_build_object('ok', true, 'deleted', true);
  end if;

  if v_was_host then
    update public.room_players
    set is_host = true
    where room_id = p_room_id and user_id = v_next;

    update public.rooms set host_id = v_next where id = p_room_id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.leave_room(uuid) from public;
grant execute on function public.leave_room(uuid) to authenticated;

create or replace function public.set_ready(p_room_id uuid, p_ready boolean)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select status into v_status from public.rooms where id = p_room_id for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_status <> 'waiting' then
    raise exception 'The room has already started';
  end if;

  update public.room_players
  set ready = coalesce(p_ready, false)
  where room_id = p_room_id and user_id = v_user;

  if not found then
    raise exception 'You are not in this room';
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.set_ready(uuid, boolean) from public;
grant execute on function public.set_ready(uuid, boolean) to authenticated;

create or replace function public.kick_player(p_room_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_host uuid;
  v_status text;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select host_id, status into v_host, v_status from public.rooms where id = p_room_id for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_host <> v_user then
    raise exception 'Only the host can remove players';
  end if;

  if p_user_id = v_user then
    raise exception 'You cannot remove yourself';
  end if;

  if v_status <> 'waiting' then
    raise exception 'Players can only be removed before the room starts';
  end if;

  delete from public.room_players where room_id = p_room_id and user_id = p_user_id;

  if not found then
    raise exception 'Player not found';
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.kick_player(uuid, uuid) from public;
grant execute on function public.kick_player(uuid, uuid) to authenticated;

create or replace function public.ring_room(p_room_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_host uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select host_id into v_host from public.rooms where id = p_room_id for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_host <> v_user then
    raise exception 'Only the host can ring the room';
  end if;

  update public.rooms set ring_at = now() where id = p_room_id;

  return jsonb_build_object('ok', true, 'ringAt', now());
end;
$$;

revoke all on function public.ring_room(uuid) from public;
grant execute on function public.ring_room(uuid) to authenticated;

create or replace function public.start_room(p_room_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_count integer;
  v_not_ready integer;
  v_body text;
  v_starts timestamptz;
  v_ends timestamptz;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.host_id <> v_user then
    raise exception 'Only the host can start the room';
  end if;

  if v_room.status <> 'waiting' then
    raise exception 'The room has already started';
  end if;

  if v_room.created_at < now() - interval '30 minutes' then
    raise exception 'This room has expired';
  end if;

  select
    count(*),
    count(*) filter (where ready = false)
  into v_count, v_not_ready
  from public.room_players
  where room_id = p_room_id;

  if v_count < 2 then
    raise exception 'Add at least 2 players';
  end if;

  if v_not_ready > 0 then
    raise exception 'Everyone must be ready';
  end if;

  select body into v_body
  from public.room_texts
  where category = v_room.category
  order by random()
  limit 1;

  if v_body is null then
    select body into v_body from public.room_texts order by random() limit 1;
  end if;

  if v_body is null then
    raise exception 'No room texts are available';
  end if;

  update public.room_players
  set total_score = 0, ready = true
  where room_id = p_room_id;

  v_starts := now() + interval '3 seconds';
  v_ends := v_starts + make_interval(secs => v_room.round_seconds);

  update public.rooms
  set status = 'live',
      current_round = 1,
      started_at = now(),
      finished_at = null,
      ring_at = null
  where id = p_room_id;

  insert into public.room_rounds (room_id, round_no, body, starts_at, ends_at, status)
  values (p_room_id, 1, v_body, v_starts, v_ends, 'live');

  return jsonb_build_object(
    'ok', true,
    'round', jsonb_build_object(
      'roundNo', 1,
      'body', v_body,
      'startsAt', v_starts,
      'endsAt', v_ends
    )
  );
end;
$$;

revoke all on function public.start_room(uuid) from public;
grant execute on function public.start_room(uuid) to authenticated;

create or replace function public.submit_room_result(
  p_room_id uuid,
  p_round_no integer,
  p_wpm integer,
  p_accuracy numeric,
  p_mistakes integer,
  p_seconds numeric
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_round public.room_rounds%rowtype;
  v_inserted boolean := false;
  v_score integer;
  v_min_seconds numeric;
  v_expected_chars numeric;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.room_players
    where room_id = p_room_id and user_id = v_user
  ) then
    raise exception 'You are not in this room';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.status <> 'live' then
    raise exception 'The room is not live';
  end if;

  if v_room.current_round <> p_round_no then
    raise exception 'That round is already over';
  end if;

  select * into v_round
  from public.room_rounds
  where room_id = p_room_id and round_no = p_round_no;

  if not found then
    raise exception 'Round not found';
  end if;

  if now() < v_round.starts_at then
    raise exception 'The round has not started yet';
  end if;

  if now() > v_round.ends_at + interval '5 seconds' then
    raise exception 'The round is over';
  end if;

  if p_wpm is null or p_wpm < 0 or p_wpm > 400 then
    raise exception 'Invalid speed';
  end if;

  if p_accuracy is null or p_accuracy < 0 or p_accuracy > 100 then
    raise exception 'Invalid accuracy';
  end if;

  if p_mistakes is null or p_mistakes < 0 or p_mistakes > 10000 then
    raise exception 'Invalid mistakes';
  end if;

  if p_seconds is null or p_seconds < 0.5 or p_seconds > v_room.round_seconds + 5 then
    raise exception 'Invalid time';
  end if;

  -- No human can clear the text faster than 400 WPM.
  v_min_seconds := char_length(v_round.body) * 60.0 / 2000.0;
  if p_seconds + 0.25 < v_min_seconds then
    raise exception 'That result is faster than possible';
  end if;

  v_expected_chars := p_wpm * 5.0 * (p_seconds / 60.0);
  if v_expected_chars > char_length(v_round.body) + 12 then
    raise exception 'Result does not match the round text';
  end if;

  v_score := greatest(0, round(p_wpm * 5));

  insert into public.room_results (room_id, round_no, user_id, wpm, accuracy, mistakes, seconds, score)
  values (p_room_id, p_round_no, v_user, p_wpm, p_accuracy, p_mistakes, p_seconds, v_score)
  on conflict (room_id, round_no, user_id) do nothing;

  v_inserted := found;

  if v_inserted then
    update public.room_players
    set total_score = total_score + v_score
    where room_id = p_room_id and user_id = v_user;
  end if;

  return jsonb_build_object('ok', true, 'inserted', v_inserted, 'score', v_score);
end;
$$;

revoke all on function public.submit_room_result(uuid, integer, integer, numeric, integer, numeric) from public;
grant execute on function public.submit_room_result(uuid, integer, integer, numeric, integer, numeric) to authenticated;

create or replace function public.advance_room(p_room_id uuid, p_round_no integer)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_round public.room_rounds%rowtype;
  v_active integer;
  v_results integer;
  v_body text;
  v_starts timestamptz;
  v_ends timestamptz;
  v_standings jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.room_players
    where room_id = p_room_id and user_id = v_user
  ) then
    raise exception 'You are not in this room';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.status = 'finished' then
    return jsonb_build_object('advanced', false, 'finished', true);
  end if;

  if v_room.status <> 'live' then
    return jsonb_build_object('advanced', false);
  end if;

  if v_room.current_round <> p_round_no then
    return jsonb_build_object('advanced', false);
  end if;

  select * into v_round
  from public.room_rounds
  where room_id = p_room_id and round_no = p_round_no;

  if not found then
    return jsonb_build_object('advanced', false);
  end if;

  select count(*) into v_active from public.room_players where room_id = p_room_id;

  select count(*) into v_results
  from public.room_results
  where room_id = p_room_id and round_no = p_round_no;

  -- Give late finishers the same 5-second submission window that
  -- submit_room_result allows before forcing the round forward.
  if v_results < v_active and now() < v_round.ends_at + interval '5 seconds' then
    return jsonb_build_object('advanced', false);
  end if;

  update public.room_rounds
  set status = 'done'
  where room_id = p_room_id and round_no = p_round_no;

  if p_round_no >= v_room.rounds then
    update public.rooms
    set status = 'finished', finished_at = now()
    where id = p_room_id;

    select coalesce(
      jsonb_agg(row_to_json(s) order by s.total_score desc, s.joined_at asc),
      '[]'::jsonb
    )
    into v_standings
    from (
      select user_id, handle, flag, total_score, joined_at
      from public.room_players
      where room_id = p_room_id
    ) s;

    return jsonb_build_object('advanced', true, 'finished', true, 'standings', v_standings);
  end if;

  select body into v_body
  from public.room_texts
  where category = v_room.category
    and body not in (select body from public.room_rounds where room_id = p_room_id)
  order by random()
  limit 1;

  if v_body is null then
    select body into v_body
    from public.room_texts
    where category = v_room.category
    order by random()
    limit 1;
  end if;

  if v_body is null then
    select body into v_body from public.room_texts order by random() limit 1;
  end if;

  if v_body is null then
    raise exception 'No room texts are available';
  end if;

  v_starts := now() + interval '3 seconds';
  v_ends := v_starts + make_interval(secs => v_room.round_seconds);

  update public.rooms set current_round = p_round_no + 1 where id = p_room_id;

  insert into public.room_rounds (room_id, round_no, body, starts_at, ends_at, status)
  values (p_room_id, p_round_no + 1, v_body, v_starts, v_ends, 'live');

  return jsonb_build_object(
    'advanced', true,
    'finished', false,
    'round', jsonb_build_object(
      'roundNo', p_round_no + 1,
      'body', v_body,
      'startsAt', v_starts,
      'endsAt', v_ends
    )
  );
end;
$$;

revoke all on function public.advance_room(uuid, integer) from public;
grant execute on function public.advance_room(uuid, integer) to authenticated;

do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;

  foreach t in array array['rooms', 'room_players', 'room_rounds', 'room_results'] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

insert into public.room_texts (category, body) values
  ('mixed', $seed$The best races are won before the first key is pressed. Sit tall, breathe once, and let your eyes land two words ahead of your fingers. Speed is a side effect of calm repetition; accuracy is the habit that keeps it honest.$seed$),
  ('mixed', $seed$Some days the words arrive like a quiet tide, one after another, asking only that you keep your hands steady. Do not chase the clock. Let each clean keystroke pull the next one forward.$seed$),
  ('code', $seed$const pace = (correct, seconds) => Math.round(correct / (seconds / 60) / 5); // speed is a result, not a command. Keep the function small, test the edges, and let the type checker catch what your eyes miss at two in the morning.$seed$),
  ('code', $seed$export async function loadRoom(id) { const { data, error } = await client.from('rooms').select('*').eq('id', id).maybeSingle(); if (error) throw error; return data; }$seed$),
  ('prose', $seed$She opened the window and the morning came in without asking. The room smelled of rain and old paper, and somewhere below a bicycle bell rang twice, as if the day had a small, bright sense of humour.$seed$),
  ('prose', $seed$There is a particular silence that follows a finished sentence, the way a room holds its breath after a door closes. He listened to it, and then he began again, because the page was still there and the light was still good.$seed$),
  ('science', $seed$Light travels through a vacuum at nearly three hundred thousand kilometres per second. When it passes through glass or water it slows, bends, and separates into colours, which is why a prism can turn a plain beam into a small rainbow on the wall.$seed$),
  ('science', $seed$The human hand can produce more than five keystrokes per second, but the brain plans each movement before it happens. Practice does not make the fingers faster so much as it removes the small hesitation between deciding and doing.$seed$),
  ('history', $seed$The first mechanical typewriters were slow, loud, and stubborn, yet they changed the shape of ordinary work. Offices filled with the clatter of keys, and the rhythm of the room became a kind of shared clock for everyone inside it.$seed$),
  ('history', $seed$Long before keyboards, scribes copied books by hand in rooms lit by candles. A single mistake could take an hour to repair, so they worked slowly and carefully, valuing the clean line over the hurried page.$seed$),
  ('quotes', $seed$The journey of a thousand miles begins with a single step. A race of a thousand words begins with a single key, and the next one matters more than the last.$seed$),
  ('quotes', $seed$We are what we repeatedly do. Excellence, then, is not an act but a habit, built one small, deliberate repetition at a time until it feels like second nature.$seed$)
on conflict (body) do nothing;

-- Ask PostgREST to pick up the new tables, view, and RPCs immediately.
notify pgrst, 'reload schema';
