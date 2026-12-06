-- Keystorm — make the server-backed game settings authoritative for rooms.
--
-- Migration 0001 created the room RPCs with hardcoded limits (2..8 players,
-- 30-minute expiry). This migration reads those values from game_settings so
-- an owner change in /admin applies to every new room and every join attempt.

create or replace function public.room_setting_int(p_key text, p_default integer)
returns integer
language sql
stable
security definer set search_path = public
as $$
  select coalesce(
    (
      select case
        when jsonb_typeof(data -> p_key) = 'number' then (data ->> p_key)::integer
        else p_default
      end
      from public.game_settings
      where id = true
    ),
    p_default
  );
$$;

revoke all on function public.room_setting_int(text, integer) from public;
grant execute on function public.room_setting_int(text, integer) to authenticated;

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
  (
    r.status = 'waiting'
    and r.created_at < now() - make_interval(mins => public.room_setting_int('roomIdleMinutes', 30))
  ) as stale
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
  v_min_players integer;
  v_max_players integer;
  v_rounds integer;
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

  v_min_players := public.room_setting_int('roomMinPlayers', 2);
  v_max_players := public.room_setting_int('roomMaxPlayers', 8);
  v_rounds := public.room_setting_int('roomRounds', 3);

  if p_max_players is null
     or p_max_players < v_min_players
     or p_max_players > v_max_players then
    raise exception 'Invalid player limit';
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
      values (v_code, v_user, p_visibility, p_max_players, v_rounds, p_category, p_round_seconds)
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

  if v_room.created_at < now() - make_interval(mins => public.room_setting_int('roomIdleMinutes', 30)) then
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

  if v_room.created_at < now() - make_interval(mins => public.room_setting_int('roomIdleMinutes', 30)) then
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

notify pgrst, 'reload schema';
