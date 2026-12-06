-- Keystorm — timed Battle Royale lobbies and the players-ready moment.
--
-- Flow: the player presses Start, joins a short server-run lobby, the timer
-- expires, the server fills empty seats with bots, and everyone gets a
-- 10-second "players ready" countdown before round one.

alter table public.battle_matches
  add column if not exists lobby_ends_at timestamptz;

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

create or replace function public.arena_launch(p_match_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_match public.battle_matches%rowtype;
  v_count integer;
  v_total integer;
  v_base integer;
  v_extra integer;
  v_i integer;
  v_plan integer[] := array[]::integer[];
  v_text jsonb;
  v_handle text;
  v_flag text;
  v_wpm integer;
  v_bot integer := 0;
  v_names text[] := array['amine.k', 'sara.typs', 'yassir', 'nour', 'mxl', 'lina', 'reda', 'chloe', 'hana', 'omar'];
  v_flags text[] := array['MA', 'EG', 'JO', 'FR', 'MA', 'TN', 'DZ', 'US', 'MA', 'EG'];
  v_wpms integer[] := array[54, 62, 70, 78, 86, 94];
begin
  select * into v_match from public.battle_matches where id = p_match_id for update;
  if not found or v_match.status <> 'waiting' then
    return;
  end if;

  select count(*) into v_count from public.battle_entries where match_id = p_match_id;

  while v_count < v_match.max_players loop
    v_bot := v_bot + 1;
    v_handle := v_names[((v_bot - 1) % array_length(v_names, 1)) + 1]
      || case when v_bot > array_length(v_names, 1) then '.' || v_bot else '' end;
    while exists (select 1 from public.battle_entries where match_id = p_match_id and handle = v_handle) loop
      v_handle := v_handle || '_' || v_bot;
    end loop;
    v_flag := v_flags[((v_bot - 1) % array_length(v_flags, 1)) + 1];
    v_wpm := v_wpms[((v_bot - 1) % array_length(v_wpms, 1)) + 1];
    insert into public.battle_entries(match_id, user_id, handle, country, rating, is_bot, bot_wpm, seed)
    values (p_match_id, null, v_handle, v_flag, 1000 + v_wpm * 8, true, v_wpm, v_bot);
    v_count := v_count + 1;
  end loop;

  v_total := greatest(0, v_match.max_players - 1);
  v_base := v_total / v_match.rounds;
  v_extra := v_total % v_match.rounds;
  for v_i in 1..v_match.rounds loop
    v_plan := v_plan || (v_base + case when v_i <= v_extra then 1 else 0 end);
  end loop;

  v_text := public.get_race_text('battle-royale', 'en', null, 1, 2, null);

  update public.battle_matches
  set status = 'live',
      round = 1,
      eliminations = v_plan,
      started_at = now(),
      round_starts_at = now() + interval '10 seconds',
      round_ends_at = now() + interval '10 seconds' + make_interval(secs => v_match.round_seconds),
      next_round_at = null,
      lobby_ends_at = null
  where id = p_match_id;

  insert into public.battle_rounds(match_id, round, text_id, started_at, ends_at)
  values (
    p_match_id,
    1,
    (v_text ->> 'id')::uuid,
    now() + interval '10 seconds',
    now() + interval '10 seconds' + make_interval(secs => v_match.round_seconds)
  )
  on conflict do nothing;
end;
$$;

revoke all on function public.arena_launch(uuid) from public, anon, authenticated;

-- Launch a timed lobby as soon as the server-side timer expires.
create or replace function public.get_arena(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_status text;
  v_lobby timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select status, lobby_ends_at into v_status, v_lobby
  from public.battle_matches
  where id = p_match_id;

  if v_status = 'waiting' and v_lobby is not null and now() >= v_lobby then
    perform public.arena_launch(p_match_id);
  end if;

  perform public.finalize_arena(p_match_id);
  return public.arena_payload(p_match_id);
end;
$$;

revoke all on function public.get_arena(uuid) from public, anon, authenticated;
grant execute on function public.get_arena(uuid) to authenticated;

-- Resume an in-progress match, or return null so the client can show Start.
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

-- Press Start: join the open lobby or create one with a server-side timer.
create or replace function public.join_arena_lobby(
  p_max_players integer default 5,
  p_rounds integer default 3,
  p_seconds integer default 30,
  p_lobby_seconds integer default 15
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.battle_matches%rowtype;
  v_active uuid;
  v_max integer := greatest(2, least(coalesce(p_max_players, 5), 100));
  v_rounds integer := greatest(1, least(coalesce(p_rounds, 3), 10));
  v_seconds integer := greatest(10, least(coalesce(p_seconds, 30), 300));
  v_lobby integer := greatest(5, least(coalesce(p_lobby_seconds, 15), 60));
  v_count integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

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

  insert into public.battle_matches(host_id, max_players, rounds, round_seconds, lobby_ends_at)
  values (v_user, v_max, v_rounds, v_seconds, now() + make_interval(secs => v_lobby))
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

revoke all on function public.join_arena_lobby(integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.join_arena_lobby(integer, integer, integer, integer) to authenticated;

notify pgrst, 'reload schema';
