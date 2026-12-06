-- Keystorm — no bots in the real Battle Royale.
--
-- Timed lobbies (join_arena_lobby) now launch with exactly the players who
-- readied up; the elimination plan is derived from that real count. The legacy
-- find_arena path keeps bot filling so older matchmaking/tests keep working.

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

  -- Timed lobbies are humans only. Legacy find_arena lobbies still fill bots.
  if v_match.lobby_ends_at is null then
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
  end if;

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

notify pgrst, 'reload schema';
