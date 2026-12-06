-- Keystorm — server-owned Battle Royale ready check.
--
-- Start = "I am ready". The server owns the countdown, groups every ready
-- player into the oldest open lobby, enforces the minimum player count, and
-- launches automatically when the timer ends (or waits another round when the
-- lobby is still short). The client only renders the server state.
--
-- Lobby rows are readable by participants so Supabase Realtime can push joins
-- instantly; every write still goes through the RPCs.

alter table public.battle_matches
  add column if not exists min_players integer not null default 2,
  add column if not exists lobby_seconds integer not null default 15;

-- Read access for participants (needed by Realtime).
create or replace function public.is_arena_participant(p_match_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1
    from public.battle_entries
    where match_id = p_match_id and user_id = auth.uid()
  );
$$;

revoke all on function public.is_arena_participant(uuid) from public, anon, authenticated;
grant execute on function public.is_arena_participant(uuid) to authenticated;

drop policy if exists "Arena participants read matches" on public.battle_matches;
create policy "Arena participants read matches"
  on public.battle_matches for select
  to authenticated
  using (public.is_arena_participant(id));

drop policy if exists "Arena participants read entries" on public.battle_entries;
create policy "Arena participants read entries"
  on public.battle_entries for select
  to authenticated
  using (public.is_arena_participant(match_id));

grant select on public.battle_matches to authenticated;
grant select on public.battle_entries to authenticated;

create or replace function public.arena_payload(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.battle_matches%rowtype;
  v_me public.battle_entries%rowtype;
  v_text public.texts%rowtype;
  v_winner text;
  v_entries jsonb;
  v_scores jsonb;
begin
  select * into v_match from public.battle_matches where id = p_match_id;
  if not found then
    raise exception 'Arena not found';
  end if;

  select * into v_me
  from public.battle_entries
  where match_id = p_match_id and user_id = v_user;
  if not found then
    raise exception 'Not a participant';
  end if;

  if v_match.round >= 1 then
    select t.* into v_text
    from public.battle_rounds r
    join public.texts t on t.id = r.text_id
    where r.match_id = p_match_id and r.round = v_match.round;
  end if;

  if v_match.winner_entry is not null then
    select handle into v_winner from public.battle_entries where id = v_match.winner_entry;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id,
    'handle', e.handle,
    'country', e.country,
    'rating', e.rating,
    'isBot', e.is_bot,
    'isMe', e.user_id = v_user,
    'progress', e.progress,
    'progressWpm', e.progress_wpm,
    'totalScore', e.total_score,
    'eliminatedRound', e.eliminated_round,
    'botWpm', e.bot_wpm
  ) order by e.created_at asc), '[]'::jsonb)
    into v_entries
  from public.battle_entries e
  where e.match_id = p_match_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'entryId', s.entry_id,
    'netWpm', s.net_wpm,
    'accuracy', s.accuracy,
    'finishMs', s.finish_ms,
    'seconds', s.seconds
  ) order by s.net_wpm desc, s.accuracy desc, s.finish_ms asc), '[]'::jsonb)
    into v_scores
  from public.battle_round_scores s
  where s.match_id = p_match_id and s.round = v_match.round;

  return jsonb_build_object(
    'id', v_match.id,
    'status', v_match.status,
    'round', v_match.round,
    'rounds', v_match.rounds,
    'roundSeconds', v_match.round_seconds,
    'maxPlayers', v_match.max_players,
    'minPlayers', v_match.min_players,
    'lobbySeconds', v_match.lobby_seconds,
    'roundStartsAt', v_match.round_starts_at,
    'roundEndsAt', v_match.round_ends_at,
    'nextRoundAt', v_match.next_round_at,
    'lobbyEndsAt', v_match.lobby_ends_at,
    'serverNow', now(),
    'createdAt', v_match.created_at,
    'startedAt', v_match.started_at,
    'finishedAt', v_match.finished_at,
    'winnerEntry', v_match.winner_entry,
    'winnerHandle', v_winner,
    'plan', to_jsonb(v_match.eliminations),
    'meEntryId', v_me.id,
    'isHost', v_match.host_id = v_user,
    'meEliminatedRound', v_me.eliminated_round,
    'text', case when v_text.id is null then null else public.text_payload(v_text) end,
    'entries', v_entries,
    'scores', v_scores
  );
end;
$$;

revoke all on function public.arena_payload(uuid) from public, anon, authenticated;

