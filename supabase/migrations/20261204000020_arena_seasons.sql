-- Keystorm — arena seasons: archive current RP, reset the ladder, start a new
-- season. One active season is enforced by a partial unique index.

create table if not exists public.arena_seasons (
  id uuid primary key default gen_random_uuid(),
  number integer not null unique,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists arena_seasons_one_active
  on public.arena_seasons ((ended_at is null))
  where ended_at is null;

create table if not exists public.arena_season_snapshots (
  season_id uuid not null references public.arena_seasons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  handle text,
  display_name text,
  rp integer not null,
  placement integer,
  created_at timestamptz not null default now(),
  primary key (season_id, user_id)
);

create index if not exists arena_season_snapshots_rp_idx
  on public.arena_season_snapshots (season_id, rp desc);

alter table public.arena_seasons enable row level security;
alter table public.arena_season_snapshots enable row level security;

drop policy if exists "arena seasons are public" on public.arena_seasons;
create policy "arena seasons are public"
  on public.arena_seasons for select to anon, authenticated
  using (true);

drop policy if exists "arena snapshots are public" on public.arena_season_snapshots;
create policy "arena snapshots are public"
  on public.arena_season_snapshots for select to anon, authenticated
  using (true);

revoke all on public.arena_seasons from anon, authenticated;
grant select on public.arena_seasons to anon, authenticated;

revoke all on public.arena_season_snapshots from anon, authenticated;
grant select on public.arena_season_snapshots to anon, authenticated;

insert into public.arena_seasons (number, started_at)
select 1, now()
where not exists (select 1 from public.arena_seasons);

create or replace function public.get_arena_season()
returns jsonb
language sql
stable
security definer set search_path = public
as $$
  select coalesce(
    (
      select jsonb_build_object(
        'number', s.number,
        'startedAt', s.started_at,
        'endedAt', s.ended_at
      )
      from public.arena_seasons s
      where s.ended_at is null
      order by s.number desc
      limit 1
    ),
    jsonb_build_object('number', 1, 'startedAt', null, 'endedAt', null)
  );
$$;

revoke all on function public.get_arena_season() from public;
grant execute on function public.get_arena_season() to anon, authenticated;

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
    jsonb_build_object('season', v_next, 'snapshots', v_snapshot_count)
  );

  return jsonb_build_object('ok', true, 'season', v_next, 'snapshotCount', v_snapshot_count);
end;
$$;

revoke all on function public.admin_reset_arena_season() from public;
grant execute on function public.admin_reset_arena_season() to authenticated;
