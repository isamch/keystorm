-- Achievements: a public catalog plus per-player progress computed from the
-- server-owned run and arena history. Nothing is trusted from the client.

create table if not exists public.achievements (
  id text primary key,
  name text not null,
  description text not null default '',
  icon text not null default 'award',
  tier text not null default 'common' check (tier in ('common', 'rare', 'epic', 'legendary')),
  metric text not null check (
    metric in ('races', 'wins', 'best_wpm', 'best_accuracy', 'daily_runs', 'duel_wins', 'arena_wins', 'max_streak')
  ),
  target numeric not null check (target > 0),
  unit text not null default '',
  sort integer not null default 0,
  active boolean not null default true
);

insert into public.achievements (id, name, description, icon, tier, metric, target, unit, sort)
values
  ('first-run', 'First Storm', 'Finish your first Keystorm run.', 'zap', 'common', 'races', 1, 'runs', 10),
  ('races-10', 'Warmed Up', 'Finish 10 runs across any mode.', 'layers', 'common', 'races', 10, 'runs', 20),
  ('races-100', 'Century', 'Finish 100 runs across any mode.', 'layers', 'rare', 'races', 100, 'runs', 30),
  ('first-win', 'First Blood', 'Win your first head-to-head.', 'swords', 'common', 'wins', 1, 'wins', 40),
  ('wins-10', 'Contender', 'Win 10 head-to-head races.', 'medal', 'rare', 'wins', 10, 'wins', 50),
  ('wins-50', 'Duelist', 'Win 50 head-to-head races.', 'trophy', 'epic', 'wins', 50, 'wins', 60),
  ('speed-40', 'Cruising', 'Reach 40 WPM in a saved run.', 'gauge', 'common', 'best_wpm', 40, 'WPM', 70),
  ('speed-60', 'Quick Hands', 'Reach 60 WPM in a saved run.', 'gauge', 'rare', 'best_wpm', 60, 'WPM', 80),
  ('speed-80', 'Fast Lane', 'Reach 80 WPM in a saved run.', 'gauge', 'epic', 'best_wpm', 80, 'WPM', 90),
  ('speed-100', 'Breakneck', 'Reach 100 WPM in a saved run.', 'gauge', 'legendary', 'best_wpm', 100, 'WPM', 100),
  ('accuracy-90', 'Clean Sheet', 'Reach 90% accuracy in a saved run.', 'target', 'common', 'best_accuracy', 90, '%', 110),
  ('accuracy-98', 'Surgeon', 'Reach 98% accuracy in a saved run.', 'target', 'epic', 'best_accuracy', 98, '%', 120),
  ('daily-1', 'Daily Ritual', 'Finish your first Daily Gauntlet.', 'calendar', 'common', 'daily_runs', 1, 'daily runs', 130),
  ('daily-10', 'Regular', 'Finish 10 Daily Gauntlets.', 'calendar', 'rare', 'daily_runs', 10, 'daily runs', 140),
  ('daily-30', 'Devoted', 'Finish 30 Daily Gauntlets.', 'calendar', 'epic', 'daily_runs', 30, 'daily runs', 150),
  ('duel-win-1', 'Opening Move', 'Win your first rated duel.', 'swords', 'common', 'duel_wins', 1, 'duel wins', 160),
  ('duel-win-10', 'Duel Specialist', 'Win 10 rated duels.', 'swords', 'rare', 'duel_wins', 10, 'duel wins', 170),
  ('arena-win-1', 'Last One Standing', 'Win a Battle Royale.', 'crown', 'rare', 'arena_wins', 1, 'arena wins', 180),
  ('arena-win-5', 'Arena Champion', 'Win 5 Battle Royales.', 'crown', 'legendary', 'arena_wins', 5, 'arena wins', 190),
  ('streak-7', 'Seven Days', 'Keep a 7-day Daily streak.', 'flame', 'rare', 'max_streak', 7, 'days', 200),
  ('streak-30', 'Unbroken', 'Keep a 30-day Daily streak.', 'flame', 'legendary', 'max_streak', 30, 'days', 210)
on conflict (id) do nothing;

alter table public.achievements enable row level security;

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
    count(*)::int as races,
    count(*) filter (where outcome = 'win')::int as wins,
    coalesce(max(wpm), 0)::int as best_wpm,
    coalesce(max(accuracy), 0)::numeric as best_accuracy,
    count(*) filter (where mode = 'daily')::int as daily_runs,
    count(*) filter (where mode = 'duel' and outcome = 'win')::int as duel_wins
  into v_stats
  from public.runs
  where user_id = v_user;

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
