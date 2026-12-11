-- Keystorm — keep empty rooms out of the lobby and prevent stale room conflicts.
--
-- A room with no seats is not a usable lobby. Remove any orphan waiting rooms
-- left by older clients, hide empty rooms from the summaries view, and stop a
-- player from creating a second active room while they already have one.

delete from public.rooms r
where not exists (
  select 1 from public.room_players p where p.room_id = r.id
);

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
from public.rooms r
where exists (
  select 1 from public.room_players p where p.room_id = r.id
);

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

  -- Drop an empty waiting room left behind by an interrupted leave.
  delete from public.rooms r
  where r.status = 'waiting'
    and not exists (
      select 1 from public.room_players p where p.room_id = r.id
    );

  if exists (
    select 1
    from public.room_players p
    join public.rooms r on r.id = p.room_id
    where p.user_id = v_user
      and not p.is_bot
      and r.status in ('waiting', 'live')
  ) then
    raise exception 'You are already in an active room. Leave it before creating another.';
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

notify pgrst, 'reload schema';
