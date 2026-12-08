-- Keystorm — real admin backend for users, rooms, and audit.
--
-- The admin console previously edited localStorage lists. These RPCs make the
-- users table, room closure, and audit trail server-backed. Writes are checked
-- with is_owner() (owner/admin) and recorded in admin_audit_log.

alter table public.profiles
  add column if not exists status text not null default 'active';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_status_check' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_status_check check (status in ('active', 'pending', 'suspended'));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_users(
  p_search text default null,
  p_limit integer default 100
)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 100), 500));
  v_search text := nullif(trim(coalesce(p_search, '')), '');
begin
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.joined_at desc)
    from (
      select
        p.id,
        p.display_name as name,
        p.handle,
        coalesce(u.email, '') as email,
        coalesce(u.raw_app_meta_data ->> 'provider', 'email') as provider,
        p.role,
        p.status,
        (extract(epoch from p.created_at) * 1000)::bigint as joined_at,
        (extract(epoch from coalesce(lb.last_run_at, p.created_at)) * 1000)::bigint as last_seen,
        coalesce(lb.races, 0) as races,
        coalesce(lb.best_wpm, 0) as wpm,
        p.country,
        p.country as flag
      from public.profiles p
      left join auth.users u on u.id = p.id
      left join public.player_leaderboard lb on lb.id = p.id
      where v_search is null
        or p.handle ilike '%' || v_search || '%'
        or p.display_name ilike '%' || v_search || '%'
        or coalesce(u.email, '') ilike '%' || v_search || '%'
      order by p.created_at desc
      limit v_limit
    ) x
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.admin_list_users(text, integer) from public, anon, authenticated;
grant execute on function public.admin_list_users(text, integer) to authenticated;

create or replace function public.admin_set_user_role(p_user_id uuid, p_role text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_target public.profiles%rowtype;
  v_before jsonb;
  v_after jsonb;
begin
  if v_actor is null then
    raise exception 'Not authenticated';
  end if;
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;
  if p_role not in ('owner', 'admin', 'player') then
    raise exception 'Invalid role';
  end if;

  select * into v_target from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User not found';
  end if;
  if v_target.role = 'owner' and p_role <> 'owner' then
    raise exception 'The platform owner cannot be demoted';
  end if;
  if v_target.role <> 'owner' and p_role = 'owner' then
    raise exception 'Ownership transfer is not available';
  end if;

  v_before := jsonb_build_object('role', v_target.role, 'handle', v_target.handle);
  v_after := jsonb_build_object('role', p_role, 'handle', v_target.handle);

  update public.profiles
  set role = p_role, updated_at = now()
  where id = p_user_id;

  insert into public.admin_audit_log (actor, key, before, after)
  values (v_actor, 'user.role', v_before, v_after);

  return v_after;
end;
$$;

revoke all on function public.admin_set_user_role(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_set_user_role(uuid, text) to authenticated;

create or replace function public.admin_set_user_status(p_user_id uuid, p_status text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_target public.profiles%rowtype;
  v_before jsonb;
  v_after jsonb;
begin
  if v_actor is null then
    raise exception 'Not authenticated';
  end if;
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;
  if p_status not in ('active', 'pending', 'suspended') then
    raise exception 'Invalid status';
  end if;

  select * into v_target from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User not found';
  end if;
  if v_target.role = 'owner' and p_status = 'suspended' then
    raise exception 'The platform owner cannot be suspended';
  end if;

  v_before := jsonb_build_object('status', v_target.status, 'handle', v_target.handle);
  v_after := jsonb_build_object('status', p_status, 'handle', v_target.handle);

  update public.profiles
  set status = p_status, updated_at = now()
  where id = p_user_id;

  insert into public.admin_audit_log (actor, key, before, after)
  values (v_actor, 'user.status', v_before, v_after);

  return v_after;
end;
$$;

revoke all on function public.admin_set_user_status(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_set_user_status(uuid, text) to authenticated;

create or replace function public.admin_remove_user(p_user_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_target public.profiles%rowtype;
  v_email text;
begin
  if v_actor is null then
    raise exception 'Not authenticated';
  end if;
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;
  if p_user_id = v_actor then
    raise exception 'You cannot remove your own account';
  end if;

  select * into v_target from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User not found';
  end if;
  if v_target.role = 'owner' then
    raise exception 'The platform owner cannot be removed';
  end if;

  select email into v_email from auth.users where id = p_user_id;

  insert into public.admin_audit_log (actor, key, before, after)
  values (
    v_actor,
    'user.removed',
    jsonb_build_object('handle', v_target.handle, 'email', coalesce(v_email, '')),
    null
  );

  -- Profiles / runs / entries cascade from auth.users.
  delete from auth.users where id = p_user_id;

  return jsonb_build_object('removed', true);
end;
$$;

revoke all on function public.admin_remove_user(uuid) from public, anon, authenticated;
grant execute on function public.admin_remove_user(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Rooms
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_rooms(p_limit integer default 50)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 200));
begin
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc)
    from (
      select
        r.id,
        r.code,
        r.visibility,
        h.handle as host_handle,
        r.max_players,
        r.rounds,
        r.category,
        r.status,
        (extract(epoch from r.created_at) * 1000)::bigint as created_at,
        coalesce((
          select jsonb_agg(jsonb_build_object(
            'handle', rp.handle,
            'flag', rp.flag,
            'ready', rp.ready,
            'host', rp.is_host
          ))
          from public.room_players rp
          where rp.room_id = r.id
        ), '[]'::jsonb) as players
      from public.rooms r
      join public.profiles h on h.id = r.host_id
      order by r.created_at desc
      limit v_limit
    ) x
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.admin_list_rooms(integer) from public, anon, authenticated;
grant execute on function public.admin_list_rooms(integer) to authenticated;

create or replace function public.admin_close_room(p_room_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_room public.rooms%rowtype;
begin
  if v_actor is null then
    raise exception 'Not authenticated';
  end if;
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then
    raise exception 'Room not found';
  end if;

  update public.rooms
  set status = 'finished', finished_at = now()
  where id = p_room_id;

  insert into public.admin_audit_log (actor, key, before, after)
  values (
    v_actor,
    'room.closed',
    jsonb_build_object('code', v_room.code, 'status', v_room.status),
    jsonb_build_object('code', v_room.code, 'status', 'finished')
  );

  return jsonb_build_object('closed', true);
end;
$$;

revoke all on function public.admin_close_room(uuid) from public, anon, authenticated;
grant execute on function public.admin_close_room(uuid) to authenticated;

notify pgrst, 'reload schema';
