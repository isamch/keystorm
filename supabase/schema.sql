-- Keystorm auth/profile foundation.
-- Run in the Supabase SQL editor, then enable Google and email auth in the dashboard.

do $$
begin
  create type public.user_role as enum ('owner', 'admin', 'player');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique,
  display_name text not null,
  avatar_url text,
  role public.user_role not null default 'player',
  diamonds integer not null default 0 check (diamonds >= 0),
  sparks integer not null default 0 check (sparks >= 0),
  provider text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles for select
  using (true);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  base_handle text;
  final_handle text;
begin
  base_handle := lower(regexp_replace(split_part(coalesce(new.email, 'player@keystorm.gg'), '@', 1), '[^a-zA-Z0-9._-]', '', 'g'));
  if base_handle = '' then
    base_handle := 'player';
  end if;

  final_handle := base_handle;
  if exists (select 1 from public.profiles where handle = final_handle) then
    final_handle := base_handle || '_' || substr(new.id::text, 1, 6);
  end if;

  insert into public.profiles (id, handle, display_name, avatar_url, provider)
  values (
    new.id,
    final_handle,
    coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', final_handle),
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_app_meta_data ->> 'provider'
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter table public.profiles
  add column if not exists diamonds integer not null default 0 check (diamonds >= 0);

alter table public.profiles
  add column if not exists sparks integer not null default 0 check (sparks >= 0);

alter table public.profiles
  add column if not exists country text not null default 'MA';

create table if not exists public.wallet_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  run_id uuid not null,
  mode text not null,
  sparks integer not null default 0 check (sparks >= 0),
  diamonds integer not null default 0 check (diamonds >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, run_id)
);

alter table public.wallet_transactions enable row level security;

drop policy if exists "Users can view their own wallet transactions" on public.wallet_transactions;
create policy "Users can view their own wallet transactions"
  on public.wallet_transactions for select
  using (auth.uid() = user_id);

create table if not exists public.run_rewards (
  mode text primary key check (mode in ('daily', 'duel')),
  sparks integer not null default 0 check (sparks >= 0),
  diamonds integer not null default 0 check (diamonds >= 0)
);

insert into public.run_rewards (mode, sparks, diamonds)
values ('daily', 12, 2), ('duel', 12, 0)
on conflict (mode) do nothing;

alter table public.run_rewards enable row level security;
drop policy if exists "Rewards are viewable by everyone" on public.run_rewards;
create policy "Rewards are viewable by everyone"
  on public.run_rewards for select
  using (true);

drop function if exists public.award_run(uuid, text);

