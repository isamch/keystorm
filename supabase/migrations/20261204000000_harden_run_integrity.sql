-- Harden run submission and rewards.
--
-- Apply this to an existing Keystorm Supabase project before opening ranked
-- play or rewards to real users. Fresh installs get the same definitions from
-- supabase/schema.sql.
--
-- What this migration changes:
--   1. Rewards are read from the stored run, never from client-supplied stats.
--   2. A reward can only be claimed for a run that exists and belongs to the
--      signed-in user.
--   3. Daily runs are capped at 3 per UTC day on the server.
--   4. Duel rewards have a temporary per-day cap until matches are
--      server-authoritative.
--   5. Client-supplied rating deltas are disabled. Rating will be re-enabled
--      only when the server owns the match result.
--   6. Run stats are cross-checked so a forged WPM/CPM pair is rejected.

alter table public.runs
  add column if not exists rated boolean not null default false;

create index if not exists runs_user_mode_created_idx
  on public.runs (user_id, mode, created_at desc);

-- Pre-launch cleanup: rating deltas from the client-trusted era are not
-- trustworthy. Existing runs stay, but the ladder starts from a clean 1000.
update public.runs set rating_delta = 0 where rating_delta <> 0;

drop function if exists public.award_run(uuid, text);

create or replace function public.award_run(
  p_run_id uuid,
  p_mode text,
  p_wpm integer default 0,
  p_accuracy numeric default 0
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_run_mode text;
  v_run_wpm integer;
  v_run_accuracy numeric;
  v_sparks integer;
  v_diamonds integer;
  v_awarded boolean := false;
  v_diamonds_balance integer;
  v_sparks_balance integer;
  v_daily_rewards integer;
  v_duel_rewards integer;
  v_daily_reward_cap constant integer := 3;
  v_duel_reward_cap constant integer := 30;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if p_run_id is null then
    raise exception 'Missing run id';
  end if;

  select mode, wpm, accuracy
    into v_run_mode, v_run_wpm, v_run_accuracy
  from public.runs
  where run_id = p_run_id and user_id = v_user;

  if not found then
    raise exception 'Run not found for this account';
  end if;

  if v_run_mode <> p_mode then
    raise exception 'Run mode mismatch';
  end if;

  -- Idempotent retry: do not count an already-paid run against the daily cap.
  if exists (
    select 1 from public.wallet_transactions
    where user_id = v_user and run_id = p_run_id
  ) then
    select diamonds, sparks into v_diamonds_balance, v_sparks_balance
    from public.profiles
    where id = v_user;

    return jsonb_build_object(
      'awarded', false,
      'sparks', 0,
      'diamonds', 0,
      'wallet', jsonb_build_object(
        'diamonds', coalesce(v_diamonds_balance, 0),
        'sparks', coalesce(v_sparks_balance, 0)
      )
    );
  end if;

  select sparks, diamonds into v_sparks, v_diamonds
  from public.run_rewards
  where mode = p_mode;

  if not found then
    raise exception 'Invalid run mode';
  end if;

  if p_mode = 'daily' then
    select count(*) into v_daily_rewards
    from public.wallet_transactions
    where user_id = v_user
      and mode = 'daily'
      and created_at >= date_trunc('day', now());

    if v_daily_rewards >= v_daily_reward_cap then
      raise exception 'Daily reward limit reached';
    end if;

    v_sparks := v_sparks
      + (greatest(0, least(coalesce(v_run_wpm, 0), 200)) / 25)
      + floor(greatest(0, least(coalesce(v_run_accuracy, 0), 100)) / 20)::int;

    v_diamonds := least(
      v_diamonds,
      greatest(
        0,
        floor((greatest(coalesce(v_run_wpm, 0), 0) - 20) / 20.0)
        + floor((greatest(coalesce(v_run_accuracy, 0), 0) - 85) / 5.0)
      )::int
    );
  else
    select count(*) into v_duel_rewards
    from public.wallet_transactions
    where user_id = v_user
      and mode = 'duel'
      and created_at >= date_trunc('day', now());

    if v_duel_rewards >= v_duel_reward_cap then
      raise exception 'Duel reward limit reached';
    end if;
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

revoke all on function public.award_run(uuid, text, integer, numeric) from public;
grant execute on function public.award_run(uuid, text, integer, numeric) to authenticated;

create or replace function public.submit_run(
  p_run_id uuid,
  p_mode text,
  p_wpm integer,
  p_net_cpm integer,
  p_raw_cpm integer,
  p_accuracy numeric,
  p_consistency integer,
  p_seconds integer,
  p_outcome text default null,
  p_opponent text default null,
  p_rated boolean default false
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_saved boolean := false;
  v_exists boolean := false;
  v_delta integer := 0;
  v_daily_runs integer;
  v_daily_attempt_cap constant integer := 3;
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

  if p_mode is null or p_mode not in ('daily', 'duel') then
    raise exception 'Invalid run mode';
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
     or p_seconds < 1 or p_seconds > 600 then
    raise exception 'Invalid run stats';
  end if;

  if p_outcome is not null and p_outcome not in ('win', 'loss') then
    raise exception 'Invalid outcome';
  end if;

  if p_rated and p_mode <> 'duel' then
    raise exception 'Only duels can be rated';
  end if;

  if p_mode = 'daily' then
    select count(*) into v_daily_runs
    from public.runs
    where user_id = v_user
      and mode = 'daily'
      and created_at >= date_trunc('day', now());

    if v_daily_runs >= v_daily_attempt_cap then
      raise exception 'Daily attempts used';
    end if;
  end if;

  -- Rating stays at zero until a server-owned match can prove the result.
  -- p_rated is accepted for client compatibility but deliberately ignored.
  v_delta := 0;

  insert into public.runs (
    run_id, user_id, mode, wpm, net_cpm, raw_cpm, accuracy, consistency,
    seconds, outcome, opponent, rating_delta, rated
  )
  values (
    p_run_id, v_user, p_mode, p_wpm, p_net_cpm, p_raw_cpm, p_accuracy,
    p_consistency, p_seconds, p_outcome, p_opponent, v_delta, false
  )
  on conflict (user_id, run_id) do nothing;

  v_saved := found;

  return jsonb_build_object('saved', v_saved, 'exists', v_exists, 'ratingDelta', v_delta);
end;
$$;

revoke all on function public.submit_run(uuid, text, integer, integer, integer, numeric, integer, integer, text, text, boolean) from public;
grant execute on function public.submit_run(uuid, text, integer, integer, integer, numeric, integer, integer, text, text, boolean) to authenticated;
