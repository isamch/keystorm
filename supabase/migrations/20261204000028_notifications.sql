-- Server-owned notifications: season payouts, streak repairs, store purchases,
-- welcome messages and owner broadcasts. Notifications are created by database
-- triggers or owner RPCs, so clients cannot forge them.

create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'system',
  title text not null,
  body text not null default '',
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx
  on public.notifications (user_id, created_at desc);

create index if not exists notifications_unread_idx
  on public.notifications (user_id, created_at desc)
  where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists "Players view their own notifications" on public.notifications;
create policy "Players view their own notifications"
  on public.notifications for select to authenticated
  using (auth.uid() = user_id);

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;

create or replace function public.mark_notification_read(p_id bigint)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_updated boolean := false;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  update public.notifications
  set read_at = now()
  where id = p_id and user_id = v_user and read_at is null;

  v_updated := found;

  return jsonb_build_object('ok', true, 'updated', v_updated);
end;
$$;

revoke all on function public.mark_notification_read(bigint) from public, anon, authenticated;
grant execute on function public.mark_notification_read(bigint) to authenticated;

create or replace function public.mark_all_notifications_read()
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_count integer := 0;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  update public.notifications
  set read_at = now()
  where user_id = v_user and read_at is null;

  get diagnostics v_count = row_count;

  return jsonb_build_object('ok', true, 'updated', v_count);
end;
$$;

revoke all on function public.mark_all_notifications_read() from public, anon, authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;

create or replace function public.admin_send_notification(
  p_title text,
  p_body text,
  p_href text default null,
  p_handle text default null
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_count integer := 0;
begin
  if v_user is null or not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  if p_title is null or char_length(trim(p_title)) = 0 or char_length(p_title) > 80 then
    raise exception 'Title must be between 1 and 80 characters';
  end if;

  if p_body is null or char_length(p_body) > 300 then
    raise exception 'Body cannot exceed 300 characters';
  end if;

  if p_href is not null and (p_href not like '/%' or p_href like '//%') then
    raise exception 'Links must be site-relative';
  end if;

  if p_handle is null or trim(p_handle) = '' then
    insert into public.notifications (user_id, kind, title, body, href)
    select p.id, 'admin', trim(p_title), coalesce(p_body, ''), p_href
    from public.profiles p;
  else
    insert into public.notifications (user_id, kind, title, body, href)
    select p.id, 'admin', trim(p_title), coalesce(p_body, ''), p_href
    from public.profiles p
    where lower(p.handle) = lower(trim(p_handle));
  end if;

  get diagnostics v_count = row_count;

  return jsonb_build_object('ok', true, 'sent', v_count);
end;
$$;

revoke all on function public.admin_send_notification(text, text, text, text) from public;
grant execute on function public.admin_send_notification(text, text, text, text) to authenticated;

-- Welcome message for every new profile.
create or replace function public.notify_welcome()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.notifications (user_id, kind, title, body, href)
  values (
    new.id,
    'welcome',
    'Welcome to Keystorm',
    'Your account is ready. Pick a mode and start typing.',
    '/play'
  );
  return new;
end;
$$;

drop trigger if exists on_profile_created_notify on public.profiles;
create trigger on_profile_created_notify
  after insert on public.profiles
  for each row execute procedure public.notify_welcome();

-- Season payout message.
create or replace function public.notify_season_payout()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_number integer;
begin
  select number into v_number from public.arena_seasons where id = new.season_id;

  insert into public.notifications (user_id, kind, title, body, href)
  values (
    new.user_id,
    'season',
    format('Season %s payout', coalesce(v_number, 0)),
    format(
      'You finished #%s with %s RP. +%s sparks, +%s diamonds.',
      new.placement,
      new.rp,
      new.sparks,
      new.diamonds
    ),
    '/leaderboard/arena'
  );
  return new;
end;
$$;

drop trigger if exists on_arena_payout_notify on public.arena_season_payouts;
create trigger on_arena_payout_notify
  after insert on public.arena_season_payouts
  for each row execute procedure public.notify_season_payout();

-- Streak repair message.
create or replace function public.notify_streak_repair()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.notifications (user_id, kind, title, body, href)
  values (
    new.user_id,
    'streak',
    'Streak repaired',
    format('We covered %s so your daily streak stays alive.', new.day),
    '/play/daily'
  );
  return new;
end;
$$;

drop trigger if exists on_streak_freeze_notify on public.streak_freezes;
create trigger on_streak_freeze_notify
  after insert on public.streak_freezes
  for each row execute procedure public.notify_streak_repair();

-- Store purchase message.
create or replace function public.notify_store_purchase()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_name text;
begin
  select name into v_name from public.store_items where id = new.item_id;

  insert into public.notifications (user_id, kind, title, body, href)
  values (
    new.user_id,
    'store',
    'Purchase complete',
    format('You now own %s.', coalesce(v_name, new.item_id)),
    '/store'
  );
  return new;
end;
$$;

drop trigger if exists on_store_purchase_notify on public.store_purchases;
create trigger on_store_purchase_notify
  after insert on public.store_purchases
  for each row execute procedure public.notify_store_purchase();

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

notify pgrst, 'reload schema';