create or replace function public.award_run(
  p_run_id uuid,
  p_mode text,
  p_wpm integer default 0,
  p_accuracy numeric default 0
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_run_mode text;
  v_run_wpm integer;
  v_run_accuracy numeric;
  v_sparks integer;
  v_diamonds integer;
  v_awarded boolean := false;
  v_diamonds_balance integer;
  v_sparks_balance integer;
  v_daily_rewards integer;
  v_duel_rewards integer;
  v_daily_reward_cap constant integer := 3;
  v_duel_reward_cap constant integer := 30;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if p_run_id is null then
    raise exception 'Missing run id';
  end if;

  select mode, wpm, accuracy
    into v_run_mode, v_run_wpm, v_run_accuracy
  from public.runs
  where run_id = p_run_id and user_id = v_user;

  if not found then
    raise exception 'Run not found for this account';
  end if;

  if v_run_mode <> p_mode then
    raise exception 'Run mode mismatch';
  end if;

  -- Idempotent retry: do not count an already-paid run against the daily cap.
  if exists (
    select 1 from public.wallet_transactions
    where user_id = v_user and run_id = p_run_id
  ) then
    select diamonds, sparks into v_diamonds_balance, v_sparks_balance
    from public.profiles
    where id = v_user;

    return jsonb_build_object(
      'awarded', false,
      'sparks', 0,
      'diamonds', 0,
      'wallet', jsonb_build_object(
        'diamonds', coalesce(v_diamonds_balance, 0),
        'sparks', coalesce(v_sparks_balance, 0)
      )
    );
  end if;

  select sparks, diamonds into v_sparks, v_diamonds
  from public.run_rewards
  where mode = p_mode;

  if not found then
    raise exception 'Invalid run mode';
  end if;

  if p_mode = 'daily' then
    select count(*) into v_daily_rewards
    from public.wallet_transactions
    where user_id = v_user
      and mode = 'daily'
      and created_at >= date_trunc('day', now());

    if v_daily_rewards >= v_daily_reward_cap then
      raise exception 'Daily reward limit reached';
    end if;

    v_sparks := v_sparks
      + (greatest(0, least(coalesce(v_run_wpm, 0), 200)) / 25)
      + floor(greatest(0, least(coalesce(v_run_accuracy, 0), 100)) / 20)::int;

    v_diamonds := least(
      v_diamonds,
      greatest(
        0,
        floor((greatest(coalesce(v_run_wpm, 0), 0) - 20) / 20.0)
        + floor((greatest(coalesce(v_run_accuracy, 0), 0) - 85) / 5.0)
      )::int
    );
  else
    select count(*) into v_duel_rewards
    from public.wallet_transactions
    where user_id = v_user
      and mode = 'duel'
      and created_at >= date_trunc('day', now());

    if v_duel_rewards >= v_duel_reward_cap then
      raise exception 'Duel reward limit reached';
    end if;
  end if;

  insert into public.wallet_transactions (user_id, run_id, mode, sparks, diamonds)
  values (v_user, p_run_id, p_mode, v_sparks, v_diamonds)
  on conflict (user_id, run_id) do nothing;

  v_awarded := found;

  if v_awarded then
    update public.profiles
    set sparks = sparks + v_sparks,
        diamonds = diamonds + v_diamonds,
        updated_at = now()
    where id = v_user;
  end if;

  select diamonds, sparks into v_diamonds_balance, v_sparks_balance
  from public.profiles
  where id = v_user;

  return jsonb_build_object(
    'awarded', v_awarded,
    'sparks', v_sparks,
    'diamonds', v_diamonds,
    'wallet', jsonb_build_object(
      'diamonds', coalesce(v_diamonds_balance, 0),
      'sparks', coalesce(v_sparks_balance, 0)
    )
  );
end;
$$;

revoke all on function public.award_run(uuid, text, integer, numeric) from public;
grant execute on function public.award_run(uuid, text, integer, numeric) to authenticated;

create or replace function public.set_run_rewards(p_sparks integer, p_daily_diamonds integer)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_role public.user_role;
begin
  select role into v_role from public.profiles where id = auth.uid();

  if v_role is null or v_role not in ('owner', 'admin') then
    raise exception 'Admin access required';
  end if;

  if p_sparks < 0 or p_sparks > 100 or p_daily_diamonds < 0 or p_daily_diamonds > 20 then
    raise exception 'Reward values are out of range';
  end if;

  insert into public.run_rewards (mode, sparks, diamonds)
  values ('daily', p_sparks, p_daily_diamonds), ('duel', p_sparks, 0)
  on conflict (mode) do update
    set sparks = excluded.sparks,
        diamonds = excluded.diamonds;

  return jsonb_build_object(
    'sparks', p_sparks,
    'dailyDiamonds', p_daily_diamonds
  );
end;
$$;

revoke all on function public.set_run_rewards(integer, integer) from public;
grant execute on function public.set_run_rewards(integer, integer) to authenticated;
grant select on public.run_rewards to anon, authenticated;

create table if not exists public.runs (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null check (mode in ('daily', 'duel')),
  wpm integer not null check (wpm >= 0 and wpm <= 400),
  net_cpm integer not null default 0 check (net_cpm >= 0),
  raw_cpm integer not null default 0 check (raw_cpm >= 0),
  accuracy numeric(5, 2) not null default 0 check (accuracy >= 0 and accuracy <= 100),
  consistency integer not null default 0 check (consistency >= 0 and consistency <= 100),
  seconds integer not null default 0 check (seconds >= 0),
  outcome text check (outcome in ('win', 'loss')),
  opponent text,
  rating_delta integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, run_id)
);

alter table public.runs
  add column if not exists rated boolean not null default false;

alter table public.runs enable row level security;

drop policy if exists "Runs are viewable by everyone" on public.runs;
create policy "Runs are viewable by everyone"
  on public.runs for select
  using (true);

grant select on public.runs to anon, authenticated;

