-- Keystorm — server-backed game settings and admin audit log.
--
-- The settings object keeps the same camelCase shape the client already uses,
-- so the UI can load and save it without a mapping layer. Writes are owner-only
-- and every successful change is recorded in admin_audit_log.

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('owner', 'admin')
  );
$$;

revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to authenticated;

create or replace function public.check_setting_int(
  p_data jsonb,
  p_key text,
  p_min numeric,
  p_max numeric
)
returns void
language plpgsql
immutable
as $$
declare
  v_value numeric;
begin
  if not (p_data ? p_key) then
    return;
  end if;

  if jsonb_typeof(p_data -> p_key) <> 'number' then
    raise exception 'Setting % must be a number', p_key;
  end if;

  v_value := (p_data ->> p_key)::numeric;
  if v_value <> trunc(v_value) or v_value < p_min or v_value > p_max then
    raise exception 'Setting % must be a whole number between % and %', p_key, p_min, p_max;
  end if;
end;
$$;

create or replace function public.check_setting_bool(p_data jsonb, p_key text)
returns void
language plpgsql
immutable
as $$
begin
  if not (p_data ? p_key) then
    return;
  end if;

  if jsonb_typeof(p_data -> p_key) <> 'boolean' then
    raise exception 'Setting % must be true or false', p_key;
  end if;
end;
$$;

create or replace function public.check_setting_enum(
  p_data jsonb,
  p_key text,
  p_values text[]
)
returns void
language plpgsql
immutable
as $$
begin
  if not (p_data ? p_key) then
    return;
  end if;

  if jsonb_typeof(p_data -> p_key) <> 'string'
     or not ((p_data ->> p_key) = any(p_values)) then
    raise exception 'Setting % is not allowed', p_key;
  end if;
end;
$$;

create or replace function public.check_setting_string(
  p_data jsonb,
  p_key text,
  p_max_length integer
)
returns void
language plpgsql
immutable
as $$
begin
  if not (p_data ? p_key) then
    return;
  end if;

  if jsonb_typeof(p_data -> p_key) <> 'string' then
    raise exception 'Setting % must be text', p_key;
  end if;

  if char_length(p_data ->> p_key) > p_max_length then
    raise exception 'Setting % is too long', p_key;
  end if;
end;
$$;

create or replace function public.validate_game_settings(p_data jsonb)
returns void
language plpgsql
immutable
as $$
declare
  v_flag text;
  v_flags jsonb;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Settings must be an object';
  end if;

  perform public.check_setting_int(p_data, 'brDefaultPlayers', 2, 100);
  perform public.check_setting_int(p_data, 'brMinPlayers', 2, 100);
  perform public.check_setting_int(p_data, 'brMaxPlayers', 2, 100);
  perform public.check_setting_int(p_data, 'brRounds', 1, 10);
  perform public.check_setting_int(p_data, 'brRoundSeconds', 10, 120);
  perform public.check_setting_int(p_data, 'duelDefaultSeconds', 30, 120);
  perform public.check_setting_int(p_data, 'dailyAttempts', 1, 5);
  perform public.check_setting_int(p_data, 'roomMinPlayers', 2, 8);
  perform public.check_setting_int(p_data, 'roomMaxPlayers', 2, 8);
  perform public.check_setting_int(p_data, 'roomRounds', 1, 10);
  perform public.check_setting_int(p_data, 'roomCodeLength', 4, 6);
  perform public.check_setting_int(p_data, 'roomIdleMinutes', 5, 240);
  perform public.check_setting_int(p_data, 'practiceDefaultSeconds', 15, 300);
  perform public.check_setting_int(p_data, 'practiceDefaultWords', 10, 200);
  perform public.check_setting_int(p_data, 'sparksPerRace', 0, 1000);
  perform public.check_setting_int(p_data, 'dailyDiamonds', 0, 1000);

  perform public.check_setting_bool(p_data, 'duelBotFallback');
  perform public.check_setting_bool(p_data, 'practiceCustomText');
  perform public.check_setting_bool(p_data, 'practiceCodeMode');
  perform public.check_setting_bool(p_data, 'googleAuthEnabled');
  perform public.check_setting_bool(p_data, 'emailAuthEnabled');
  perform public.check_setting_bool(p_data, 'requireEmailVerification');
  perform public.check_setting_bool(p_data, 'guestPracticeEnabled');
  perform public.check_setting_bool(p_data, 'guestDuelEnabled');
  perform public.check_setting_bool(p_data, 'maintenanceMode');
  perform public.check_setting_bool(p_data, 'blogEnabled');

  perform public.check_setting_enum(
    p_data,
    'dailyCategory',
    array['mixed', 'code', 'prose', 'science', 'history', 'quotes']
  );
  perform public.check_setting_enum(
    p_data,
    'roomDefaultVisibility',
    array['public', 'private']
  );
  perform public.check_setting_string(p_data, 'maintenanceMessage', 200);

  if p_data ? 'flags' then
    v_flags := p_data -> 'flags';
    if jsonb_typeof(v_flags) <> 'object' then
      raise exception 'flags must be an object';
    end if;

    foreach v_flag in array array[
      'arena', 'rooms', 'store', 'ranked', 'duel', 'daily', 'practice', 'blog'
    ] loop
      if v_flags ? v_flag and jsonb_typeof(v_flags -> v_flag) <> 'boolean' then
        raise exception 'Flag % must be true or false', v_flag;
      end if;
    end loop;
  end if;

  if (p_data ? 'brDefaultPlayers')
     and (p_data ? 'brMinPlayers')
     and (p_data ? 'brMaxPlayers') then
    if (p_data ->> 'brDefaultPlayers')::int < (p_data ->> 'brMinPlayers')::int
       or (p_data ->> 'brDefaultPlayers')::int > (p_data ->> 'brMaxPlayers')::int then
      raise exception 'BR default players must sit inside the min/max range';
    end if;

    if (p_data ->> 'brMinPlayers')::int > (p_data ->> 'brMaxPlayers')::int then
      raise exception 'BR min players cannot exceed max players';
    end if;
  end if;

  if (p_data ? 'roomMinPlayers') and (p_data ? 'roomMaxPlayers') then
    if (p_data ->> 'roomMinPlayers')::int > (p_data ->> 'roomMaxPlayers')::int then
      raise exception 'Room min players cannot exceed max players';
    end if;
  end if;
