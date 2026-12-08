-- Streak repair: players can spend diamonds to cover missed Daily Gauntlet
-- days. Covered days live in a small table and count as streak days for both
-- the public streak number and the streak achievements.

create table if not exists public.streak_freezes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  cost_diamonds integer not null default 20 check (cost_diamonds >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

create index if not exists streak_freezes_user_idx
  on public.streak_freezes (user_id, day desc);

alter table public.streak_freezes enable row level security;

drop policy if exists "Players view their own streak freezes" on public.streak_freezes;
create policy "Players view their own streak freezes"
  on public.streak_freezes for select to authenticated
  using (auth.uid() = user_id);

revoke all on public.streak_freezes from anon, authenticated;
grant select on public.streak_freezes to authenticated;

create or replace function public.get_streak_status()
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'utc')::date;
  v_days date[] := '{}'::date[];
  v_streak integer := 0;
  v_best integer := 0;
  v_covered integer := 0;
  v_diamonds integer := 0;
  v_cursor date;
  v_missed jsonb := '[]'::jsonb;
  v_cost constant integer := 20;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  with days as (
    select distinct (created_at at time zone 'utc')::date as d
    from public.runs
    where user_id = v_user and mode = 'daily'
    union
    select day
    from public.streak_freezes
    where user_id = v_user
  )
  select coalesce(array_agg(d order by d), '{}'::date[])
    into v_days
  from days;

  select count(*)::int
    into v_covered
  from public.streak_freezes
  where user_id = v_user;

  select coalesce(diamonds, 0)
    into v_diamonds
  from public.profiles
  where id = v_user;

  if v_today = any(v_days) then
    v_cursor := v_today;
  elsif (v_today - 1) = any(v_days) then
    v_cursor := v_today - 1;
  else
    v_cursor := null;
  end if;

  if v_cursor is not null then
    loop
      exit when not (v_cursor = any(v_days));
      v_streak := v_streak + 1;
      v_cursor := v_cursor - 1;
    end loop;
  end if;

  select coalesce(max(cnt), 0)
    into v_best
  from (
    select count(*)::int as cnt
    from (
      select d, d - (row_number() over (order by d))::int as grp
      from unnest(v_days) as t(d)
    ) grouped
    group by grp
  ) streaks;

  select coalesce(jsonb_agg(day order by day), '[]'::jsonb)
    into v_missed
  from (
    select gs::date as day
    from generate_series(v_today - 29, v_today - 1, interval '1 day') as gs
    where not (gs::date = any(v_days))
      and exists (select 1 from unnest(v_days) as x where x < gs::date)
      and exists (select 1 from unnest(v_days) as x where x > gs::date)
    order by gs::date
    limit 14
  ) gaps;

  return jsonb_build_object(
    'streak', v_streak,
    'best', v_best,
    'covered', v_covered,
    'missed', v_missed,
    'cost', v_cost,
    'diamonds', v_diamonds,
    'canRepair', jsonb_array_length(v_missed) > 0 and v_diamonds >= v_cost
  );
end;
$$;

revoke all on function public.get_streak_status() from public, anon, authenticated;
grant execute on function public.get_streak_status() to authenticated;

create or replace function public.repair_streak(p_day date)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'utc')::date;
  v_days date[] := '{}'::date[];
  v_diamonds integer := 0;
  v_cost constant integer := 20;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if p_day is null or p_day >= v_today then
    raise exception 'Only past days can be repaired';
  end if;

  if p_day < v_today - 30 then
    raise exception 'That day is too old to repair';
  end if;

  with days as (
    select distinct (created_at at time zone 'utc')::date as d
    from public.runs
    where user_id = v_user and mode = 'daily'
    union
    select day
    from public.streak_freezes
    where user_id = v_user
  )
  select coalesce(array_agg(d order by d), '{}'::date[])
    into v_days
  from days;

  if p_day = any(v_days) then
    raise exception 'That day is already counted';
  end if;

  if not exists (select 1 from unnest(v_days) as x where x < p_day) then
    raise exception 'There is no streak before that day';
  end if;

  if not exists (select 1 from unnest(v_days) as x where x > p_day) then
    raise exception 'There is no run after that day to reconnect';
  end if;

  select coalesce(diamonds, 0)
    into v_diamonds
  from public.profiles
  where id = v_user
  for update;

  if v_diamonds < v_cost then
    raise exception 'Not enough diamonds';
  end if;

  update public.profiles
  set diamonds = diamonds - v_cost,
      updated_at = now()
  where id = v_user;

  insert into public.streak_freezes (user_id, day, cost_diamonds)
  values (v_user, p_day, v_cost)
  on conflict (user_id, day) do nothing;

  return public.get_streak_status()
    || jsonb_build_object('repaired', p_day, 'paid', v_cost);
end;
$$;

revoke all on function public.repair_streak(date) from public, anon, authenticated;
grant execute on function public.repair_streak(date) to authenticated;

-- Streak achievements use run days plus repaired days.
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
    union
    select day
    from public.streak_freezes
    where user_id = v_user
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
