-- Real daily leaderboard and percentile.
--
-- Each player's best daily run for the UTC date counts once. The caller also
-- gets their own rank and "top X%" position, even when they fall outside the
-- returned leaderboard page.

create index if not exists runs_daily_date_idx
  on public.runs (((created_at at time zone 'utc')::date))
  where mode = 'daily';

create or replace function public.get_daily_leaderboard(
  p_date date default null,
  p_limit integer default 20
)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_date date := coalesce(p_date, (now() at time zone 'utc')::date);
  v_limit integer := greatest(1, least(coalesce(p_limit, 20), 100));
  v_user uuid := auth.uid();
  v_rows jsonb;
  v_me jsonb;
begin
  with best as (
    select distinct on (r.user_id)
      r.user_id,
      r.wpm,
      r.accuracy,
      r.created_at
    from public.runs r
    where r.mode = 'daily'
      and r.wpm > 0
      and (r.created_at at time zone 'utc')::date = v_date
    order by r.user_id, r.wpm desc, r.accuracy desc, r.created_at asc
  ),
  ranked as (
    select
      b.user_id,
      p.handle,
      p.country,
      b.wpm,
      b.accuracy,
      rank() over (order by b.wpm desc, b.accuracy desc, b.created_at asc) as pos,
      count(*) over () as total
    from best b
    join public.profiles p on p.id = b.user_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'rank', x.pos,
        'handle', x.handle,
        'country', x.country,
        'wpm', x.wpm,
        'accuracy', x.accuracy
      )
      order by x.pos
    ),
    '[]'::jsonb
  )
  into v_rows
  from (
    select * from ranked
    order by pos
    limit v_limit
  ) x;

  if v_user is not null then
    with best as (
      select distinct on (r.user_id)
        r.user_id,
        r.wpm,
        r.accuracy,
        r.created_at
      from public.runs r
      where r.mode = 'daily'
        and r.wpm > 0
        and (r.created_at at time zone 'utc')::date = v_date
      order by r.user_id, r.wpm desc, r.accuracy desc, r.created_at asc
    ),
    ranked as (
      select
        b.user_id,
        b.wpm,
        b.accuracy,
        rank() over (order by b.wpm desc, b.accuracy desc, b.created_at asc) as pos,
        count(*) over () as total
      from best b
    )
    select jsonb_build_object(
      'rank', r.pos,
      'percentile', greatest(1, round(r.pos::numeric * 100 / r.total)::int),
      'total', r.total,
      'wpm', r.wpm,
      'accuracy', r.accuracy
    )
    into v_me
    from ranked r
    where r.user_id = v_user;
  end if;

  return jsonb_build_object(
    'date', v_date,
    'rows', v_rows,
    'me', v_me
  );
end;
$$;

revoke all on function public.get_daily_leaderboard(date, integer) from public, anon, authenticated;
grant execute on function public.get_daily_leaderboard(date, integer) to anon, authenticated;

notify pgrst, 'reload schema';
