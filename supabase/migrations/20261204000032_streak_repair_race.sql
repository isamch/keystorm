-- Serialize streak repairs per player so two concurrent requests for the same
-- day cannot both charge diamonds before the freeze row exists.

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

  perform pg_advisory_xact_lock(hashtextextended(v_user::text || ':streak', 0));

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

notify pgrst, 'reload schema';
