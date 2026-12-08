-- Ranked duels: an explicit rated/casual queue with rating-based pairing.
--
-- `duel_matches.rated` already existed and `finalize_duel` already applied Elo
-- when both players finished, but every queue was rated by default and the
-- lobby had no way to ask for a casual race. This version lets the caller pick
-- the queue, keeps ranked and casual rooms apart, and pairs ranked players
-- with the closest available rating instead of the oldest waiting room.

drop function if exists public.find_duel(integer, text, text);

create or replace function public.find_duel(
  p_duration integer default 60,
  p_lang text default 'en',
  p_category text default null,
  p_rated boolean default true
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.duel_matches%rowtype;
  v_text jsonb;
  v_text_id uuid;
  v_code text;
  v_i integer;
  v_my_rating integer := 1000;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if p_duration is null or p_duration not in (30, 60, 120) then
    raise exception 'Invalid duel duration';
  end if;

  if p_lang is null or p_lang not in ('en', 'ar', 'fr', 'arabizi', 'es', 'zgh') then
    p_lang := 'en';
  end if;

  p_rated := coalesce(p_rated, true);

  if p_rated then
    select 1000 + coalesce(sum(rating_delta), 0)
      into v_my_rating
    from public.runs
    where user_id = v_user;
  end if;

  -- Drop abandoned waiting rooms so the lobby does not fill with ghosts.
  update public.duel_matches
  set status = 'cancelled', finished_at = now()
  where status = 'waiting'
    and created_at < now() - interval '2 minutes';

  -- If the caller is already racing, return that match instead of starting a
  -- second one. A match whose clock has run out is finalized first.
  select * into v_match
  from public.duel_matches
  where status = 'live'
    and (host_id = v_user or guest_id = v_user)
  order by created_at desc
  limit 1;

  if found then
    if now() < coalesce(v_match.ends_at, now()) + interval '10 seconds' then
      return public.duel_match_payload(v_match.id);
    end if;
    perform public.finalize_duel(v_match.id);
  end if;

  -- Reuse the caller's own waiting room so a refresh does not create ghosts.
  select * into v_match
  from public.duel_matches
  where status = 'waiting'
    and host_id = v_user
    and duration = p_duration
    and lang = p_lang
    and rated = p_rated
    and created_at > now() - interval '2 minutes'
  order by created_at desc
  limit 1;

  if found then
    return public.duel_match_payload(v_match.id);
  end if;

  -- A waiting room with different settings is stale for this search.
  update public.duel_matches
  set status = 'cancelled', finished_at = now()
  where status = 'waiting'
    and host_id = v_user
    and (duration <> p_duration or lang <> p_lang or rated <> p_rated);

  -- Ranked queues prefer the nearest rating; casual queues stay first-come.
  select m.* into v_match
  from public.duel_matches m
  where m.status = 'waiting'
    and m.duration = p_duration
    and m.lang = p_lang
    and m.rated = p_rated
    and m.host_id <> v_user
    and m.guest_id is null
    and m.created_at > now() - interval '2 minutes'
  order by
    case
      when p_rated then abs((
        1000 + coalesce((
          select sum(r.rating_delta)
          from public.runs r
          where r.user_id = m.host_id
        ), 0)
      ) - v_my_rating)
      else 0
    end,
    m.created_at
  limit 1
  for update skip locked;

  if found then
    update public.duel_matches
    set guest_id = v_user,
        status = 'live',
        starts_at = now() + interval '3 seconds',
        ends_at = now() + interval '3 seconds' + (v_match.duration || ' seconds')::interval
    where id = v_match.id
    returning * into v_match;

    return public.duel_match_payload(v_match.id);
  end if;

  v_text := public.get_race_text('duel', p_lang, p_category, 1, 5, null);
  v_text_id := (v_text ->> 'id')::uuid;

  for v_i in 1..20 loop
    v_code := lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
    begin
      insert into public.duel_matches (code, host_id, text_id, lang, category, duration, status, rated)
      values (v_code, v_user, v_text_id, p_lang, p_category, p_duration, 'waiting', p_rated)
      returning * into v_match;
      exit;
    exception
      when unique_violation then
        v_match := null;
    end;
  end loop;

  if v_match is null then
    raise exception 'Could not create a duel right now';
  end if;

  return public.duel_match_payload(v_match.id);
end;
$$;

revoke all on function public.find_duel(integer, text, text, boolean) from public, anon, authenticated;
grant execute on function public.find_duel(integer, text, text, boolean) to authenticated;

notify pgrst, 'reload schema';
