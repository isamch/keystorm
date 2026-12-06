-- Keystorm — server-authoritative Battle Royale.
--
-- A match seats N players (default 5), fills empty seats with clearly-labelled
-- server bots, and plays R rounds (default 3) of the same text for everyone.
-- Each round the slowest players are eliminated. The server owns the clock,
-- the text, the scores, the eliminations and the winner.
--
-- The browser renders the race and submits its keystroke summary; it never
-- decides who survives or who wins.

create table if not exists public.battle_matches (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting', 'live', 'round_end', 'finished', 'cancelled')),
  max_players integer not null default 5 check (max_players between 2 and 100),
  rounds integer not null default 3 check (rounds between 1 and 10),
  round_seconds integer not null default 30 check (round_seconds between 10 and 300),
  round integer not null default 0 check (round >= 0),
  eliminations integer[] not null default '{}',
  round_starts_at timestamptz,
  round_ends_at timestamptz,
  next_round_at timestamptz,
  winner_entry uuid,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table if not exists public.battle_entries (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.battle_matches(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  handle text not null,
  country text not null default 'MA',
  rating integer not null default 1000,
  is_bot boolean not null default false,
  bot_wpm integer not null default 0,
  seed integer not null default 0,
  progress integer not null default 0,
  progress_wpm integer not null default 0,
  progress_at timestamptz,
  total_score integer not null default 0,
  eliminated_round integer,
  created_at timestamptz not null default now(),
  unique (match_id, handle)
);

create unique index if not exists battle_entries_user_idx
  on public.battle_entries (match_id, user_id)
  where user_id is not null;
create index if not exists battle_entries_match_idx
  on public.battle_entries (match_id);

create table if not exists public.battle_rounds (
  match_id uuid not null references public.battle_matches(id) on delete cascade,
  round integer not null check (round >= 1),
  text_id uuid not null references public.texts(id),
  started_at timestamptz,
  ends_at timestamptz,
  resolved_at timestamptz,
  primary key (match_id, round)
);

create table if not exists public.battle_round_scores (
  match_id uuid not null,
  round integer not null,
  entry_id uuid not null references public.battle_entries(id) on delete cascade,
  net_wpm numeric(6, 2) not null default 0,
  accuracy numeric(5, 2) not null default 0,
  raw_cpm integer not null default 0,
  consistency integer not null default 0,
  finish_ms integer not null default 0,
  seconds integer not null default 0,
  submitted_at timestamptz not null default now(),
  primary key (match_id, round, entry_id),
  foreign key (match_id, round) references public.battle_rounds(match_id, round) on delete cascade
);

create index if not exists battle_matches_waiting_idx
  on public.battle_matches (status, created_at)
  where status = 'waiting';

alter table public.battle_matches enable row level security;
alter table public.battle_entries enable row level security;
alter table public.battle_rounds enable row level security;
alter table public.battle_round_scores enable row level security;

revoke all on public.battle_matches from anon, authenticated;
revoke all on public.battle_entries from anon, authenticated;
revoke all on public.battle_rounds from anon, authenticated;
revoke all on public.battle_round_scores from anon, authenticated;

-- Caller-relative snapshot of a match. Only a participant can read it.
create or replace function public.arena_payload(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.battle_matches%rowtype;
  v_me public.battle_entries%rowtype;
  v_text public.texts%rowtype;
  v_winner text;
  v_entries jsonb;
  v_scores jsonb;
begin
  select * into v_match from public.battle_matches where id = p_match_id;
  if not found then
    raise exception 'Arena not found';
  end if;

  select * into v_me
  from public.battle_entries
  where match_id = p_match_id and user_id = v_user;
  if not found then
    raise exception 'Not a participant';
  end if;

  if v_match.round >= 1 then
    select t.* into v_text
    from public.battle_rounds r
    join public.texts t on t.id = r.text_id
    where r.match_id = p_match_id and r.round = v_match.round;
  end if;

  if v_match.winner_entry is not null then
    select handle into v_winner from public.battle_entries where id = v_match.winner_entry;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id,
    'handle', e.handle,
    'country', e.country,
    'rating', e.rating,
    'isBot', e.is_bot,
    'isMe', e.user_id = v_user,
    'progress', e.progress,
    'progressWpm', e.progress_wpm,
    'totalScore', e.total_score,
    'eliminatedRound', e.eliminated_round,
    'botWpm', e.bot_wpm
  ) order by e.created_at asc), '[]'::jsonb)
    into v_entries
  from public.battle_entries e
  where e.match_id = p_match_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'entryId', s.entry_id,
    'netWpm', s.net_wpm,
    'accuracy', s.accuracy,
    'finishMs', s.finish_ms,
    'seconds', s.seconds
  ) order by s.net_wpm desc, s.accuracy desc, s.finish_ms asc), '[]'::jsonb)
    into v_scores
  from public.battle_round_scores s
  where s.match_id = p_match_id and s.round = v_match.round;

  return jsonb_build_object(
    'id', v_match.id,
    'status', v_match.status,
    'round', v_match.round,
    'rounds', v_match.rounds,
    'roundSeconds', v_match.round_seconds,
    'maxPlayers', v_match.max_players,
    'roundStartsAt', v_match.round_starts_at,
    'roundEndsAt', v_match.round_ends_at,
    'nextRoundAt', v_match.next_round_at,
    'serverNow', now(),
    'createdAt', v_match.created_at,
    'startedAt', v_match.started_at,
    'finishedAt', v_match.finished_at,
    'winnerEntry', v_match.winner_entry,
    'winnerHandle', v_winner,
    'plan', to_jsonb(v_match.eliminations),
    'meEntryId', v_me.id,
    'isHost', v_match.host_id = v_user,
    'meEliminatedRound', v_me.eliminated_round,
    'text', case when v_text.id is null then null else public.text_payload(v_text) end,
    'entries', v_entries,
    'scores', v_scores
  );
