-- Harden client-submitted competitive runs.
--
-- Daily runs must reference the pinned text for the current UTC day, and the
-- claimed raw character count must match that text. Daily runs are solo, so
-- outcome/opponent are always cleared. Existing daily outcomes are cleared so
-- achievement win counts only reflect real competitive wins.
--
-- Tournament submissions must match the tournament text in the same way. This
-- stops a client from claiming a high score for a text it never typed.

update public.runs
set outcome = null,
    opponent = null
where mode = 'daily'
  and (outcome is not null or opponent is not null);

create or replace function public.submit_daily_run(
  p_run_id uuid,
  p_text_id uuid,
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
  v_saved boolean := false;
  v_exists boolean := false;
  v_daily_runs integer;
  v_daily_attempt_cap constant integer := 3;
  v_text public.texts%rowtype;
  v_chars integer;
  v_tolerance numeric;
  v_raw_chars numeric;
  v_net_chars numeric;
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

  if p_text_id is null then
    raise exception 'Daily text is missing';
  end if;

  select t.* into v_text
  from public.daily_texts d
  join public.texts t on t.id = d.text_id
  where d.date = (now() at time zone 'utc')::date
    and d.text_id = p_text_id
    and t.status = 'published';

  if not found then
    raise exception 'Daily text does not match today';
  end if;

  v_chars := v_text.chars;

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

  v_tolerance := greatest(10, ceil(v_chars * 0.06));
  v_raw_chars := p_raw_cpm * (p_seconds / 60.0);
  v_net_chars := p_net_cpm * (p_seconds / 60.0);

  -- No human can clear the text faster than 400 WPM.
  if p_seconds + 0.25 < v_chars * 60.0 / 2000.0 then
    raise exception 'That run is faster than possible';
  end if;

  -- `raw_cpm` is total typed characters. A completed daily run must match the
  -- pinned text length, not a shorter or longer claim.
  if v_raw_chars < v_chars - v_tolerance
     or v_raw_chars > v_chars + v_tolerance
     or v_net_chars > v_chars + v_tolerance then
    raise exception 'Result does not match the daily text';
  end if;

  -- Serialize submissions per player so concurrent requests cannot bypass the
  -- three-attempt cap or both "insert" the same run id.
  perform pg_advisory_xact_lock(hashtextextended(v_user::text || ':daily', 0));

  if exists(
    select 1 from public.runs
    where user_id = v_user and run_id = p_run_id
  ) then
    return jsonb_build_object('saved', false, 'exists', true, 'ratingDelta', 0);
  end if;

  select count(*) into v_daily_runs
  from public.runs
  where user_id = v_user
    and mode = 'daily'
    and created_at >= date_trunc('day', now());

  if v_daily_runs >= v_daily_attempt_cap then
    raise exception 'Daily attempts used';
  end if;

  insert into public.runs (
    run_id, user_id, mode, wpm, net_cpm, raw_cpm, accuracy, consistency,
    seconds, outcome, opponent, rating_delta, rated
  )
  values (
    p_run_id, v_user, 'daily', p_wpm, p_net_cpm, p_raw_cpm, p_accuracy,
    p_consistency, p_seconds, null, null, 0, false
  )
  on conflict (user_id, run_id) do nothing;

  v_saved := found;

  return jsonb_build_object('saved', v_saved, 'exists', v_exists, 'ratingDelta', 0);
end;
$$;

revoke all on function public.submit_daily_run(uuid, uuid, integer, integer, integer, numeric, integer, integer) from public;
grant execute on function public.submit_daily_run(uuid, uuid, integer, integer, integer, numeric, integer, integer) to authenticated;

-- The old client-trusted path must not remain callable by players.
revoke all on function public.submit_run(uuid, text, integer, integer, integer, numeric, integer, integer, text, text, boolean) from public, anon, authenticated;

create or replace function public.submit_tournament_run(
  p_tournament_id uuid,
  p_wpm integer,
  p_net_cpm integer,
  p_raw_cpm integer,
  p_accuracy numeric,
  p_consistency integer,
  p_seconds integer,
  p_mistakes integer default 0
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_t public.tournaments%rowtype;
  v_entry public.tournament_entries%rowtype;
  v_text public.texts%rowtype;
  v_score integer := 0;
  v_chars integer;
  v_tolerance numeric;
  v_raw_chars numeric;
  v_net_chars numeric;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_t from public.tournaments where id = p_tournament_id for update;
  if not found then
    raise exception 'Tournament not found';
  end if;

  if v_t.cancelled_at is not null then
    raise exception 'Tournament was cancelled';
  end if;
  if v_t.settled_at is not null or now() >= v_t.ends_at then
    raise exception 'Tournament has ended';
  end if;
  if now() < v_t.starts_at then
    raise exception 'Tournament has not started';
  end if;

  select * into v_entry
  from public.tournament_entries
  where tournament_id = p_tournament_id and user_id = v_user
  for update;

  if not found then
    raise exception 'Join the tournament before submitting a run';
  end if;
  if v_entry.submitted_at is not null then
    raise exception 'Run already submitted';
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
     or p_seconds < 1 or p_seconds > 600
     or coalesce(p_mistakes, 0) < 0 or coalesce(p_mistakes, 0) > 10000 then
    raise exception 'Invalid run stats';
  end if;

  select * into v_text
  from public.texts
  where id = v_t.text_id and status = 'published';

  if not found then
    raise exception 'Tournament text not found';
  end if;

  v_chars := v_text.chars;
  v_tolerance := greatest(10, ceil(v_chars * 0.06));
  v_raw_chars := p_raw_cpm * (p_seconds / 60.0);
  v_net_chars := p_net_cpm * (p_seconds / 60.0);

  if p_seconds + 0.25 < v_chars * 60.0 / 2000.0 then
    raise exception 'That run is faster than possible';
  end if;

  if v_raw_chars < v_chars - v_tolerance
     or v_raw_chars > v_chars + v_tolerance
     or v_net_chars > v_chars + v_tolerance then
    raise exception 'Result does not match the tournament text';
  end if;

  v_score := round(p_net_cpm * (p_accuracy / 100.0))::int;

  update public.tournament_entries
  set wpm = p_wpm,
      net_cpm = p_net_cpm,
      raw_cpm = p_raw_cpm,
      accuracy = p_accuracy,
      consistency = p_consistency,
      seconds = p_seconds,
      mistakes = coalesce(p_mistakes, 0),
      score = v_score,
      submitted_at = now()
  where id = v_entry.id;

  return jsonb_build_object('saved', true, 'score', v_score);
end;
$$;

revoke all on function public.submit_tournament_run(uuid, integer, integer, integer, numeric, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.submit_tournament_run(uuid, integer, integer, integer, numeric, integer, integer, integer) to authenticated;

notify pgrst, 'reload schema';
