-- Scheduled tournaments: join with a diamond entry, race one shared text,
-- climb the leaderboard, and pay out the top finishers when the window closes.

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  text_id uuid not null references public.texts(id) on delete restrict,
  entry_diamonds integer not null default 0 check (entry_diamonds between 0 and 1000),
  prize_sparks integer not null default 1000 check (prize_sparks >= 0),
  prize_diamonds integer not null default 100 check (prize_diamonds >= 0),
  max_players integer check (max_players is null or max_players between 2 and 10000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cancelled_at timestamptz,
  settled_at timestamptz,
  check (ends_at > starts_at)
);

create index if not exists tournaments_starts_idx
  on public.tournaments (starts_at desc);

create index if not exists tournaments_open_idx
  on public.tournaments (ends_at)
  where settled_at is null and cancelled_at is null;

create table if not exists public.tournament_entries (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  fee_diamonds integer not null default 0 check (fee_diamonds >= 0),
  wpm integer,
  net_cpm integer,
  raw_cpm integer,
  accuracy numeric(5, 2),
  consistency integer,
  seconds integer,
  mistakes integer not null default 0,
  score integer,
  submitted_at timestamptz,
  rank integer,
  payout_sparks integer not null default 0,
  payout_diamonds integer not null default 0,
  unique (tournament_id, user_id)
);

create index if not exists tournament_entries_board_idx
  on public.tournament_entries (tournament_id, score desc nulls last, accuracy desc nulls last);

alter table public.tournaments enable row level security;
alter table public.tournament_entries enable row level security;

drop policy if exists "Tournaments are public" on public.tournaments;
create policy "Tournaments are public"
  on public.tournaments for select
  using (true);

drop policy if exists "Tournament entries are public" on public.tournament_entries;
create policy "Tournament entries are public"
  on public.tournament_entries for select
  using (true);

revoke all on public.tournaments from anon, authenticated;
revoke all on public.tournament_entries from anon, authenticated;
grant select on public.tournaments to anon, authenticated;
grant select on public.tournament_entries to anon, authenticated;

create or replace function public.tournament_status(t public.tournaments)
returns text
language sql
stable
as $$
  select case
    when t.cancelled_at is not null then 'cancelled'
    when t.settled_at is not null then 'finished'
    when now() < t.starts_at then 'scheduled'
    when now() >= t.ends_at then 'finished'
    else 'live'
  end;
$$;

revoke all on function public.tournament_status(public.tournaments) from public, anon, authenticated;

create or replace function public.tournament_summary(t public.tournaments)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'id', t.id,
    'slug', t.slug,
    'title', t.title,
    'description', t.description,
    'textId', t.text_id,
    'entryDiamonds', t.entry_diamonds,
    'prizeSparks', t.prize_sparks,
    'prizeDiamonds', t.prize_diamonds,
    'maxPlayers', t.max_players,
    'startsAt', t.starts_at,
    'endsAt', t.ends_at,
    'cancelledAt', t.cancelled_at,
    'settledAt', t.settled_at,
    'status', public.tournament_status(t),
    'entries', (select count(*) from public.tournament_entries e where e.tournament_id = t.id),
    'submitted', (
      select count(*) from public.tournament_entries e
      where e.tournament_id = t.id and e.submitted_at is not null
    ),
    'joined', exists(
      select 1 from public.tournament_entries e
      where e.tournament_id = t.id and e.user_id = auth.uid()
    )
  );
$$;

revoke all on function public.tournament_summary(public.tournaments) from public, anon, authenticated;

