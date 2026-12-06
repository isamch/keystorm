-- Keystorm — live opponent progress for 1v1 duels.
--
-- Each racer reports their typed position a few times a second. The opponent
-- reads it back through get_duel / find_duel and drives the ghost from the real
-- position instead of a pre-race WPM estimate. Progress is best-effort: a
-- missed tick is corrected by the next poll, and the result is still decided
-- only by submit_duel_result / finalize_duel.

alter table public.duel_matches
  add column if not exists host_progress integer not null default 0,
  add column if not exists guest_progress integer not null default 0,
  add column if not exists host_progress_wpm integer not null default 0,
  add column if not exists guest_progress_wpm integer not null default 0,
  add column if not exists host_progress_at timestamptz,
  add column if not exists guest_progress_at timestamptz;

create or replace function public.update_duel_progress(
  p_match_id uuid,
  p_index integer,
  p_wpm integer
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.duel_matches%rowtype;
  v_chars integer;
  v_index integer;
  v_wpm integer;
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

  -- Only track progress while the shared clock is actually running.
  if v_match.status <> 'live'
     or v_match.starts_at is null
     or now() < v_match.starts_at
     or v_match.ends_at is null
     or now() > v_match.ends_at + interval '5 seconds' then
    return;
  end if;

  select chars into v_chars from public.texts where id = v_match.text_id;
  v_index := greatest(0, least(coalesce(p_index, 0), coalesce(v_chars, 0)));
  v_wpm := greatest(0, least(coalesce(p_wpm, 0), 400));

  if v_user = v_match.host_id then
    update public.duel_matches
    set host_progress = v_index,
        host_progress_wpm = v_wpm,
        host_progress_at = now()
    where id = p_match_id;
  else
    update public.duel_matches
    set guest_progress = v_index,
        guest_progress_wpm = v_wpm,
        guest_progress_at = now()
    where id = p_match_id;
  end if;
end;
$$;

revoke all on function public.update_duel_progress(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.update_duel_progress(uuid, integer, integer) to authenticated;

-- Rebuild the payload with the caller-relative progress snapshots.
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
  v_me_progress integer;
  v_me_progress_wpm integer;
  v_me_progress_at timestamptz;
  v_opp_progress integer;
  v_opp_progress_wpm integer;
  v_opp_progress_at timestamptz;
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
    v_me_progress := v_match.host_progress;
    v_me_progress_wpm := v_match.host_progress_wpm;
    v_me_progress_at := v_match.host_progress_at;
    v_opp := v_guest;
    v_opp_rating := v_guest_rating;
    v_opp_result := v_guest_result;
    v_opp_has := v_guest_has;
    v_opp_progress := v_match.guest_progress;
    v_opp_progress_wpm := v_match.guest_progress_wpm;
    v_opp_progress_at := v_match.guest_progress_at;
  else
    v_me := v_guest;
    v_me_rating := v_guest_rating;
    v_my_result := v_guest_result;
    v_my_has := v_guest_has;
    v_me_progress := v_match.guest_progress;
    v_me_progress_wpm := v_match.guest_progress_wpm;
    v_me_progress_at := v_match.guest_progress_at;
    v_opp := v_host;
    v_opp_rating := v_host_rating;
    v_opp_result := v_host_result;
    v_opp_has := v_host_has;
    v_opp_progress := v_match.host_progress;
    v_opp_progress_wpm := v_match.host_progress_wpm;
    v_opp_progress_at := v_match.host_progress_at;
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
    'myProgress', case
      when v_me_progress_at is null then null
      else jsonb_build_object(
        'index', v_me_progress,
        'wpm', v_me_progress_wpm,
        'at', v_me_progress_at
      )
    end,
    'opponentProgress', case
      when v_opp_progress_at is null then null
      else jsonb_build_object(
        'index', v_opp_progress,
        'wpm', v_opp_progress_wpm,
        'at', v_opp_progress_at
      )
    end,
    'myRunId', case when v_my_has then v_my_result.run_id else null end
  );
end;
$$;

revoke all on function public.duel_match_payload(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