end;
$$;

revoke all on function public.arena_payload(uuid) from public, anon, authenticated;

-- Internal: fill empty seats with bots, compute the elimination plan, and
-- start round one. No auth check here; callers gate it.
create or replace function public.arena_launch(p_match_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_match public.battle_matches%rowtype;
  v_count integer;
  v_total integer;
  v_base integer;
  v_extra integer;
  v_i integer;
  v_plan integer[] := array[]::integer[];
  v_text jsonb;
  v_handle text;
  v_flag text;
  v_wpm integer;
  v_bot integer := 0;
  v_names text[] := array['amine.k', 'sara.typs', 'yassir', 'nour', 'mxl', 'lina', 'reda', 'chloe', 'hana', 'omar'];
  v_flags text[] := array['MA', 'EG', 'JO', 'FR', 'MA', 'TN', 'DZ', 'US', 'MA', 'EG'];
  v_wpms integer[] := array[54, 62, 70, 78, 86, 94];
begin
  select * into v_match from public.battle_matches where id = p_match_id for update;
  if not found or v_match.status <> 'waiting' then
    return;
  end if;

  select count(*) into v_count from public.battle_entries where match_id = p_match_id;

  while v_count < v_match.max_players loop
    v_bot := v_bot + 1;
    v_handle := v_names[((v_bot - 1) % array_length(v_names, 1)) + 1]
      || case when v_bot > array_length(v_names, 1) then '.' || v_bot else '' end;
    while exists (select 1 from public.battle_entries where match_id = p_match_id and handle = v_handle) loop
      v_handle := v_handle || '_' || v_bot;
    end loop;
    v_flag := v_flags[((v_bot - 1) % array_length(v_flags, 1)) + 1];
    v_wpm := v_wpms[((v_bot - 1) % array_length(v_wpms, 1)) + 1];
    insert into public.battle_entries(match_id, user_id, handle, country, rating, is_bot, bot_wpm, seed)
    values (p_match_id, null, v_handle, v_flag, 1000 + v_wpm * 8, true, v_wpm, v_bot);
    v_count := v_count + 1;
  end loop;

  v_total := greatest(0, v_match.max_players - 1);
  v_base := v_total / v_match.rounds;
  v_extra := v_total % v_match.rounds;
  for v_i in 1..v_match.rounds loop
    v_plan := v_plan || (v_base + case when v_i <= v_extra then 1 else 0 end);
  end loop;

  v_text := public.get_race_text('battle-royale', 'en', null, 1, 2, null);

  update public.battle_matches
  set status = 'live',
      round = 1,
      eliminations = v_plan,
      started_at = now(),
      round_starts_at = now() + interval '3 seconds',
      round_ends_at = now() + interval '3 seconds' + make_interval(secs => v_match.round_seconds),
      next_round_at = null
  where id = p_match_id;

  insert into public.battle_rounds(match_id, round, text_id, started_at, ends_at)
  values (
    p_match_id,
    1,
    (v_text ->> 'id')::uuid,
    now() + interval '3 seconds',
    now() + interval '3 seconds' + make_interval(secs => v_match.round_seconds)
  )
  on conflict do nothing;
end;
$$;

revoke all on function public.arena_launch(uuid) from public, anon, authenticated;

-- Resolve a round when every surviving human has submitted or the clock runs
-- out; then either advance to the next round or crown the winner.
create or replace function public.finalize_arena(p_match_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_match public.battle_matches%rowtype;
  v_round public.battle_rounds%rowtype;
  v_entry public.battle_entries%rowtype;
  v_score record;
  v_chars integer;
  v_alive integer;
  v_humans integer;
  v_submitted integer;
  v_elim integer;
  v_remaining integer;
  v_winner uuid;
  v_text jsonb;
  v_exclude uuid;
  v_new_round integer;
  v_min integer;
  v_max integer;
  v_net integer;
  v_acc integer;
  v_finish integer;
begin
  select * into v_match from public.battle_matches where id = p_match_id for update;
  if not found then
    return;
  end if;
  if v_match.status in ('waiting', 'finished', 'cancelled') then
    return;
  end if;

  if v_match.status = 'round_end' then
    if v_match.next_round_at is not null and now() >= v_match.next_round_at then
      v_new_round := v_match.round + 1;
      v_exclude := null;
      select text_id into v_exclude
      from public.battle_rounds
      where match_id = p_match_id and round = v_match.round;

      v_min := least(5, greatest(1, v_new_round));
      v_max := least(5, v_min + 1);
      begin
        v_text := public.get_race_text('battle-royale', 'en', null, v_min, v_max, v_exclude);
      exception when others then
        v_text := public.get_race_text('battle-royale', 'en', null, 1, 5, v_exclude);
      end;

      update public.battle_matches
      set round = v_new_round,
          status = 'live',
          round_starts_at = now() + interval '3 seconds',
          round_ends_at = now() + interval '3 seconds' + make_interval(secs => v_match.round_seconds),
          next_round_at = null
      where id = p_match_id;

      insert into public.battle_rounds(match_id, round, text_id, started_at, ends_at)
      values (
        p_match_id,
        v_new_round,
        (v_text ->> 'id')::uuid,
        now() + interval '3 seconds',
        now() + interval '3 seconds' + make_interval(secs => v_match.round_seconds)
      )
      on conflict do nothing;
    end if;
    return;
  end if;

  -- status = live
  select * into v_round
  from public.battle_rounds
  where match_id = p_match_id and round = v_match.round;
  if not found then
    return;
  end if;
  select chars into v_chars from public.texts where id = v_round.text_id;

  select count(*) into v_alive
  from public.battle_entries
  where match_id = p_match_id and eliminated_round is null;

  select count(*) filter (where user_id is not null),
         count(*) filter (
           where user_id is not null
             and exists (
               select 1 from public.battle_round_scores s
               where s.match_id = p_match_id and s.round = v_match.round and s.entry_id = battle_entries.id
             )
         )
    into v_humans, v_submitted
  from public.battle_entries
  where match_id = p_match_id and eliminated_round is null;

  if v_humans > 0
     and v_submitted < v_humans
     and now() < coalesce(v_round.ends_at, v_match.round_ends_at, now()) + interval '3 seconds' then
    return;
  end if;

  -- Give every survivor a score: bots race their own WPM, silent humans score 0.
  for v_entry in
    select * from public.battle_entries
    where match_id = p_match_id and eliminated_round is null
  loop
    if v_entry.is_bot then
      v_net := greatest(20, v_entry.bot_wpm + ((v_entry.seed + v_match.round * 7) % 9) - 4);
      v_acc := 96 + ((v_entry.seed * 3 + v_match.round) % 4);
      v_finish := round((greatest(1, v_chars)::numeric / (v_net * 5.0 / 60.0)) * 1000)::int;
      insert into public.battle_round_scores(
        match_id, round, entry_id, net_wpm, accuracy, raw_cpm, consistency, finish_ms, seconds
      )
      values (
        p_match_id, v_match.round, v_entry.id, v_net, v_acc, v_net * 5, 85,
        v_finish, greatest(1, round(greatest(1, v_chars)::numeric / (v_net * 5.0 / 60.0))::int)
      )
      on conflict do nothing;
    else
      insert into public.battle_round_scores(
        match_id, round, entry_id, net_wpm, accuracy, raw_cpm, consistency, finish_ms, seconds
      )
      values (
        p_match_id, v_match.round, v_entry.id, 0, 0, 0, 0,
        v_match.round_seconds * 1000 + 500, v_match.round_seconds
      )
      on conflict do nothing;
    end if;
  end loop;

  v_elim := coalesce((v_match.eliminations)[v_match.round], 0);
  if v_match.round >= v_match.rounds then
    v_elim := greatest(0, v_alive - 1);
  end if;
  v_elim := least(v_elim, greatest(0, v_alive - 1));

  for v_score in
    select e.id
    from public.battle_entries e
    join public.battle_round_scores s
      on s.match_id = e.match_id and s.round = v_match.round and s.entry_id = e.id
    where e.match_id = p_match_id and e.eliminated_round is null
    order by s.net_wpm asc, s.accuracy asc, s.finish_ms desc
    limit v_elim
  loop
    update public.battle_entries
    set eliminated_round = v_match.round
    where id = v_score.id;
  end loop;

  update public.battle_entries e
  set total_score = coalesce((
    select sum(round(s.net_wpm))::int
    from public.battle_round_scores s
    where s.match_id = e.match_id and s.entry_id = e.id
  ), 0)
  where e.match_id = p_match_id;

  update public.battle_rounds
  set resolved_at = now()
  where match_id = p_match_id and round = v_match.round;

  select count(*) into v_remaining
  from public.battle_entries
  where match_id = p_match_id and eliminated_round is null;

  if v_remaining <= 1 or v_match.round >= v_match.rounds then
    select e.id into v_winner
    from public.battle_entries e
    where e.match_id = p_match_id and e.eliminated_round is null
    order by e.total_score desc, e.handle asc
    limit 1;
    if v_winner is null then
      select e.id into v_winner
      from public.battle_entries e
      where e.match_id = p_match_id
      order by e.total_score desc, e.handle asc
      limit 1;
    end if;
    update public.battle_matches
    set status = 'finished', winner_entry = v_winner, finished_at = now(), next_round_at = null
    where id = p_match_id;
  else
    update public.battle_matches
    set status = 'round_end', next_round_at = now() + interval '3 seconds'
    where id = p_match_id;
  end if;
end;
$$;

revoke all on function public.finalize_arena(uuid) from public, anon, authenticated;

-- Host starts the lobby. Empty seats become bots.
create or replace function public.start_arena(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.battle_matches%rowtype;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_match from public.battle_matches where id = p_match_id;
  if not found then
    raise exception 'Arena not found';
  end if;
  if v_match.host_id is distinct from v_user then
    raise exception 'Only the host can start';
  end if;

  perform public.arena_launch(p_match_id);
  return public.arena_payload(p_match_id);
end;
$$;

revoke all on function public.start_arena(uuid) from public, anon, authenticated;
grant execute on function public.start_arena(uuid) to authenticated;

-- Join an open lobby or create one. Bots fill the rest when the host starts.
create or replace function public.find_arena(
  p_max_players integer default 5,
  p_rounds integer default 3,
  p_seconds integer default 30
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.battle_matches%rowtype;
  v_max integer := greatest(2, least(coalesce(p_max_players, 5), 100));
  v_rounds integer := greatest(1, least(coalesce(p_rounds, 3), 10));
  v_seconds integer := greatest(10, least(coalesce(p_seconds, 30), 300));
  v_count integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select m.* into v_match
  from public.battle_matches m
  join public.battle_entries e on e.match_id = m.id and e.user_id = v_user
  where m.status in ('waiting', 'live', 'round_end')
    and (m.status <> 'waiting' or m.created_at > now() - interval '2 minutes')
  order by m.created_at desc
  limit 1;

  if found then
    perform public.finalize_arena(v_match.id);
    return public.arena_payload(v_match.id);
  end if;

  select m.* into v_match
  from public.battle_matches m
  where m.status = 'waiting'
    and m.max_players = v_max
    and m.rounds = v_rounds
    and m.round_seconds = v_seconds
    and m.created_at > now() - interval '2 minutes'
    and (select count(*) from public.battle_entries e where e.match_id = m.id) < m.max_players
  order by m.created_at asc
  limit 1
  for update skip locked;

  if found then
    insert into public.battle_entries(match_id, user_id, handle, country, rating)
    select
      v_match.id,
      p.id,
      p.handle,
      p.country,
      1000 + coalesce((select sum(rating_delta) from public.runs where user_id = p.id), 0)
    from public.profiles p
    where p.id = v_user
    on conflict do nothing;

    select count(*) into v_count from public.battle_entries where match_id = v_match.id;
    if v_count >= v_match.max_players then
      perform public.arena_launch(v_match.id);
    end if;

    perform public.finalize_arena(v_match.id);
    return public.arena_payload(v_match.id);
  end if;

  insert into public.battle_matches(host_id, max_players, rounds, round_seconds)
  values (v_user, v_max, v_rounds, v_seconds)
  returning * into v_match;

  insert into public.battle_entries(match_id, user_id, handle, country, rating)
  select
    v_match.id,
    p.id,
    p.handle,
    p.country,
    1000 + coalesce((select sum(rating_delta) from public.runs where user_id = p.id), 0)
  from public.profiles p
  where p.id = v_user;

  return public.arena_payload(v_match.id);
end;
$$;

revoke all on function public.find_arena(integer, integer, integer) from public, anon, authenticated;
grant execute on function public.find_arena(integer, integer, integer) to authenticated;

create or replace function public.get_arena(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  perform public.finalize_arena(p_match_id);
  return public.arena_payload(p_match_id);
end;
$$;

revoke all on function public.get_arena(uuid) from public, anon, authenticated;
grant execute on function public.get_arena(uuid) to authenticated;

create or replace function public.update_arena_progress(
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
  v_match public.battle_matches%rowtype;
  v_entry public.battle_entries%rowtype;
  v_chars integer;
  v_index integer;
  v_wpm integer;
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
  if v_entry.eliminated_round is not null then
    return;
  end if;

  if v_match.status <> 'live'
     or v_match.round_starts_at is null
     or now() < v_match.round_starts_at
     or v_match.round_ends_at is null
     or now() > v_match.round_ends_at + interval '5 seconds' then
    return;
  end if;

  select t.chars into v_chars
  from public.battle_rounds r
  join public.texts t on t.id = r.text_id
  where r.match_id = p_match_id and r.round = v_match.round;

  v_index := greatest(0, least(coalesce(p_index, 0), coalesce(v_chars, 0)));
  v_wpm := greatest(0, least(coalesce(p_wpm, 0), 400));

  update public.battle_entries
  set progress = v_index, progress_wpm = v_wpm, progress_at = now()
  where id = v_entry.id;
end;
$$;

revoke all on function public.update_arena_progress(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.update_arena_progress(uuid, integer, integer) to authenticated;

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
  v_net integer;
  v_acc numeric;
  v_raw integer;
  v_cons integer;
  v_sec integer;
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

  v_net := greatest(0, least(coalesce(p_net_wpm, 0), 400));
  v_acc := greatest(0, least(coalesce(p_accuracy, 0), 100));
  v_raw := greatest(0, least(coalesce(p_raw_cpm, 0), 2400));
  v_cons := greatest(0, least(coalesce(p_consistency, 0), 100));
  v_sec := greatest(0, least(coalesce(p_seconds, 0), v_match.round_seconds + 5));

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
    case when p_finished then greatest(1, v_sec * 1000) else v_match.round_seconds * 1000 + 500 end,
    v_sec
  )
  on conflict (match_id, round, entry_id) do nothing;

  if p_finished then
    update public.battle_entries
    set progress = (select coalesce(t.chars, 0) from public.texts t where t.id = v_round.text_id),
        progress_wpm = v_net
    where id = v_entry.id;
  end if;

  perform public.finalize_arena(p_match_id);
  return public.arena_payload(p_match_id);
end;
$$;

revoke all on function public.submit_arena_round(uuid, integer, numeric, integer, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.submit_arena_round(uuid, integer, numeric, integer, integer, integer, boolean) to authenticated;

notify pgrst, 'reload schema';