create or replace function public.finalize_tournament(p_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_t public.tournaments%rowtype;
  v_entry public.tournament_entries%rowtype;
  v_submitted integer := 0;
  v_fee_pool integer := 0;
  v_spark_pool integer := 0;
  v_diamond_pool integer := 0;
  v_pct integer := 0;
  v_sparks integer := 0;
  v_diamonds integer := 0;
  v_href text;
begin
  select * into v_t from public.tournaments where id = p_id for update;
  if not found then
    raise exception 'Tournament not found';
  end if;

  if v_t.cancelled_at is not null then
    return jsonb_build_object('ok', false, 'error', 'Tournament was cancelled');
  end if;

  if v_t.settled_at is not null then
    return jsonb_build_object('ok', true, 'already', true);
  end if;

  if now() < v_t.ends_at then
    raise exception 'Tournament has not ended';
  end if;

  with ranked as (
    select e.id,
           row_number() over (
             order by (e.submitted_at is null),
                      e.score desc nulls last,
                      e.accuracy desc nulls last,
                      e.seconds asc nulls last,
                      e.joined_at asc
           ) as position
    from public.tournament_entries e
    where e.tournament_id = p_id
  )
  update public.tournament_entries e
  set rank = r.position
  from ranked r
  where e.id = r.id;

  select count(*) into v_submitted
  from public.tournament_entries
  where tournament_id = p_id and submitted_at is not null;

  select coalesce(sum(fee_diamonds), 0) into v_fee_pool
  from public.tournament_entries
  where tournament_id = p_id;

  v_spark_pool := v_t.prize_sparks;
  v_diamond_pool := v_t.prize_diamonds + v_fee_pool;
  v_href := '/play/tournaments/' || v_t.id::text;

  for v_entry in
    select * from public.tournament_entries
    where tournament_id = p_id and submitted_at is not null
    order by rank
  loop
    if v_entry.rank <= 3 then
      v_pct := case
        when v_submitted <= 1 then 100
        when v_submitted = 2 then case when v_entry.rank = 1 then 60 else 40 end
        else case v_entry.rank when 1 then 50 when 2 then 30 else 20 end
      end;

      v_sparks := floor(v_spark_pool * v_pct / 100.0)::int;
      v_diamonds := floor(v_diamond_pool * v_pct / 100.0)::int;

      update public.tournament_entries
      set payout_sparks = v_sparks, payout_diamonds = v_diamonds
      where id = v_entry.id;

      update public.profiles
      set sparks = sparks + v_sparks,
          diamonds = diamonds + v_diamonds,
          updated_at = now()
      where id = v_entry.user_id;

      insert into public.wallet_transactions (user_id, run_id, mode, sparks, diamonds)
      values (v_entry.user_id, gen_random_uuid(), 'tournament', v_sparks, v_diamonds);

      insert into public.notifications (user_id, kind, title, body, href)
      values (
        v_entry.user_id,
        'tournament',
        'Tournament payout',
        format('You placed #%s in %s and earned %s sparks and %s diamonds.', v_entry.rank, v_t.title, v_sparks, v_diamonds),
        v_href
      );
    else
      insert into public.notifications (user_id, kind, title, body, href)
      values (
        v_entry.user_id,
        'tournament',
        'Tournament finished',
        format('You placed #%s in %s. Thanks for competing.', v_entry.rank, v_t.title),
        v_href
      );
    end if;
  end loop;

  update public.tournaments set settled_at = now() where id = p_id;

  insert into public.admin_audit_log (actor, key, before, after)
  values (
    null,
    'tournament.settle',
    jsonb_build_object('id', p_id, 'title', v_t.title),
    jsonb_build_object('id', p_id, 'submitted', v_submitted, 'sparkPool', v_spark_pool, 'diamondPool', v_diamond_pool)
  );

  return jsonb_build_object(
    'ok', true,
    'paid', v_submitted,
    'poolSparks', v_spark_pool,
    'poolDiamonds', v_diamond_pool
  );
end;
$$;

revoke all on function public.finalize_tournament(uuid) from public, anon, authenticated;

create or replace function public.settle_due_tournaments()
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_id uuid;
begin
  for v_id in
    select id from public.tournaments
    where settled_at is null
      and cancelled_at is null
      and ends_at <= now()
    order by ends_at
  loop
    begin
      perform public.finalize_tournament(v_id);
    exception
      when others then
        raise warning 'Tournament % could not settle: %', v_id, sqlerrm;
    end;
  end loop;
end;
$$;

revoke all on function public.settle_due_tournaments() from public, anon, authenticated;

create or replace function public.get_tournaments(p_limit integer default 50)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
  v_rows jsonb;
begin
  perform public.settle_due_tournaments();

  select coalesce(jsonb_agg(public.tournament_summary(t) order by t.starts_at desc), '[]'::jsonb)
  into v_rows
  from (
    select * from public.tournaments
    order by starts_at desc
    limit v_limit
  ) t;

  return v_rows;
end;
$$;

revoke all on function public.get_tournaments(integer) from public, anon, authenticated;
grant execute on function public.get_tournaments(integer) to anon, authenticated;

create or replace function public.get_tournament(p_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_t public.tournaments%rowtype;
  v_text public.texts%rowtype;
  v_board jsonb;
  v_me jsonb;
  v_href text;
begin
  perform public.settle_due_tournaments();

  select * into v_t from public.tournaments where id = p_id;
  if not found then
    raise exception 'Tournament not found';
  end if;

  select * into v_text from public.texts where id = v_t.text_id;
  v_href := '/play/tournaments/' || v_t.id::text;

  with ranked as (
    select e.*,
           row_number() over (
             order by (e.submitted_at is null),
                      e.score desc nulls last,
                      e.accuracy desc nulls last,
                      e.seconds asc nulls last,
                      e.joined_at asc
           ) as position
    from public.tournament_entries e
    where e.tournament_id = p_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'rank', r.position,
    'handle', p.handle,
    'displayName', p.display_name,
    'avatarUrl', p.avatar_url,
    'country', p.country,
    'wpm', r.wpm,
    'netCpm', r.net_cpm,
    'accuracy', r.accuracy,
    'score', r.score,
    'seconds', r.seconds,
    'submittedAt', r.submitted_at,
    'payoutSparks', r.payout_sparks,
    'payoutDiamonds', r.payout_diamonds
  ) order by r.position), '[]'::jsonb)
  into v_board
  from ranked r
  join public.profiles p on p.id = r.user_id
  where r.submitted_at is not null;

  select jsonb_build_object(
    'entryId', e.id,
    'joinedAt', e.joined_at,
    'feeDiamonds', e.fee_diamonds,
    'wpm', e.wpm,
    'netCpm', e.net_cpm,
    'accuracy', e.accuracy,
    'consistency', e.consistency,
    'seconds', e.seconds,
    'score', e.score,
    'submittedAt', e.submitted_at,
    'rank', e.rank,
    'payoutSparks', e.payout_sparks,
    'payoutDiamonds', e.payout_diamonds
  ) into v_me
  from public.tournament_entries e
  where e.tournament_id = p_id and e.user_id = auth.uid();

  return jsonb_build_object(
    'tournament', public.tournament_summary(v_t) || jsonb_build_object(
      'href', v_href,
      'text', case
        when v_text.id is null then null
        else public.text_payload(v_text)
      end
    ),
    'leaderboard', v_board,
    'me', v_me
  );
