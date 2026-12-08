-- Arena season payouts: when an owner resets the season, the archived RP ladder
-- pays the top players in sparks and diamonds. Payouts are idempotent and
-- publicly readable so the ladder page can show the last season's rewards.

create table if not exists public.arena_season_payouts (
  season_id uuid not null references public.arena_seasons(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  handle text not null,
  placement integer not null check (placement >= 1),
  rp integer not null default 0 check (rp >= 0),
  sparks integer not null default 0 check (sparks >= 0),
  diamonds integer not null default 0 check (diamonds >= 0),
  created_at timestamptz not null default now(),
  primary key (season_id, user_id)
);

create index if not exists arena_season_payouts_rank_idx
  on public.arena_season_payouts (season_id, placement);

alter table public.arena_season_payouts enable row level security;

drop policy if exists "arena season payouts are public" on public.arena_season_payouts;
create policy "arena season payouts are public"
  on public.arena_season_payouts for select to anon, authenticated
  using (true);

revoke all on public.arena_season_payouts from anon, authenticated;
grant select on public.arena_season_payouts to anon, authenticated;

create or replace function public.get_arena_season_payouts(p_season_id uuid default null)
returns jsonb
language sql
stable
security definer set search_path = public
as $$
  with target as (
    select coalesce(
      p_season_id,
      (select season_id from public.arena_season_payouts order by created_at desc limit 1)
    ) as season_id
  )
  select jsonb_build_object(
    'season', s.number,
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'handle', p.handle,
        'placement', p.placement,
        'rp', p.rp,
        'sparks', p.sparks,
        'diamonds', p.diamonds
      ) order by p.placement)
      from public.arena_season_payouts p
      where p.season_id = s.id
    ), '[]'::jsonb)
  )
  from public.arena_seasons s
  join target t on t.season_id = s.id;
$$;

revoke all on function public.get_arena_season_payouts(uuid) from public;
grant execute on function public.get_arena_season_payouts(uuid) to anon, authenticated;

create or replace function public.admin_reset_arena_season()
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_current public.arena_seasons;
  v_next integer;
  v_snapshot_count integer := 0;
  v_payout_count integer := 0;
  v_payout_sparks integer := 0;
  v_payout_diamonds integer := 0;
  v_row record;
  v_sparks integer;
  v_diamonds integer;
begin
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  select * into v_current
  from public.arena_seasons
  where ended_at is null
  order by number desc
  limit 1;

  if v_current.id is null then
    insert into public.arena_seasons (number, started_at, created_by)
    values (1, now(), v_uid)
    returning * into v_current;
  end if;

  insert into public.arena_season_snapshots (season_id, user_id, handle, display_name, rp, placement)
  select
    v_current.id,
    p.id,
    p.handle,
    p.display_name,
    coalesce(p.rp, 0),
    (rank() over (order by coalesce(p.rp, 0) desc, p.id))::integer
  from public.profiles p
  where coalesce(p.rp, 0) > 0
  on conflict (season_id, user_id) do nothing;

  get diagnostics v_snapshot_count = row_count;

  for v_row in
    select s.user_id, s.handle, s.placement, s.rp
    from public.arena_season_snapshots s
    join public.profiles p on p.id = s.user_id
    where s.season_id = v_current.id
      and s.placement is not null
    order by s.placement
  loop
    v_sparks := case
      when v_row.placement = 1 then 500
      when v_row.placement = 2 then 300
      when v_row.placement = 3 then 200
      when v_row.placement <= 10 then 100
      when v_row.placement <= 25 then 50
      when v_row.placement <= 50 then 20
      else 0
    end;

    v_diamonds := case
      when v_row.placement = 1 then 50
      when v_row.placement = 2 then 30
      when v_row.placement = 3 then 20
      when v_row.placement <= 10 then 10
      when v_row.placement <= 25 then 5
      when v_row.placement <= 50 then 2
      else 0
    end;

    if v_sparks > 0 or v_diamonds > 0 then
      insert into public.arena_season_payouts (
        season_id, user_id, handle, placement, rp, sparks, diamonds
      )
      values (
        v_current.id, v_row.user_id, v_row.handle, v_row.placement, v_row.rp, v_sparks, v_diamonds
      )
      on conflict (season_id, user_id) do nothing;

      if found then
        update public.profiles
        set sparks = sparks + v_sparks,
            diamonds = diamonds + v_diamonds,
            updated_at = now()
        where id = v_row.user_id;

        insert into public.wallet_transactions (user_id, run_id, mode, sparks, diamonds)
        values (v_row.user_id, gen_random_uuid(), 'season', v_sparks, v_diamonds);

        v_payout_count := v_payout_count + 1;
        v_payout_sparks := v_payout_sparks + v_sparks;
        v_payout_diamonds := v_payout_diamonds + v_diamonds;
      end if;
    end if;
  end loop;

  update public.arena_seasons set ended_at = now() where id = v_current.id;

  v_next := v_current.number + 1;

  insert into public.arena_seasons (number, started_at, created_by)
  values (v_next, now(), v_uid);

  update public.profiles
  set rp = 0, updated_at = now()
  where coalesce(rp, 0) <> 0;

  insert into public.admin_audit_log (actor, key, before, after)
  values (
    v_uid,
    'arena_season_reset',
    jsonb_build_object('season', v_current.number),
    jsonb_build_object(
      'season', v_next,
      'snapshots', v_snapshot_count,
      'payouts', v_payout_count,
      'payoutSparks', v_payout_sparks,
      'payoutDiamonds', v_payout_diamonds
    )
  );

  return jsonb_build_object(
    'ok', true,
    'season', v_next,
    'snapshotCount', v_snapshot_count,
    'payoutCount', v_payout_count,
    'payoutSparks', v_payout_sparks,
    'payoutDiamonds', v_payout_diamonds
  );
end;
$$;

revoke all on function public.admin_reset_arena_season() from public;
grant execute on function public.admin_reset_arena_season() to authenticated;

notify pgrst, 'reload schema';