end;
$$;

revoke all on function public.validate_game_settings(jsonb) from public;

create table if not exists public.game_settings (
  id boolean primary key default true check (id),
  data jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.game_settings (id, data)
values (true, $json${
  "brDefaultPlayers": 5,
  "brMinPlayers": 2,
  "brMaxPlayers": 100,
  "brRounds": 3,
  "brRoundSeconds": 30,
  "duelDefaultSeconds": 60,
  "duelBotFallback": true,
  "dailyAttempts": 3,
  "dailyCategory": "mixed",
  "roomMinPlayers": 2,
  "roomMaxPlayers": 8,
  "roomRounds": 3,
  "roomDefaultVisibility": "public",
  "roomCodeLength": 6,
  "roomIdleMinutes": 30,
  "practiceDefaultSeconds": 60,
  "practiceDefaultWords": 25,
  "practiceCustomText": true,
  "practiceCodeMode": true,
  "googleAuthEnabled": true,
  "emailAuthEnabled": true,
  "requireEmailVerification": true,
  "guestPracticeEnabled": true,
  "guestDuelEnabled": true,
  "maintenanceMode": false,
  "blogEnabled": true,
  "sparksPerRace": 12,
  "dailyDiamonds": 2,
  "maintenanceMessage": "Keystorm is getting a quick tune-up. Back in a few minutes.",
  "flags": {
    "arena": true,
    "rooms": true,
    "store": false,
    "ranked": false,
    "duel": true,
    "daily": true,
    "practice": true,
    "blog": true
  }
}$json$::jsonb)
on conflict (id) do nothing;

alter table public.game_settings enable row level security;
revoke all on public.game_settings from anon, authenticated;

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor uuid references auth.users(id) on delete set null,
  key text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_log_created_idx
  on public.admin_audit_log (created_at desc);

alter table public.admin_audit_log enable row level security;

drop policy if exists "Owners can read the audit log" on public.admin_audit_log;
create policy "Owners can read the audit log"
  on public.admin_audit_log for select to authenticated
  using (public.is_owner());

revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;

create or replace function public.get_game_settings()
returns jsonb
language sql
stable
security definer set search_path = public
as $$
  select coalesce(
    (select data from public.game_settings where id = true),
    '{}'::jsonb
  );
$$;

revoke all on function public.get_game_settings() from public;
grant execute on function public.get_game_settings() to anon, authenticated;

create or replace function public.update_game_settings(p_data jsonb)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_before jsonb;
  v_after jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if not public.is_owner() then
    raise exception 'Only the owner can change settings';
  end if;

  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Settings must be an object';
  end if;

  select data into v_before
  from public.game_settings
  where id = true
  for update;

  v_after := coalesce(v_before, '{}'::jsonb) || p_data;

  if p_data ? 'flags' and jsonb_typeof(p_data -> 'flags') = 'object' then
    v_after := jsonb_set(
      v_after,
      '{flags}',
      coalesce(v_before -> 'flags', '{}'::jsonb) || (p_data -> 'flags')
    );
  end if;

  perform public.validate_game_settings(v_after);

  insert into public.game_settings (id, data, updated_by, updated_at)
  values (true, v_after, v_user, now())
  on conflict (id) do update
    set data = excluded.data,
        updated_by = excluded.updated_by,
        updated_at = now();

  insert into public.admin_audit_log (actor, key, before, after)
  values (v_user, 'game_settings', v_before, v_after);

  return v_after;
end;
$$;

revoke all on function public.update_game_settings(jsonb) from public;
grant execute on function public.update_game_settings(jsonb) to authenticated;

create or replace function public.list_admin_audit_log(p_limit integer default 20)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 100);
begin
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(l) order by l.created_at desc)
    from (
      select id, actor, key, before, after, created_at
      from public.admin_audit_log
      order by created_at desc
      limit v_limit
    ) l
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.list_admin_audit_log(integer) from public;
grant execute on function public.list_admin_audit_log(integer) to authenticated;

notify pgrst, 'reload schema';