end;
$$;

revoke all on function public.get_tournament(uuid) from public, anon, authenticated;
grant execute on function public.get_tournament(uuid) to anon, authenticated;

create or replace function public.join_tournament(p_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_t public.tournaments%rowtype;
  v_profile public.profiles%rowtype;
  v_entry public.tournament_entries%rowtype;
  v_count integer := 0;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_t from public.tournaments where id = p_id for update;
  if not found then
    raise exception 'Tournament not found';
  end if;

  if v_t.cancelled_at is not null then
    raise exception 'Tournament was cancelled';
  end if;
  if v_t.settled_at is not null or now() >= v_t.ends_at then
    raise exception 'Tournament has ended';
  end if;

  if exists (
    select 1 from public.tournament_entries
    where tournament_id = p_id and user_id = v_user
  ) then
    raise exception 'Already joined';
  end if;

  if v_t.max_players is not null and v_t.max_players > 0 then
    select count(*) into v_count
    from public.tournament_entries
    where tournament_id = p_id;
    if v_count >= v_t.max_players then
      raise exception 'Tournament is full';
    end if;
  end if;

  if v_t.entry_diamonds > 0 then
    select * into v_profile from public.profiles where id = v_user for update;
    if v_profile.diamonds < v_t.entry_diamonds then
      raise exception 'Not enough diamonds';
    end if;

    update public.profiles
    set diamonds = diamonds - v_t.entry_diamonds, updated_at = now()
    where id = v_user
    returning * into v_profile;
  else
    select * into v_profile from public.profiles where id = v_user;
  end if;

  insert into public.tournament_entries (tournament_id, user_id, fee_diamonds)
  values (p_id, v_user, v_t.entry_diamonds)
  returning * into v_entry;

  if v_t.entry_diamonds > 0 then
    insert into public.wallet_transactions (user_id, run_id, mode, sparks, diamonds)
    values (v_user, gen_random_uuid(), 'tournament', 0, v_t.entry_diamonds);
  end if;

  return jsonb_build_object(
    'joined', true,
    'entryId', v_entry.id,
    'wallet', jsonb_build_object('sparks', v_profile.sparks, 'diamonds', v_profile.diamonds)
  );
end;
$$;

revoke all on function public.join_tournament(uuid) from public, anon, authenticated;
grant execute on function public.join_tournament(uuid) to authenticated;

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
  v_score integer := 0;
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

create or replace function public.admin_upsert_tournament(
  p_title text,
  p_slug text,
  p_text_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_id uuid default null,
  p_description text default '',
  p_entry_diamonds integer default 0,
  p_prize_sparks integer default 1000,
  p_prize_diamonds integer default 100,
  p_max_players integer default null
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_t public.tournaments%rowtype;
  v_before jsonb := '{}'::jsonb;
  v_after jsonb;
  v_action text;
  v_slug text;
  v_has_entries boolean := false;
begin
  if v_user is null or not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  v_slug := lower(trim(coalesce(p_slug, '')));

  if p_title is null or char_length(trim(p_title)) = 0 or char_length(p_title) > 80 then
    raise exception 'Title must be between 1 and 80 characters';
  end if;
  if v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' or char_length(v_slug) < 3 or char_length(v_slug) > 80 then
    raise exception 'Slug must be 3-80 lowercase letters, numbers, or dashes';
  end if;
  if p_description is not null and char_length(p_description) > 500 then
    raise exception 'Description cannot exceed 500 characters';
  end if;
  if p_text_id is null or not exists (
    select 1 from public.texts where id = p_text_id and status = 'published'
  ) then
    raise exception 'Choose a published text';
  end if;
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at then
    raise exception 'The end time must be after the start time';
  end if;
  if p_ends_at <= now() then
    raise exception 'The tournament must end in the future';
  end if;
  if p_entry_diamonds is null or p_entry_diamonds < 0 or p_entry_diamonds > 1000 then
    raise exception 'Entry fee must be between 0 and 1000 diamonds';
  end if;
  if p_prize_sparks is null or p_prize_sparks < 0 or p_prize_sparks > 1000000 then
    raise exception 'Spark prize must be between 0 and 1,000,000';
  end if;
  if p_prize_diamonds is null or p_prize_diamonds < 0 or p_prize_diamonds > 100000 then
    raise exception 'Diamond prize must be between 0 and 100,000';
  end if;
  if p_max_players is not null and (p_max_players < 2 or p_max_players > 10000) then
    raise exception 'Player cap must be between 2 and 10,000';
  end if;

  if p_id is null then
    insert into public.tournaments (
      slug, title, description, text_id, entry_diamonds,
      prize_sparks, prize_diamonds, max_players, starts_at, ends_at, created_by
    )
    values (
      v_slug, trim(p_title), coalesce(p_description, ''), p_text_id, p_entry_diamonds,
      p_prize_sparks, p_prize_diamonds, p_max_players, p_starts_at, p_ends_at, v_user
    )
    returning * into v_t;

    v_action := 'tournament_create';
  else
    select * into v_t from public.tournaments where id = p_id for update;
    if not found then
      raise exception 'Tournament not found';
    end if;
    if v_t.settled_at is not null then
      raise exception 'Settled tournaments cannot be edited';
    end if;
    if v_t.cancelled_at is not null then
      raise exception 'Cancelled tournaments cannot be edited';
    end if;

    select exists (
      select 1 from public.tournament_entries where tournament_id = p_id
    ) into v_has_entries;

    if v_has_entries and (
      v_t.text_id is distinct from p_text_id
      or v_t.entry_diamonds is distinct from p_entry_diamonds
      or v_t.prize_sparks is distinct from p_prize_sparks
      or v_t.prize_diamonds is distinct from p_prize_diamonds
      or v_t.max_players is distinct from p_max_players
      or v_t.starts_at is distinct from p_starts_at
      or v_t.ends_at is distinct from p_ends_at
    ) then
      raise exception 'Rules cannot change after players join';
    end if;

    v_before := jsonb_build_object(
      'title', v_t.title, 'slug', v_t.slug, 'textId', v_t.text_id,
      'entryDiamonds', v_t.entry_diamonds, 'prizeSparks', v_t.prize_sparks,
      'prizeDiamonds', v_t.prize_diamonds, 'maxPlayers', v_t.max_players,
      'startsAt', v_t.starts_at, 'endsAt', v_t.ends_at
    );

    update public.tournaments
    set slug = v_slug,
        title = trim(p_title),
        description = coalesce(p_description, ''),
        text_id = p_text_id,
        entry_diamonds = p_entry_diamonds,
        prize_sparks = p_prize_sparks,
        prize_diamonds = p_prize_diamonds,
        max_players = p_max_players,
        starts_at = p_starts_at,
        ends_at = p_ends_at,
        updated_at = now()
    where id = p_id
    returning * into v_t;

    v_action := 'tournament_update';
  end if;

  v_after := jsonb_build_object(
    'id', v_t.id, 'title', v_t.title, 'slug', v_t.slug, 'textId', v_t.text_id,
    'entryDiamonds', v_t.entry_diamonds, 'prizeSparks', v_t.prize_sparks,
    'prizeDiamonds', v_t.prize_diamonds, 'maxPlayers', v_t.max_players,
    'startsAt', v_t.starts_at, 'endsAt', v_t.ends_at
  );

  insert into public.admin_audit_log (actor, key, before, after)
  values (v_user, v_action, v_before, v_after);

  return jsonb_build_object('ok', true, 'id', v_t.id, 'slug', v_t.slug);
end;
$$;

revoke all on function public.admin_upsert_tournament(text, text, uuid, timestamptz, timestamptz, uuid, text, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_upsert_tournament(text, text, uuid, timestamptz, timestamptz, uuid, text, integer, integer, integer, integer) to authenticated;

create or replace function public.admin_cancel_tournament(p_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_t public.tournaments%rowtype;
  v_entry public.tournament_entries%rowtype;
  v_refunded integer := 0;
  v_href text;
begin
  if v_user is null or not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  select * into v_t from public.tournaments where id = p_id for update;
  if not found then
    raise exception 'Tournament not found';
  end if;
  if v_t.settled_at is not null then
    raise exception 'Settled tournaments cannot be cancelled';
  end if;
  if v_t.cancelled_at is not null then
    return jsonb_build_object('ok', true, 'already', true, 'refunded', 0);
  end if;

  v_href := '/play/tournaments/' || v_t.id::text;

  for v_entry in
    select * from public.tournament_entries
    where tournament_id = p_id and fee_diamonds > 0
  loop
    update public.profiles
    set diamonds = diamonds + v_entry.fee_diamonds, updated_at = now()
    where id = v_entry.user_id;

    insert into public.wallet_transactions (user_id, run_id, mode, sparks, diamonds)
    values (v_entry.user_id, gen_random_uuid(), 'tournament', 0, v_entry.fee_diamonds);

    v_refunded := v_refunded + 1;
  end loop;

  insert into public.notifications (user_id, kind, title, body, href)
  select user_id, 'tournament', 'Tournament cancelled',
         format('%s was cancelled. Any entry fee was refunded.', v_t.title), v_href
  from public.tournament_entries
  where tournament_id = p_id;

  update public.tournaments
  set cancelled_at = now(), updated_at = now()
  where id = p_id;

  insert into public.admin_audit_log (actor, key, before, after)
  values (
    v_user,
    'tournament_cancel',
    jsonb_build_object('id', p_id, 'title', v_t.title),
    jsonb_build_object('id', p_id, 'refunded', v_refunded)
  );

  return jsonb_build_object('ok', true, 'refunded', v_refunded);
end;
$$;

revoke all on function public.admin_cancel_tournament(uuid) from public, anon, authenticated;
grant execute on function public.admin_cancel_tournament(uuid) to authenticated;
