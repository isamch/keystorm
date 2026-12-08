-- Keystorm — arena score integrity, participant guard, and public-data hardening.
--
-- 1. Arena round submissions are validated against the round text and clock so
--    a client cannot claim an impossible WPM/seconds pair.
-- 2. get_arena checks participation before it can finalize a match.
-- 3. Public profile/leaderboard data is served through views/RPCs; the raw
--    profiles (wallet, role) and runs tables are no longer anon-readable.

-- ---------------------------------------------------------------------------
-- 1. Arena submission validation
-- ---------------------------------------------------------------------------
create or replace function public.submit_arena_round(
  p_match_id uuid,
  p_net_wpm integer,
  p_accuracy numeric,
  p_raw_cpm integer,
  p_consistency integer,
  p_seconds integer,
  p_finished boolean default true
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.battle_matches%rowtype;
  v_entry public.battle_entries%rowtype;
  v_round public.battle_rounds%rowtype;
  v_chars integer;
  v_net integer;
  v_acc numeric;
  v_raw integer;
  v_cons integer;
  v_sec integer;
  v_finished boolean;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_match from public.battle_matches where id = p_match_id;
  if not found then
    raise exception 'Arena not found';
  end if;

  select * into v_entry
  from public.battle_entries
  where match_id = p_match_id and user_id = v_user;
  if not found then
    raise exception 'Not a participant';
  end if;
  if v_entry.eliminated_round is not null or v_match.status <> 'live' then
    return public.arena_payload(p_match_id);
  end if;
  if v_match.round_starts_at is null or now() < v_match.round_starts_at then
    return public.arena_payload(p_match_id);
  end if;
  if v_match.round_ends_at is null or now() > v_match.round_ends_at + interval '5 seconds' then
    return public.arena_payload(p_match_id);
  end if;

  select * into v_round
  from public.battle_rounds
  where match_id = p_match_id and round = v_match.round;
  if not found then
    return public.arena_payload(p_match_id);
  end if;

  -- Idempotent retry: keep the first score, never re-validate stale stats.
  if exists (
    select 1 from public.battle_round_scores
    where match_id = p_match_id and round = v_match.round and entry_id = v_entry.id
  ) then
    return public.arena_payload(p_match_id);
  end if;

  select chars into v_chars from public.texts where id = v_round.text_id;

  v_net := greatest(0, least(coalesce(p_net_wpm, 0), 400));
  v_acc := greatest(0, least(coalesce(p_accuracy, 0), 100));
  v_raw := greatest(0, least(coalesce(p_raw_cpm, 0), 2400));
  v_cons := greatest(0, least(coalesce(p_consistency, 0), 100));
  v_sec := greatest(0, least(coalesce(p_seconds, 0), v_match.round_seconds + 1));

  -- net_cpm = net_wpm * 5; correct chars = net_cpm * seconds / 60.
  if v_raw < v_net * 5
     or v_sec < 1
     or (v_net * 5.0 * v_sec / 60.0) > coalesce(v_chars, 0) + 15
     or v_sec > extract(epoch from (now() - v_match.round_starts_at)) + 2 then
    raise exception 'Invalid run stats';
  end if;

  v_finished := v_acc >= 80 and (v_net * 5.0 * v_sec / 60.0) >= coalesce(v_chars, 0);

  insert into public.battle_round_scores(
    match_id, round, entry_id, net_wpm, accuracy, raw_cpm, consistency, finish_ms, seconds
  )
  values (
    p_match_id,
    v_match.round,
    v_entry.id,
    v_net,
    v_acc,
    v_raw,
    v_cons,
    case when v_finished then greatest(1, v_sec * 1000) else v_match.round_seconds * 1000 + 500 end,
    v_sec
  )
  on conflict (match_id, round, entry_id) do nothing;

  if v_finished then
    update public.battle_entries
    set progress = coalesce(v_chars, 0), progress_wpm = v_net
    where id = v_entry.id;
  end if;

  perform public.finalize_arena(p_match_id);
  return public.arena_payload(p_match_id);
end;
$$;

revoke all on function public.submit_arena_round(uuid, integer, numeric, integer, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.submit_arena_round(uuid, integer, numeric, integer, integer, integer, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. get_arena: participation before any mutation
-- ---------------------------------------------------------------------------
create or replace function public.get_arena(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_status text;
  v_lobby timestamptz;
  v_min integer;
  v_seconds integer;
  v_humans integer;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not public.is_arena_participant(p_match_id) then
    raise exception 'Not a participant';
  end if;

  select status, lobby_ends_at, min_players, lobby_seconds
    into v_status, v_lobby, v_min, v_seconds
  from public.battle_matches
  where id = p_match_id;

  if v_status = 'waiting' and v_lobby is not null and now() >= v_lobby then
    select count(*) into v_humans
    from public.battle_entries
    where match_id = p_match_id and user_id is not null;

    if v_humans >= coalesce(v_min, 2) then
      perform public.arena_launch(p_match_id);
    else
      update public.battle_matches
      set lobby_ends_at = now() + make_interval(secs => coalesce(v_seconds, 15))
      where id = p_match_id;
    end if;
  end if;

  perform public.finalize_arena(p_match_id);
  return public.arena_payload(p_match_id);
end;
$$;

revoke all on function public.get_arena(uuid) from public, anon, authenticated;
grant execute on function public.get_arena(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Safe public reads
-- ---------------------------------------------------------------------------

-- Public ladder gets the RP column at the end (safe, public rank value).
create or replace view public.player_leaderboard as
select
  p.id,
  p.handle,
  p.display_name,
  p.country,
  p.created_at,
  (1000 + coalesce(sum(r.rating_delta), 0))::int as rating,
  coalesce(max(r.wpm), 0)::int as best_wpm,
  coalesce(round(percentile_cont(0.5) within group (order by r.wpm))::int, 0) as median_wpm,
  coalesce(round(avg(r.accuracy), 1), 0) as accuracy,
  count(r.id)::int as races,
  count(r.id) filter (where r.outcome = 'win')::int as wins,
  count(r.id) filter (where r.outcome = 'loss')::int as losses,
  max(r.created_at) as last_run_at,
  p.rp
from public.profiles p
left join public.runs r on r.user_id = p.id
group by p.id, p.handle, p.display_name, p.country, p.created_at, p.rp;

grant select on public.player_leaderboard to anon, authenticated;

-- Safe column projection for the Arena RP ladder.
create or replace view public.arena_rp_leaderboard as
select p.id, p.handle, p.country, p.rp
from public.profiles p;

grant select on public.arena_rp_leaderboard to anon, authenticated;

-- Public run history for a profile, without exposing the raw runs table.
create or replace function public.get_profile_runs(p_handle text, p_limit integer default 20)
returns jsonb
language sql
security definer set search_path = public
stable
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb)
  from (
    select
      r.id,
      r.mode,
      r.wpm,
      r.accuracy,
      r.rating_delta,
      r.outcome,
      r.opponent,
      r.created_at
    from public.runs r
    join public.profiles p on p.id = r.user_id
    where lower(p.handle) = lower(coalesce(p_handle, ''))
    order by r.created_at desc
    limit greatest(1, least(coalesce(p_limit, 20), 100))
  ) x;
$$;

revoke all on function public.get_profile_runs(text, integer) from public, anon, authenticated;
grant execute on function public.get_profile_runs(text, integer) to anon, authenticated;

-- Raw profiles/runs: owners only. Public data goes through the views/RPC above.
alter table public.profiles enable row level security;
alter table public.runs enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
drop policy if exists "Runs are viewable by everyone" on public.runs;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can view their own runs" on public.runs;
create policy "Users can view their own runs"
  on public.runs for select
  to authenticated
  using (auth.uid() = user_id);

notify pgrst, 'reload schema';
