-- Room round rewards and room-aware achievements.
--
-- Room scores are still computed by the server from the submitted keystroke
-- summary. This migration pays a spark reward for each accepted round (capped
-- per day), records it in the wallet ledger, and counts room results toward the
-- same achievement metrics as solo runs.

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
  v_max_wpm numeric;
  v_sparks integer := 0;
  v_room_rewards integer := 0;
  v_capped boolean := false;
  v_room_reward_cap constant integer := 12;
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

  -- The claimed speed cannot beat the full text at the submitted time.
  v_max_wpm := char_length(v_round.body) * 60.0 / (5.0 * greatest(p_seconds, 0.5));
  if p_wpm > v_max_wpm + 2 then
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

    select count(*) into v_room_rewards
    from public.wallet_transactions
    where user_id = v_user
      and mode = 'room'
      and created_at >= date_trunc('day', now());

    v_capped := v_room_rewards >= v_room_reward_cap;

    if not v_capped and p_accuracy >= 80 then
      v_sparks := greatest(0, public.room_setting_int('sparksPerRace', 12));

      if v_sparks > 0 then
        insert into public.wallet_transactions (user_id, run_id, mode, sparks, diamonds)
        values (v_user, gen_random_uuid(), 'room', v_sparks, 0);

        update public.profiles
        set sparks = sparks + v_sparks,
            updated_at = now()
        where id = v_user;
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'inserted', v_inserted,
    'score', v_score,
    'sparks', v_sparks,
    'capped', v_capped
  );
end;
$$;

revoke all on function public.submit_room_result(uuid, integer, integer, numeric, integer, numeric) from public;
grant execute on function public.submit_room_result(uuid, integer, integer, numeric, integer, numeric) to authenticated;

-- Include room round results in achievement progress.
create or replace function public.get_player_achievements(p_handle text)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_user uuid;
  v_stats record;
  v_arena_wins integer := 0;
  v_max_streak integer := 0;
  v_result jsonb;
begin
  select id into v_user
  from public.profiles
  where lower(handle) = lower(coalesce(p_handle, ''));

  if v_user is null then
    return '[]'::jsonb;
  end if;

  select
    (
      (select count(*) from public.runs where user_id = v_user)
      + (select count(*) from public.room_results where user_id = v_user)
    )::int as races,
    (
      (select count(*) from public.runs where user_id = v_user and outcome = 'win')
      + coalesce((
          select count(*)
          from (
            select
              rr.user_id,
              rr.score,
              max(rr.score) over (partition by rr.room_id, rr.round_no) as best
            from public.room_results rr
          ) ranked_rooms
          where ranked_rooms.user_id = v_user and ranked_rooms.score = ranked_rooms.best
        ), 0)
    )::int as wins,
    greatest(
      coalesce((select max(wpm) from public.runs where user_id = v_user), 0),
      coalesce((select max(wpm) from public.room_results where user_id = v_user), 0)
    )::int as best_wpm,
    greatest(
      coalesce((select max(accuracy) from public.runs where user_id = v_user), 0),
      coalesce((select max(accuracy) from public.room_results where user_id = v_user), 0)
    )::numeric as best_accuracy,
    (select count(*) from public.runs where user_id = v_user and mode = 'daily')::int as daily_runs,
    (select count(*) from public.runs where user_id = v_user and mode = 'duel' and outcome = 'win')::int as duel_wins
  into v_stats;

  select count(*)::int
    into v_arena_wins
  from public.battle_entries e
  join public.battle_matches m on m.id = e.match_id
  where e.user_id = v_user
    and m.status = 'finished'
    and e.eliminated_round is null;

  with days as (
    select distinct (created_at at time zone 'utc')::date as d
    from public.runs
    where user_id = v_user and mode = 'daily'
  ),
  grouped as (
    select d, d - (row_number() over (order by d))::int as grp
    from days
  ),
  streaks as (
    select count(*)::int as cnt
    from grouped
    group by grp
  )
  select coalesce(max(cnt), 0)
    into v_max_streak
  from streaks;

  with stats as (
    select
      v_stats.races,
      v_stats.wins,
      v_stats.best_wpm,
      v_stats.best_accuracy,
      v_stats.daily_runs,
      v_stats.duel_wins,
      v_arena_wins as arena_wins,
      v_max_streak as max_streak
  ),
  scored as (
    select
      a.*,
      case a.metric
        when 'races' then stats.races::numeric
        when 'wins' then stats.wins::numeric
        when 'best_wpm' then stats.best_wpm::numeric
        when 'best_accuracy' then stats.best_accuracy::numeric
        when 'daily_runs' then stats.daily_runs::numeric
        when 'duel_wins' then stats.duel_wins::numeric
        when 'arena_wins' then stats.arena_wins::numeric
        else stats.max_streak::numeric
      end as current
    from public.achievements a
    cross join stats
    where a.active
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', s.id,
        'name', s.name,
        'description', s.description,
        'icon', s.icon,
        'tier', s.tier,
        'current', s.current,
        'target', s.target,
        'unit', s.unit,
        'unlocked', s.current >= s.target
      )
      order by (s.current >= s.target) desc, s.sort
    ),
    '[]'::jsonb
  )
  into v_result
  from scored s;

  return v_result;
end;
$$;

revoke all on function public.get_player_achievements(text) from public, anon, authenticated;
grant execute on function public.get_player_achievements(text) to anon, authenticated;

notify pgrst, 'reload schema';