create or replace function public.submit_run(
  p_run_id uuid,
  p_mode text,
  p_wpm integer,
  p_net_cpm integer,
  p_raw_cpm integer,
  p_accuracy numeric,
  p_consistency integer,
  p_seconds integer,
  p_outcome text default null,
  p_opponent text default null,
  p_rated boolean default false
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_saved boolean := false;
  v_exists boolean := false;
  v_delta integer := 0;
  v_daily_runs integer;
  v_daily_attempt_cap constant integer := 3;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if p_run_id is null then
    raise exception 'Missing run id';
  end if;

  select exists(
    select 1 from public.runs
    where user_id = v_user and run_id = p_run_id
  ) into v_exists;

  if v_exists then
    return jsonb_build_object('saved', false, 'exists', true, 'ratingDelta', 0);
  end if;

  if p_mode is null or p_mode not in ('daily', 'duel') then
    raise exception 'Invalid run mode';
  end if;

  if p_wpm is null or p_net_cpm is null or p_raw_cpm is null
     or p_accuracy is null or p_consistency is null or p_seconds is null then
    raise exception 'Missing run stats';
  end if;

  if p_wpm < 0 or p_wpm > 400
     or p_net_cpm < 0 or p_net_cpm > 2000
     or p_raw_cpm < 0 or p_raw_cpm > 2400
     or p_raw_cpm < p_net_cpm
     or abs(p_net_cpm - (p_wpm * 5)) > 10
     or p_accuracy < 0 or p_accuracy > 100
     or p_consistency < 0 or p_consistency > 100
     or p_seconds < 1 or p_seconds > 600 then
    raise exception 'Invalid run stats';
  end if;

  if p_outcome is not null and p_outcome not in ('win', 'loss') then
    raise exception 'Invalid outcome';
  end if;

  if p_rated and p_mode <> 'duel' then
    raise exception 'Only duels can be rated';
  end if;

  if p_mode = 'daily' then
    select count(*) into v_daily_runs
    from public.runs
    where user_id = v_user
      and mode = 'daily'
      and created_at >= date_trunc('day', now());

    if v_daily_runs >= v_daily_attempt_cap then
      raise exception 'Daily attempts used';
    end if;
  end if;

  -- Rating stays at zero until a server-owned match can prove the result.
  -- p_rated is accepted for client compatibility but deliberately ignored.
  v_delta := 0;

  insert into public.runs (
    run_id, user_id, mode, wpm, net_cpm, raw_cpm, accuracy, consistency,
    seconds, outcome, opponent, rating_delta, rated
  )
  values (
    p_run_id, v_user, p_mode, p_wpm, p_net_cpm, p_raw_cpm, p_accuracy,
    p_consistency, p_seconds, p_outcome, p_opponent, v_delta, false
  )
  on conflict (user_id, run_id) do nothing;

  v_saved := found;

  return jsonb_build_object('saved', v_saved, 'exists', v_exists, 'ratingDelta', v_delta);
end;
$$;

revoke all on function public.submit_run(uuid, text, integer, integer, integer, numeric, integer, integer, text, text, boolean) from public;
grant execute on function public.submit_run(uuid, text, integer, integer, integer, numeric, integer, integer, text, text, boolean) to authenticated;

create or replace view public.player_leaderboard as
select
  p.id,
  p.handle,
  p.display_name,
  p.country,
  p.created_at,
  (1000 + coalesce(sum(r.rating_delta), 0))::int as rating,
  coalesce(max(r.wpm), 0)::int as best_wpm,
  coalesce(round(percentile_cont(0.5) within group (order by r.wpm))::int, 0) as median_wpm,
  coalesce(round(avg(r.accuracy), 1), 0) as accuracy,
  count(r.id)::int as races,
  count(r.id) filter (where r.outcome = 'win')::int as wins,
  count(r.id) filter (where r.outcome = 'loss')::int as losses,
  max(r.created_at) as last_run_at
from public.profiles p
left join public.runs r on r.user_id = p.id
group by p.id, p.handle, p.display_name, p.country, p.created_at;

grant select on public.player_leaderboard to anon, authenticated;

create index if not exists profiles_role_idx on public.profiles(role);
create index if not exists profiles_handle_idx on public.profiles(handle);
create index if not exists wallet_transactions_user_idx on public.wallet_transactions(user_id, created_at desc);
create index if not exists runs_user_created_idx on public.runs(user_id, created_at desc);
create index if not exists runs_user_mode_created_idx on public.runs(user_id, mode, created_at desc);
create index if not exists runs_rating_idx on public.runs(mode, rating_delta);
