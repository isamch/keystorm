-- Keystorm — explicit room lifecycle.
--
-- A waiting room is owned by its host. If the host leaves the lobby, the room
-- is closed for everyone. If anyone leaves a live game, their seat becomes a
-- 15 WPM bot so the remaining humans can continue. Empty and bot-only rooms are
-- removed from the lobby and from summaries.

create table if not exists public.room_closures (
  room_id uuid primary key,
  code text not null,
  host_handle text,
  reason text not null default 'host_closed',
  created_at timestamptz not null default now()
);

create index if not exists room_closures_code_idx on public.room_closures (code);
create index if not exists room_closures_created_idx on public.room_closures (created_at desc);

alter table public.room_closures enable row level security;

drop policy if exists "Room closures are viewable by signed-in players" on public.room_closures;
create policy "Room closures are viewable by signed-in players"
  on public.room_closures for select to authenticated
  using (true);

revoke all on public.room_closures from anon, authenticated;
grant select on public.room_closures to authenticated;

delete from public.room_closures where created_at < now() - interval '1 hour';

-- Empty and bot-only rooms cannot host a real player.
delete from public.rooms r
where not exists (
  select 1 from public.room_players p
  where p.room_id = r.id and not p.is_bot
);

-- Remove old solo host rooms left behind by abandoned lobbies.
delete from public.rooms r
where r.status = 'waiting'
  and r.created_at < now() - interval '10 minutes'
  and not exists (
    select 1 from public.room_players p
    where p.room_id = r.id and not p.is_bot and p.user_id <> r.host_id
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
  coalesce(
    (select p.handle from public.room_players p where p.room_id = r.id and p.is_host limit 1),
    (select p.handle from public.room_players p
     where p.room_id = r.id and not p.is_bot order by p.joined_at asc limit 1)
  ) as host_handle,
  (r.status = 'waiting' and r.created_at < now() - interval '30 minutes') as stale
from public.rooms r
where exists (
  select 1 from public.room_players p
  where p.room_id = r.id and not p.is_bot
);

grant select on public.room_summaries to authenticated;

create or replace function public.leave_room(p_room_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_player public.room_players%rowtype;
  v_next uuid;
  v_humans integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;

  if not found then
    return jsonb_build_object('ok', true, 'deleted', true);
  end if;

  select * into v_player
  from public.room_players
  where room_id = p_room_id and user_id = v_user
  for update;

  if not found then
    return jsonb_build_object('ok', true);
  end if;

  if v_player.is_bot then
    return jsonb_build_object('ok', true, 'bot', true);
  end if;

  -- The host owns the waiting lobby. Closing it removes everyone.
  if v_room.status = 'waiting' then
    if v_player.is_host then
      insert into public.room_closures (room_id, code, host_handle, reason)
      values (p_room_id, v_room.code, v_player.handle, 'host_closed')
      on conflict (room_id) do update
      set code = excluded.code,
          host_handle = excluded.host_handle,
          reason = excluded.reason,
          created_at = now();

      delete from public.rooms where id = p_room_id;
      return jsonb_build_object('ok', true, 'closed', true);
    end if;

    delete from public.room_players where room_id = p_room_id and user_id = v_user;
    return jsonb_build_object('ok', true);
  end if;

  -- A live player is replaced by a bot, so the other humans keep racing.
  if v_room.status = 'live' then
    update public.room_players
    set is_bot = true,
        bot_wpm = 15,
        ready = true,
        is_host = false
    where room_id = p_room_id and user_id = v_user;

    select count(*) into v_humans
    from public.room_players
    where room_id = p_room_id and not is_bot;

    if v_humans = 0 then
      insert into public.room_closures (room_id, code, host_handle, reason)
      values (p_room_id, v_room.code, v_player.handle, 'all_humans_left')
      on conflict (room_id) do update
      set host_handle = excluded.host_handle,
          reason = excluded.reason,
          created_at = now();

      delete from public.rooms where id = p_room_id;
      return jsonb_build_object('ok', true, 'closed', true);
    end if;

    if v_player.is_host then
      select user_id into v_next
      from public.room_players
      where room_id = p_room_id and not is_bot
      order by joined_at asc
      limit 1;

      if v_next is not null then
        update public.room_players
        set is_host = true
        where room_id = p_room_id and user_id = v_next;

        update public.rooms set host_id = v_next where id = p_room_id;
      end if;
    end if;

    perform public.room_seed_bot_result(p_room_id, v_room.current_round, v_user);

    return jsonb_build_object('ok', true, 'bot', true, 'converted', true);
  end if;

  -- Finished rooms stay only while someone is reading the result screen.
  delete from public.room_players where room_id = p_room_id and user_id = v_user;

  select count(*) into v_humans
  from public.room_players
  where room_id = p_room_id and not is_bot;

  if v_humans = 0 then
    delete from public.rooms where id = p_room_id;
    return jsonb_build_object('ok', true, 'deleted', true);
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.leave_room(uuid) from public;
grant execute on function public.leave_room(uuid) to authenticated;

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

  delete from public.rooms r
  where r.status = 'waiting'
    and r.host_id = v_user
    and not exists (
      select 1 from public.room_players p
      where p.room_id = r.id and not p.is_bot and p.user_id <> v_user
    );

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

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_closures'
  ) then
    alter publication supabase_realtime add table public.room_closures;
  end if;
end;
$$;

notify pgrst, 'reload schema';
