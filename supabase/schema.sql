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

create or replace function public.award_run(p_run_id uuid, p_mode text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_sparks integer;
  v_diamonds integer;
  v_awarded boolean := false;
  v_diamonds_balance integer;
  v_sparks_balance integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select sparks, diamonds into v_sparks, v_diamonds
  from public.run_rewards
  where mode = p_mode;

  if not found then
    raise exception 'Invalid run mode';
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

revoke all on function public.award_run(uuid, text) from public;
grant execute on function public.award_run(uuid, text) to authenticated;

create index if not exists profiles_role_idx on public.profiles(role);
create index if not exists profiles_handle_idx on public.profiles(handle);
create index if not exists wallet_transactions_user_idx on public.wallet_transactions(user_id, created_at desc);
