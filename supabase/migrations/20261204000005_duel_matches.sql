-- Keystorm — server-authoritative 1v1 duels.
--
-- A duel is a short-lived match with one shared text. The server picks the
-- text, owns the start and end clocks, records both results, decides the
-- winner, and applies Elo only when both players finished the text.
--
-- The browser still renders the race and submits its own keystroke summary;
-- it never decides who won or how much rating changed.

create table if not exists public.duel_matches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9]{6}$'),
  host_id uuid not null references public.profiles(id) on delete cascade,
  guest_id uuid references public.profiles(id) on delete set null,
  text_id uuid not null references public.texts(id),
  lang text not null default 'en' check (lang in ('en', 'ar', 'fr', 'arabizi', 'es', 'zgh')),
  category text check (category is null or category in ('common', 'prose', 'code', 'science', 'history', 'quotes')),
  duration integer not null check (duration in (30, 60, 120)),
  status text not null default 'waiting' check (status in ('waiting', 'live', 'finished', 'cancelled')),
  rated boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  winner_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists public.duel_results (
  match_id uuid not null references public.duel_matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  run_id uuid not null default gen_random_uuid(),
  wpm integer not null check (wpm between 0 and 400),
  net_cpm integer not null check (net_cpm between 0 and 2000),
  raw_cpm integer not null check (raw_cpm between 0 and 2400),
  accuracy numeric(5, 2) not null check (accuracy between 0 and 100),
  consistency integer not null default 0 check (consistency between 0 and 100),
  seconds integer not null check (seconds between 0 and 600),
  finished boolean not null default false,
  submitted_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

create index if not exists duel_matches_waiting_idx
  on public.duel_matches (status, duration, lang, created_at)
  where status = 'waiting';
create index if not exists duel_matches_host_idx
  on public.duel_matches (host_id, created_at desc);
create index if not exists duel_matches_guest_idx
  on public.duel_matches (guest_id, created_at desc);
create index if not exists duel_results_match_idx
  on public.duel_results (match_id);

alter table public.duel_matches enable row level security;
alter table public.duel_results enable row level security;

revoke all on public.duel_matches from anon, authenticated;
revoke all on public.duel_results from anon, authenticated;

create or replace function public.duel_rating_delta(
  p_rating numeric,
  p_opponent_rating numeric,
  p_score numeric
)
returns integer
language sql
immutable
as $$
  select round(24 * (p_score - (1.0 / (1.0 + power(10, (p_opponent_rating - p_rating) / 400.0)))))::int;
$$;

revoke all on function public.duel_rating_delta(numeric, numeric, numeric) from public, anon, authenticated;

create or replace function public.duel_match_payload(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.duel_matches%rowtype;
  v_text public.texts%rowtype;
  v_host public.profiles%rowtype;
  v_guest public.profiles%rowtype;
  v_host_result public.duel_results%rowtype;
  v_guest_result public.duel_results%rowtype;
  v_host_has boolean := false;
  v_guest_has boolean := false;
  v_my_result public.duel_results%rowtype;
  v_my_has boolean := false;
  v_opp_result public.duel_results%rowtype;
  v_opp_has boolean := false;
  v_me public.profiles%rowtype;
  v_opp public.profiles%rowtype;
  v_host_rating integer;
  v_guest_rating integer;
  v_me_rating integer;
  v_opp_rating integer;
begin
  select * into v_match from public.duel_matches where id = p_match_id;
  if not found then
    raise exception 'Duel not found';
  end if;

  if v_user is null or (v_match.host_id is distinct from v_user and v_match.guest_id is distinct from v_user) then
    raise exception 'Not a participant';
  end if;

  select * into v_text from public.texts where id = v_match.text_id;
  select * into v_host from public.profiles where id = v_match.host_id;
  if v_match.guest_id is not null then
    select * into v_guest from public.profiles where id = v_match.guest_id;
  end if;

  select * into v_host_result
  from public.duel_results
  where match_id = p_match_id and user_id = v_match.host_id;
  v_host_has := found;

  if v_match.guest_id is not null then
    select * into v_guest_result
    from public.duel_results
    where match_id = p_match_id and user_id = v_match.guest_id;
    v_guest_has := found;
  end if;

  select 1000 + coalesce(sum(rating_delta), 0)
    into v_host_rating
  from public.runs
  where user_id = v_match.host_id;

  if v_match.guest_id is not null then
    select 1000 + coalesce(sum(rating_delta), 0)
      into v_guest_rating
    from public.runs
    where user_id = v_match.guest_id;
  end if;

  if v_user = v_match.host_id then
    v_me := v_host;
    v_me_rating := v_host_rating;
    v_my_result := v_host_result;
    v_my_has := v_host_has;
    v_opp := v_guest;
    v_opp_rating := v_guest_rating;
    v_opp_result := v_guest_result;
    v_opp_has := v_guest_has;
  else
    v_me := v_guest;
    v_me_rating := v_guest_rating;
    v_my_result := v_guest_result;
    v_my_has := v_guest_has;
    v_opp := v_host;
    v_opp_rating := v_host_rating;
    v_opp_result := v_host_result;
    v_opp_has := v_host_has;
  end if;

  return jsonb_build_object(
    'id', v_match.id,
    'code', v_match.code,
    'status', v_match.status,
    'duration', v_match.duration,
    'lang', v_match.lang,
    'category', v_match.category,
    'rated', v_match.rated,
    'startsAt', v_match.starts_at,
    'endsAt', v_match.ends_at,
    'serverNow', now(),
    'createdAt', v_match.created_at,
    'finishedAt', v_match.finished_at,
    'winnerId', v_match.winner_id,
    'role', case when v_user = v_match.host_id then 'host' else 'guest' end,
    'text', public.text_payload(v_text),
    'me', jsonb_build_object(
      'id', v_me.id,
      'handle', v_me.handle,
      'country', v_me.country,
      'rating', v_me_rating
    ),
    'opponent', case
      when v_opp.id is null then null
      else jsonb_build_object(
        'id', v_opp.id,
        'handle', v_opp.handle,
        'country', v_opp.country,
        'rating', v_opp_rating
      )
    end,
    'hostResult', case
      when v_host_has then jsonb_build_object(
        'wpm', v_host_result.wpm,
        'accuracy', v_host_result.accuracy,
        'seconds', v_host_result.seconds,
        'netCpm', v_host_result.net_cpm,
        'rawCpm', v_host_result.raw_cpm,
        'consistency', v_host_result.consistency,
        'finished', v_host_result.finished
      )
      else null
    end,
    'guestResult', case
      when v_guest_has then jsonb_build_object(
        'wpm', v_guest_result.wpm,
        'accuracy', v_guest_result.accuracy,
        'seconds', v_guest_result.seconds,
        'netCpm', v_guest_result.net_cpm,
        'rawCpm', v_guest_result.raw_cpm,
        'consistency', v_guest_result.consistency,
        'finished', v_guest_result.finished
      )
      else null
    end,
    'myResult', case
      when v_my_has then jsonb_build_object(
        'wpm', v_my_result.wpm,
        'accuracy', v_my_result.accuracy,
        'seconds', v_my_result.seconds,
        'netCpm', v_my_result.net_cpm,
        'rawCpm', v_my_result.raw_cpm,
        'consistency', v_my_result.consistency,
        'finished', v_my_result.finished,
        'runId', v_my_result.run_id,
        'ratingDelta', coalesce((
          select rating_delta from public.runs
          where run_id = v_my_result.run_id and user_id = v_user
        ), 0)
      )
      else null
    end,
    'opponentResult', case
      when v_opp_has then jsonb_build_object(
        'wpm', v_opp_result.wpm,
        'accuracy', v_opp_result.accuracy,
        'seconds', v_opp_result.seconds,
        'netCpm', v_opp_result.net_cpm,
        'rawCpm', v_opp_result.raw_cpm,
        'consistency', v_opp_result.consistency,
        'finished', v_opp_result.finished
      )
      else null
    end,
    'myRunId', case when v_my_has then v_my_result.run_id else null end
  );
end;
$$;

revoke all on function public.duel_match_payload(uuid) from public, anon, authenticated;

create or replace function public.finalize_duel(p_match_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_match public.duel_matches%rowtype;
  v_host_result public.duel_results%rowtype;
  v_guest_result public.duel_results%rowtype;
  v_host_has boolean := false;
  v_guest_has boolean := false;
  v_winner uuid;
  v_rated boolean := false;
  v_host_delta integer := 0;
  v_guest_delta integer := 0;
  v_host_rating numeric;
  v_guest_rating numeric;
  v_host_score numeric;
begin
  select * into v_match from public.duel_matches where id = p_match_id for update;
  if not found or v_match.status <> 'live' then
    return;
  end if;

  select * into v_host_result
  from public.duel_results
  where match_id = p_match_id and user_id = v_match.host_id;
  v_host_has := found;

  if v_match.guest_id is not null then
    select * into v_guest_result
    from public.duel_results
    where match_id = p_match_id and user_id = v_match.guest_id;
    v_guest_has := found;
  end if;

  if not v_host_has and not v_guest_has then
    if now() >= v_match.ends_at + interval '2 seconds' then
      update public.duel_matches
      set status = 'cancelled', finished_at = now()
      where id = p_match_id;
    end if;
    return;
  end if;

  -- Wait for the second result until the clock runs out.
  if not (v_host_has and v_guest_has) and now() < v_match.ends_at + interval '2 seconds' then
    return;
  end if;

  if v_host_has and v_guest_has then
    if v_host_result.finished and not v_guest_result.finished then
      v_winner := v_match.host_id;
    elsif v_guest_result.finished and not v_host_result.finished then
      v_winner := v_match.guest_id;
    elsif v_host_result.wpm > v_guest_result.wpm then
      v_winner := v_match.host_id;
    elsif v_guest_result.wpm > v_host_result.wpm then
      v_winner := v_match.guest_id;
    elsif v_host_result.accuracy > v_guest_result.accuracy then
      v_winner := v_match.host_id;
    elsif v_guest_result.accuracy > v_host_result.accuracy then
      v_winner := v_match.guest_id;
    elsif v_host_result.submitted_at <= v_guest_result.submitted_at then
      v_winner := v_match.host_id;
    else
      v_winner := v_match.guest_id;
    end if;

    -- Elo only when both players actually finished the text. A no-show or a
    -- forfeit can still produce a winner, but it must not move the ladder.
    v_rated := v_match.rated
      and v_match.guest_id is not null
      and v_host_result.finished
      and v_guest_result.finished;
  elsif v_host_has then
    v_winner := v_match.host_id;
  else
    v_winner := v_match.guest_id;
  end if;

  if v_rated then
    select 1000 + coalesce(sum(rating_delta), 0)
      into v_host_rating
    from public.runs
    where user_id = v_match.host_id;

    select 1000 + coalesce(sum(rating_delta), 0)
      into v_guest_rating
    from public.runs
    where user_id = v_match.guest_id;

    v_host_score := case when v_winner = v_match.host_id then 1 else 0 end;
    v_host_delta := public.duel_rating_delta(v_host_rating, v_guest_rating, v_host_score);
    v_guest_delta := -v_host_delta;
  end if;

  update public.runs
  set outcome = case when user_id = v_winner then 'win' else 'loss' end,
      rating_delta = case when user_id = v_match.host_id then v_host_delta else v_guest_delta end,
      rated = v_rated
  where user_id in (v_match.host_id, v_match.guest_id)
    and run_id in (v_host_result.run_id, v_guest_result.run_id);

  update public.duel_matches
  set status = 'finished',
      winner_id = v_winner,
      rated = v_rated,
      finished_at = now()
  where id = p_match_id;
end;
$$;

revoke all on function public.finalize_duel(uuid) from public, anon, authenticated;

create or replace function public.find_duel(
  p_duration integer default 60,
  p_lang text default 'en',
  p_category text default null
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
    and (duration <> p_duration or lang <> p_lang);

  select * into v_match
  from public.duel_matches
  where status = 'waiting'
    and duration = p_duration
    and lang = p_lang
    and host_id <> v_user
    and guest_id is null
    and created_at > now() - interval '2 minutes'
  order by created_at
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
      insert into public.duel_matches (code, host_id, text_id, lang, category, duration, status)
      values (v_code, v_user, v_text_id, p_lang, p_category, p_duration, 'waiting')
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

revoke all on function public.find_duel(integer, text, text) from public, anon, authenticated;
grant execute on function public.find_duel(integer, text, text) to authenticated;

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

  if v_match.host_id = v_user or v_match.guest_id = v_user then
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

create or replace function public.get_duel(p_match_id uuid)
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

  select * into v_match from public.duel_matches where id = p_match_id;
  if not found then
    raise exception 'Duel not found';
  end if;

  if v_match.host_id is distinct from v_user and v_match.guest_id is distinct from v_user then
    raise exception 'Not a participant';
  end if;

  if v_match.status = 'live' then
    perform public.finalize_duel(p_match_id);
  end if;

  return public.duel_match_payload(p_match_id);
end;
$$;

revoke all on function public.get_duel(uuid) from public, anon, authenticated;
grant execute on function public.get_duel(uuid) to authenticated;

create or replace function public.submit_duel_result(
  p_match_id uuid,
  p_wpm integer,
  p_net_cpm integer,
  p_raw_cpm integer,
  p_accuracy numeric,
  p_consistency integer,
  p_seconds integer
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.duel_matches%rowtype;
  v_text public.texts%rowtype;
  v_run_id uuid := gen_random_uuid();
  v_finished boolean;
  v_opponent_handle text;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_match from public.duel_matches where id = p_match_id for update;
  if not found then
    raise exception 'Duel not found';
  end if;

  if v_match.host_id is distinct from v_user and v_match.guest_id is distinct from v_user then
    raise exception 'Not a participant';
  end if;

  if v_match.status = 'finished' or v_match.status = 'cancelled' then
    return public.duel_match_payload(p_match_id);
  end if;

  if v_match.status <> 'live' then
    raise exception 'Duel is not live';
  end if;

  if v_match.starts_at is not null and now() < v_match.starts_at - interval '1 second' then
    raise exception 'Duel has not started';
  end if;

  if now() > v_match.ends_at + interval '5 seconds' then
    perform public.finalize_duel(p_match_id);
    return public.duel_match_payload(p_match_id);
  end if;

  -- A retry must not overwrite the first result or re-validate stale stats.
  if exists (
    select 1 from public.duel_results
    where match_id = p_match_id and user_id = v_user
  ) then
    return public.duel_match_payload(p_match_id);
  end if;

  if p_wpm is null or p_net_cpm is null or p_raw_cpm is null
     or p_accuracy is null or p_consistency is null or p_seconds is null then
    raise exception 'Missing run stats';
  end if;

  select * into v_text from public.texts where id = v_match.text_id;

  if p_wpm < 0 or p_wpm > 400
     or p_net_cpm < 0 or p_net_cpm > 2000
     or p_raw_cpm < 0 or p_raw_cpm > 2400
     or p_raw_cpm < p_net_cpm
     or abs(p_net_cpm - (p_wpm * 5)) > 10
     or p_accuracy < 0 or p_accuracy > 100
     or p_consistency < 0 or p_consistency > 100
     or p_seconds < 0 or p_seconds > v_match.duration + 1
     or (p_net_cpm * p_seconds / 60.0) > v_text.chars + 15 then
    raise exception 'Invalid run stats';
  end if;

  insert into public.duel_results (
    match_id, user_id, run_id, wpm, net_cpm, raw_cpm, accuracy, consistency, seconds, finished
  )
  values (
    p_match_id, v_user, v_run_id, p_wpm, p_net_cpm, p_raw_cpm, p_accuracy, p_consistency, p_seconds,
    (p_accuracy >= 80 and (p_net_cpm * p_seconds / 60.0) >= v_text.chars)
  )
  on conflict (match_id, user_id) do nothing;

  if not found then
    return public.duel_match_payload(p_match_id);
  end if;

  select handle into v_opponent_handle
  from public.profiles
  where id = case when v_user = v_match.host_id then v_match.guest_id else v_match.host_id end;

  insert into public.runs (
    run_id, user_id, mode, wpm, net_cpm, raw_cpm, accuracy, consistency,
    seconds, outcome, opponent, rating_delta, rated
  )
  values (
    v_run_id, v_user, 'duel', p_wpm, p_net_cpm, p_raw_cpm, p_accuracy,
    p_consistency, p_seconds, null, v_opponent_handle, 0, false
  )
  on conflict (user_id, run_id) do nothing;

  perform public.finalize_duel(p_match_id);

  return public.duel_match_payload(p_match_id);
end;
$$;

revoke all on function public.submit_duel_result(uuid, integer, integer, integer, numeric, integer, integer) from public, anon, authenticated;
grant execute on function public.submit_duel_result(uuid, integer, integer, integer, numeric, integer, integer) to authenticated;

create or replace function public.cancel_duel(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.duel_matches%rowtype;
  v_other uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_match from public.duel_matches where id = p_match_id for update;
  if not found then
    raise exception 'Duel not found';
  end if;

  if v_match.host_id is distinct from v_user and v_match.guest_id is distinct from v_user then
    raise exception 'Not a participant';
  end if;

  if v_match.status = 'finished' or v_match.status = 'cancelled' then
    return public.duel_match_payload(p_match_id);
  end if;

  if v_match.status = 'waiting' then
    update public.duel_matches
    set status = 'cancelled', finished_at = now()
    where id = p_match_id;
    return public.duel_match_payload(p_match_id);
  end if;

  -- A live forfeit: the other player wins, but the match does not move rating.
  v_other := case when v_user = v_match.host_id then v_match.guest_id else v_match.host_id end;

  update public.runs
  set outcome = case when user_id = v_other then 'win' else 'loss' end,
      rating_delta = 0,
      rated = false
  where user_id in (v_match.host_id, v_match.guest_id)
    and run_id in (select run_id from public.duel_results where match_id = p_match_id);

  update public.duel_matches
  set status = 'finished',
      winner_id = v_other,
      rated = false,
      finished_at = now()
  where id = p_match_id;

  return public.duel_match_payload(p_match_id);
end;
$$;

revoke all on function public.cancel_duel(uuid) from public, anon, authenticated;
grant execute on function public.cancel_duel(uuid) to authenticated;

create or replace function public.get_duel_identity()
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_rating integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_profile from public.profiles where id = v_user;
  if not found then
    raise exception 'Profile not found';
  end if;

  select 1000 + coalesce(sum(rating_delta), 0)
    into v_rating
  from public.runs
  where user_id = v_user;

  return jsonb_build_object(
    'id', v_profile.id,
    'handle', v_profile.handle,
    'country', v_profile.country,
    'rating', v_rating
  );
end;
$$;

revoke all on function public.get_duel_identity() from public, anon, authenticated;
grant execute on function public.get_duel_identity() to authenticated;

notify pgrst, 'reload schema';
