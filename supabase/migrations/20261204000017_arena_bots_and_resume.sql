-- Keystorm — slow arena bots and a clean post-elimination exit.
--
-- Timed lobbies fill empty seats with slow 20/25 WPM bots again. The legacy
-- find_arena path keeps its original bot speeds for existing tooling.
--
-- Eliminated players are no longer treated as "active" for matchmaking. Before
-- this, pressing Play again / Back to arena re-entered the old match and the
-- screen bounced between lobby, result and the next round. Now an eliminated
-- player can start or join a fresh lobby while the old match keeps running.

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
  v_wpms integer[];
begin
  select * into v_match from public.battle_matches where id = p_match_id for update;
  if not found or v_match.status <> 'waiting' then
    return;
  end if;

  select count(*) into v_count from public.battle_entries where match_id = p_match_id;

  -- Real timed lobbies use slow bots; legacy find_arena lobbies keep the old mix.
  if v_match.lobby_ends_at is null then
    v_wpms := array[54, 62, 70, 78, 86, 94];
  else
    v_wpms := array[20, 25];
  end if;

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

  v_total := greatest(0, v_count - 1);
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
    and e.eliminated_round is null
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
  v_seconds := greatest(15, least(coalesce((v_settings ->> 'brRoundSeconds')::int, 30), 300));
  v_lobby := greatest(15, least(coalesce(v_lobby, 15), 60));

  select m.id into v_active
  from public.battle_matches m
  join public.battle_entries e on e.match_id = m.id and e.user_id = v_user
  where m.status in ('waiting', 'live', 'round_end')
    and e.eliminated_round is null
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

notify pgrst, 'reload schema';
