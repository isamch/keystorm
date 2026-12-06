-- Keystorm — store duel mistakes and enforce a 15s arena minimum.
--
-- The duel result page now reads every value from the server. Mistakes were the
-- last missing stat, so they are stored with the result and returned in the
-- payload. Arena round and lobby lengths are clamped to at least 15 seconds.

alter table public.duel_results
  add column if not exists mistakes integer not null default 0 check (mistakes between 0 and 100000);

drop function if exists public.submit_duel_result(uuid, integer, integer, integer, numeric, integer, integer);

create or replace function public.submit_duel_result(
  p_match_id uuid,
  p_wpm integer,
  p_net_cpm integer,
  p_raw_cpm integer,
  p_accuracy numeric,
  p_consistency integer,
  p_seconds integer,
  p_mistakes integer default 0
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.duel_matches%rowtype;
  v_text public.texts%rowtype;
  v_run_id uuid := gen_random_uuid();
  v_finished boolean;
  v_opponent_handle text;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_match from public.duel_matches where id = p_match_id for update;
  if not found then
    raise exception 'Duel not found';
  end if;

  if v_match.host_id is distinct from v_user and v_match.guest_id is distinct from v_user then
    raise exception 'Not a participant';
  end if;

  if v_match.status = 'finished' or v_match.status = 'cancelled' then
    return public.duel_match_payload(p_match_id);
  end if;

  if v_match.status <> 'live' then
    raise exception 'Duel is not live';
  end if;

  if v_match.starts_at is not null and now() < v_match.starts_at - interval '1 second' then
    raise exception 'Duel has not started';
  end if;

  if now() > v_match.ends_at + interval '5 seconds' then
    perform public.finalize_duel(p_match_id);
    return public.duel_match_payload(p_match_id);
  end if;

  if exists (
    select 1 from public.duel_results
    where match_id = p_match_id and user_id = v_user
  ) then
    return public.duel_match_payload(p_match_id);
  end if;

  if p_wpm is null or p_net_cpm is null or p_raw_cpm is null
     or p_accuracy is null or p_consistency is null or p_seconds is null
     or p_mistakes is null then
    raise exception 'Missing run stats';
  end if;

  select * into v_text from public.texts where id = v_match.text_id;

  if p_wpm < 0 or p_wpm > 400
     or p_net_cpm < 0 or p_net_cpm > 2000
     or p_raw_cpm < 0 or p_raw_cpm > 2400
     or p_raw_cpm < p_net_cpm
     or abs(p_net_cpm - (p_wpm * 5)) > 10
     or p_accuracy < 0 or p_accuracy > 100
     or p_consistency < 0 or p_consistency > 100
     or p_seconds < 0 or p_seconds > v_match.duration + 1
     or p_mistakes < 0 or p_mistakes > 100000
     or (p_net_cpm * p_seconds / 60.0) > v_text.chars + 15 then
    raise exception 'Invalid run stats';
  end if;

  insert into public.duel_results (
    match_id, user_id, run_id, wpm, net_cpm, raw_cpm, accuracy, consistency,
    seconds, mistakes, finished
  )
  values (
    p_match_id, v_user, v_run_id, p_wpm, p_net_cpm, p_raw_cpm, p_accuracy, p_consistency,
    p_seconds, p_mistakes,
    (p_accuracy >= 80 and (p_net_cpm * p_seconds / 60.0) >= v_text.chars)
  )
  on conflict (match_id, user_id) do nothing;

  if not found then
    return public.duel_match_payload(p_match_id);
  end if;

  select handle into v_opponent_handle
  from public.profiles
  where id = case when v_user = v_match.host_id then v_match.guest_id else v_match.host_id end;

  insert into public.runs (
    run_id, user_id, mode, wpm, net_cpm, raw_cpm, accuracy, consistency,
    seconds, outcome, opponent, rating_delta, rated
  )
  values (
    v_run_id, v_user, 'duel', p_wpm, p_net_cpm, p_raw_cpm, p_accuracy,
    p_consistency, p_seconds, null, v_opponent_handle, 0, false
  )
  on conflict (user_id, run_id) do nothing;

  perform public.finalize_duel(p_match_id);

  return public.duel_match_payload(p_match_id);
end;
$$;

revoke all on function public.submit_duel_result(uuid, integer, integer, integer, numeric, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.submit_duel_result(uuid, integer, integer, integer, numeric, integer, integer, integer) to authenticated;

create or replace function public.duel_match_payload(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.duel_matches%rowtype;
  v_text public.texts%rowtype;
  v_host public.profiles%rowtype;
  v_guest public.profiles%rowtype;
  v_host_result public.duel_results%rowtype;
  v_guest_result public.duel_results%rowtype;
  v_host_has boolean := false;
  v_guest_has boolean := false;
  v_my_result public.duel_results%rowtype;
  v_my_has boolean := false;
  v_opp_result public.duel_results%rowtype;
  v_opp_has boolean := false;
  v_me public.profiles%rowtype;
  v_opp public.profiles%rowtype;
  v_host_rating integer;
  v_guest_rating integer;
  v_me_rating integer;
  v_opp_rating integer;
  v_me_progress integer;
  v_me_progress_wpm integer;
  v_me_progress_at timestamptz;
  v_opp_progress integer;
  v_opp_progress_wpm integer;
  v_opp_progress_at timestamptz;
begin
  select * into v_match from public.duel_matches where id = p_match_id;
  if not found then
    raise exception 'Duel not found';
  end if;

  if v_user is null or (v_match.host_id is distinct from v_user and v_match.guest_id is distinct from v_user) then
    raise exception 'Not a participant';
  end if;

  select * into v_text from public.texts where id = v_match.text_id;
  select * into v_host from public.profiles where id = v_match.host_id;
  if v_match.guest_id is not null then
    select * into v_guest from public.profiles where id = v_match.guest_id;
  end if;

  select * into v_host_result
  from public.duel_results
  where match_id = p_match_id and user_id = v_match.host_id;
  v_host_has := found;

  if v_match.guest_id is not null then
    select * into v_guest_result
    from public.duel_results
    where match_id = p_match_id and user_id = v_match.guest_id;
    v_guest_has := found;
  end if;

  select 1000 + coalesce(sum(rating_delta), 0)
    into v_host_rating
  from public.runs
  where user_id = v_match.host_id;

  if v_match.guest_id is not null then
    select 1000 + coalesce(sum(rating_delta), 0)
      into v_guest_rating
    from public.runs
    where user_id = v_match.guest_id;
  end if;

  if v_user = v_match.host_id then
    v_me := v_host;
    v_me_rating := v_host_rating;
    v_my_result := v_host_result;
    v_my_has := v_host_has;
    v_me_progress := v_match.host_progress;
    v_me_progress_wpm := v_match.host_progress_wpm;
    v_me_progress_at := v_match.host_progress_at;
    v_opp := v_guest;
    v_opp_rating := v_guest_rating;
    v_opp_result := v_guest_result;
    v_opp_has := v_guest_has;
    v_opp_progress := v_match.guest_progress;
    v_opp_progress_wpm := v_match.guest_progress_wpm;
    v_opp_progress_at := v_match.guest_progress_at;
  else
    v_me := v_guest;
    v_me_rating := v_guest_rating;
    v_my_result := v_guest_result;
    v_my_has := v_guest_has;
    v_me_progress := v_match.guest_progress;
    v_me_progress_wpm := v_match.guest_progress_wpm;
    v_me_progress_at := v_match.guest_progress_at;
    v_opp := v_host;
    v_opp_rating := v_host_rating;
    v_opp_result := v_host_result;
    v_opp_has := v_host_has;
    v_opp_progress := v_match.host_progress;
    v_opp_progress_wpm := v_match.host_progress_wpm;
    v_opp_progress_at := v_match.host_progress_at;
  end if;

  return jsonb_build_object(
    'id', v_match.id,
    'code', v_match.code,
    'status', v_match.status,
    'duration', v_match.duration,
    'lang', v_match.lang,
    'category', v_match.category,
    'rated', v_match.rated,
    'startsAt', v_match.starts_at,
    'endsAt', v_match.ends_at,
    'serverNow', now(),
    'createdAt', v_match.created_at,
    'finishedAt', v_match.finished_at,
    'winnerId', v_match.winner_id,
    'role', case when v_user = v_match.host_id then 'host' else 'guest' end,
    'text', public.text_payload(v_text),
    'me', jsonb_build_object(
      'id', v_me.id,
      'handle', v_me.handle,
      'country', v_me.country,
      'rating', v_me_rating
    ),
    'opponent', case
      when v_opp.id is null then null
      else jsonb_build_object(
        'id', v_opp.id,
        'handle', v_opp.handle,
        'country', v_opp.country,
        'rating', v_opp_rating
      )
    end,
    'hostResult', case
      when v_host_has then jsonb_build_object(
        'wpm', v_host_result.wpm,
        'accuracy', v_host_result.accuracy,
        'seconds', v_host_result.seconds,
        'netCpm', v_host_result.net_cpm,
        'rawCpm', v_host_result.raw_cpm,
        'consistency', v_host_result.consistency,
        'mistakes', v_host_result.mistakes,
        'finished', v_host_result.finished
      )
      else null
    end,
    'guestResult', case
      when v_guest_has then jsonb_build_object(
        'wpm', v_guest_result.wpm,
        'accuracy', v_guest_result.accuracy,
        'seconds', v_guest_result.seconds,
        'netCpm', v_guest_result.net_cpm,
        'rawCpm', v_guest_result.raw_cpm,
        'consistency', v_guest_result.consistency,
        'mistakes', v_guest_result.mistakes,
        'finished', v_guest_result.finished
      )
      else null
    end,
    'myResult', case
      when v_my_has then jsonb_build_object(
        'wpm', v_my_result.wpm,
        'accuracy', v_my_result.accuracy,
        'seconds', v_my_result.seconds,
        'netCpm', v_my_result.net_cpm,
        'rawCpm', v_my_result.raw_cpm,
        'consistency', v_my_result.consistency,
        'mistakes', v_my_result.mistakes,
        'finished', v_my_result.finished,
        'runId', v_my_result.run_id,
        'ratingDelta', coalesce((
          select rating_delta from public.runs
          where run_id = v_my_result.run_id and user_id = v_user
        ), 0)
      )
      else null
    end,
    'opponentResult', case
      when v_opp_has then jsonb_build_object(
        'wpm', v_opp_result.wpm,
        'accuracy', v_opp_result.accuracy,
        'seconds', v_opp_result.seconds,
        'netCpm', v_opp_result.net_cpm,
        'rawCpm', v_opp_result.raw_cpm,
        'consistency', v_opp_result.consistency,
        'mistakes', v_opp_result.mistakes,
        'finished', v_opp_result.finished
      )
      else null
    end,
    'myProgress', case
      when v_me_progress_at is null then null
      else jsonb_build_object(
        'index', v_me_progress,
        'wpm', v_me_progress_wpm,
        'at', v_me_progress_at
      )
    end,
    'opponentProgress', case
      when v_opp_progress_at is null then null
      else jsonb_build_object(
        'index', v_opp_progress,
        'wpm', v_opp_progress_wpm,
        'at', v_opp_progress_at
      )
    end,
    'myRunId', case when v_my_has then v_my_result.run_id else null end
  );
end;
$$;

revoke all on function public.duel_match_payload(uuid) from public, anon, authenticated;

-- Arena: at least 15 seconds per round and per lobby.
update public.battle_matches set round_seconds = 15 where round_seconds < 15;
update public.battle_matches set lobby_seconds = 15 where lobby_seconds < 15;

alter table public.battle_matches drop constraint if exists battle_matches_round_seconds_check;
alter table public.battle_matches
  add constraint battle_matches_round_seconds_check check (round_seconds between 15 and 300);

alter table public.battle_matches drop constraint if exists battle_matches_lobby_seconds_check;
alter table public.battle_matches
  add constraint battle_matches_lobby_seconds_check check (lobby_seconds between 15 and 60);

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