-- The server owns the countdown: launch at the deadline when the lobby has the
-- minimum humans, otherwise give the lobby another countdown window.
create or replace function public.get_arena(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_status text;
  v_lobby timestamptz;
  v_min integer;
  v_seconds integer;
  v_humans integer;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select status, lobby_ends_at, min_players, lobby_seconds
    into v_status, v_lobby, v_min, v_seconds
  from public.battle_matches
  where id = p_match_id;

  if v_status = 'waiting' and v_lobby is not null and now() >= v_lobby then
    select count(*) into v_humans
    from public.battle_entries
    where match_id = p_match_id and user_id is not null;

    if v_humans >= coalesce(v_min, 2) then
      perform public.arena_launch(p_match_id);
    else
      update public.battle_matches
      set lobby_ends_at = now() + make_interval(secs => coalesce(v_seconds, 15))
      where id = p_match_id;
    end if;
  end if;

  perform public.finalize_arena(p_match_id);
  return public.arena_payload(p_match_id);
end;
$$;

revoke all on function public.get_arena(uuid) from public, anon, authenticated;
grant execute on function public.get_arena(uuid) to authenticated;

create or replace function public.get_active_arena()
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match_id uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select m.id into v_match_id
  from public.battle_matches m
  join public.battle_entries e on e.match_id = m.id and e.user_id = v_user
  where m.status in ('waiting', 'live', 'round_end')
  order by m.created_at desc
  limit 1;

  if v_match_id is null then
    return null;
  end if;

  perform public.finalize_arena(v_match_id);
  return public.arena_payload(v_match_id);
end;
$$;

revoke all on function public.get_active_arena() from public, anon, authenticated;
grant execute on function public.get_active_arena() to authenticated;

drop function if exists public.join_arena_lobby(integer, integer, integer, integer);

-- Start = ready. Settings and the countdown come from the server, not the client.
create or replace function public.join_arena_lobby()
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_settings jsonb;
  v_max integer := 5;
  v_min integer := 2;
  v_rounds integer := 3;
  v_seconds integer := 30;
  v_lobby integer := 15;
  v_match public.battle_matches%rowtype;
  v_active uuid;
  v_count integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select coalesce(data, '{}'::jsonb) into v_settings
  from public.game_settings
  where id = true;

  v_max := greatest(2, least(coalesce((v_settings ->> 'brDefaultPlayers')::int, 5), 100));
  v_min := greatest(1, least(coalesce((v_settings ->> 'brMinPlayers')::int, 2), v_max));
  v_rounds := greatest(1, least(coalesce((v_settings ->> 'brRounds')::int, 3), 10));
  v_seconds := greatest(10, least(coalesce((v_settings ->> 'brRoundSeconds')::int, 30), 300));

  select m.id into v_active
  from public.battle_matches m
  join public.battle_entries e on e.match_id = m.id and e.user_id = v_user
  where m.status in ('waiting', 'live', 'round_end')
  order by m.created_at desc
  limit 1;

  if v_active is not null then
    perform public.finalize_arena(v_active);
    return public.arena_payload(v_active);
  end if;

  select m.* into v_match
  from public.battle_matches m
  where m.status = 'waiting'
    and m.lobby_ends_at is not null
    and m.lobby_ends_at > now()
    and m.max_players = v_max
    and m.rounds = v_rounds
    and m.round_seconds = v_seconds
    and (select count(*) from public.battle_entries e where e.match_id = m.id) < m.max_players
  order by m.created_at asc
  limit 1
  for update skip locked;

  if found then
    insert into public.battle_entries(match_id, user_id, handle, country, rating)
    select
      v_match.id,
      p.id,
      p.handle,
      p.country,
      1000 + coalesce((select sum(rating_delta) from public.runs where user_id = p.id), 0)
    from public.profiles p
    where p.id = v_user
    on conflict do nothing;

    select count(*) into v_count from public.battle_entries where match_id = v_match.id;
    if v_count >= v_match.max_players then
      perform public.arena_launch(v_match.id);
    end if;

    perform public.finalize_arena(v_match.id);
    return public.arena_payload(v_match.id);
  end if;

  insert into public.battle_matches(
    host_id, max_players, rounds, round_seconds, min_players, lobby_seconds, lobby_ends_at
  )
  values (
    v_user, v_max, v_rounds, v_seconds, v_min, v_lobby, now() + make_interval(secs => v_lobby)
  )
  returning * into v_match;

  insert into public.battle_entries(match_id, user_id, handle, country, rating)
  select
    v_match.id,
    p.id,
    p.handle,
    p.country,
    1000 + coalesce((select sum(rating_delta) from public.runs where user_id = p.id), 0)
  from public.profiles p
  where p.id = v_user;

  return public.arena_payload(v_match.id);
end;
$$;

revoke all on function public.join_arena_lobby() from public, anon, authenticated;
grant execute on function public.join_arena_lobby() to authenticated;

-- Legacy host start stays available, but a timed lobby still respects the min.
create or replace function public.start_arena(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.battle_matches%rowtype;
  v_humans integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_match from public.battle_matches where id = p_match_id;
  if not found then
    raise exception 'Arena not found';
  end if;
  if v_match.host_id is distinct from v_user then
    raise exception 'Only the host can start';
  end if;

  if v_match.lobby_ends_at is not null then
    select count(*) into v_humans
    from public.battle_entries
    where match_id = p_match_id and user_id is not null;

    if v_humans < v_match.min_players then
      return public.arena_payload(p_match_id);
    end if;
  end if;

  perform public.arena_launch(p_match_id);
  return public.arena_payload(p_match_id);
end;
$$;

revoke all on function public.start_arena(uuid) from public, anon, authenticated;
grant execute on function public.start_arena(uuid) to authenticated;

-- Realtime for instant lobby joins. Supabase projects already publish the
-- supabase_realtime channel; local test databases skip this block.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.battle_matches;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.battle_entries;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

notify pgrst, 'reload schema';
