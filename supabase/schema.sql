-- Keystorm auth/profile foundation.
-- Run in the Supabase SQL editor, then enable Google and email auth in the dashboard.

create type public.user_role as enum ('owner', 'admin', 'player');

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique,
  display_name text not null,
  avatar_url text,
  role public.user_role not null default 'player',
  provider text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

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

create index if not exists profiles_role_idx on public.profiles(role);
create index if not exists profiles_handle_idx on public.profiles(handle);
