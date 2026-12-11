create or replace function public.create_duel_challenge(
  p_handle text,
  p_duration integer default 60,
  p_lang text default 'en'
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_target public.profiles%rowtype;
  v_host public.profiles%rowtype;
  v_match public.duel_matches%rowtype;
  v_text jsonb;
  v_text_id uuid;
  v_code text;
  v_clean text := trim(coalesce(p_handle, ''));
  v_i integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text || ':duel-challenge', 0));

  if v_clean = '' then
    raise exception 'Choose a player to challenge';
  end if;

  if p_duration is null or p_duration not in (30, 60, 120) then
    raise exception 'Invalid duel duration';
  end if;

  if p_lang is null or p_lang not in ('en', 'ar', 'fr', 'arabizi', 'es', 'zgh') then
    p_lang := 'en';
  end if;

  select * into v_host from public.profiles where id = v_user;
  if not found then
    raise exception 'Profile not found';
  end if;

  select * into v_target from public.profiles where lower(handle) = lower(v_clean);
  if not found then
    raise exception 'Player not found';
  end if;

  if v_target.id = v_user then
    raise exception 'You cannot challenge yourself';
  end if;

  select * into v_match
  from public.duel_matches
  where host_id = v_user
    and guest_id = v_target.id
    and status = 'waiting'
    and created_at > now() - interval '2 minutes'
  order by created_at desc
  limit 1;

  if found then
    return public.duel_match_payload(v_match.id);
  end if;

  if exists (
    select 1
    from public.duel_matches
    where host_id = v_user
      and created_at > now() - interval '15 seconds'
  ) then
    raise exception 'Wait a moment before sending another challenge';
  end if;

  update public.duel_matches
  set status = 'cancelled', finished_at = now()
  where host_id = v_user and status = 'waiting';

  v_text := public.get_race_text('duel', p_lang, null, 1, 5, null);
  v_text_id := (v_text ->> 'id')::uuid;

  for v_i in 1..20 loop
    v_code := lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
    begin
      insert into public.duel_matches (
        code, host_id, guest_id, text_id, lang, duration, status, rated
      )
      values (
        v_code, v_user, v_target.id, v_text_id, p_lang, p_duration, 'waiting', false
      )
      returning * into v_match;
      exit;
    exception
      when unique_violation then
        v_match := null;
    end;
  end loop;

  if v_match is null then
    raise exception 'Could not create a challenge right now';
  end if;

  insert into public.notifications (user_id, kind, title, body, href)
  values (
    v_target.id,
    'duel',
    format('@%s challenged you', v_host.handle),
    format('A %ss duel is ready. Tap to accept.', p_duration),
    '/play/duel?match=' || v_code
  );

  return public.duel_match_payload(v_match.id);
end;
$$;

revoke all on function public.create_duel_challenge(text, integer, text) from public, anon, authenticated;
grant execute on function public.create_duel_challenge(text, integer, text) to authenticated;

create or replace function public.join_duel(p_code text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.duel_matches%rowtype;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_match from public.duel_matches where code = p_code for update;
  if not found then
    raise exception 'Duel not found';
  end if;

  if v_match.host_id = v_user then
    return public.duel_match_payload(v_match.id);
  end if;

  if v_match.guest_id = v_user then
    if v_match.status = 'waiting' then
      if v_match.created_at < now() - interval '2 minutes' then
        update public.duel_matches
        set status = 'cancelled', finished_at = now()
        where id = v_match.id;
        raise exception 'Duel has expired';
      end if;

      update public.duel_matches
      set status = 'live',
          starts_at = now() + interval '3 seconds',
          ends_at = now() + interval '3 seconds' + (v_match.duration || ' seconds')::interval
      where id = v_match.id
      returning * into v_match;
    end if;

    return public.duel_match_payload(v_match.id);
  end if;

  if v_match.status <> 'waiting' or v_match.guest_id is not null then
    raise exception 'Duel is no longer open';
  end if;

  if v_match.created_at < now() - interval '2 minutes' then
    update public.duel_matches
    set status = 'cancelled', finished_at = now()
    where id = v_match.id;
    raise exception 'Duel has expired';
  end if;

  update public.duel_matches
  set guest_id = v_user,
      status = 'live',
      starts_at = now() + interval '3 seconds',
      ends_at = now() + interval '3 seconds' + (v_match.duration || ' seconds')::interval
  where id = v_match.id
  returning * into v_match;

  return public.duel_match_payload(v_match.id);
end;
$$;

revoke all on function public.join_duel(text) from public, anon, authenticated;
grant execute on function public.join_duel(text) to authenticated;
