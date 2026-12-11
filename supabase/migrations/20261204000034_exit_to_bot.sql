-- Keystorm — replace players who leave a live match with a 15 WPM bot.
--
-- Rooms: leaving during a live round no longer removes the player. The seat is
-- marked as a bot, its current-round result is seeded at 15 WPM, and future
-- rounds are seeded automatically. The server never waits for a bot result, so
-- humans can move to the next round as soon as every human is done.
--
-- Battle Royale: forfeiting/leaving a live match converts the entry into a
-- detached 15 WPM bot. The existing arena finalizer already simulates bot
-- scores and ignores bots when deciding whether to wait for submissions.

-- ---------------------------------------------------------------------------
-- 1. Room bot seats
-- ---------------------------------------------------------------------------
alter table public.room_players
  add column if not exists is_bot boolean not null default false;

alter table public.room_players
  add column if not exists bot_wpm integer not null default 0;

create table if not exists public.room_bot_results (
  room_id uuid not null references public.rooms(id) on delete cascade,
  round_no integer not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  wpm integer not null check (wpm >= 0 and wpm <= 400),
  accuracy numeric(5, 2) not null check (accuracy >= 0 and accuracy <= 100),
  mistakes integer not null default 0 check (mistakes >= 0),
  seconds numeric(6, 1) not null check (seconds >= 0),
  score integer not null check (score >= 0),
  created_at timestamptz not null default now(),
  primary key (room_id, round_no, user_id)
);

create index if not exists room_bot_results_room_idx
  on public.room_bot_results (room_id, round_no);

alter table public.room_bot_results enable row level security;

drop policy if exists "Room bot results are viewable by the room" on public.room_bot_results;
create policy "Room bot results are viewable by the room"
  on public.room_bot_results for select to authenticated
  using (public.is_room_public(room_id) or public.is_room_member(room_id));

revoke all on public.room_bot_results from anon, authenticated;
grant select on public.room_bot_results to authenticated;

-- A seat that was converted to a bot must not be able to submit a human result
-- from a stale tab. Bot scores live in room_bot_results instead.
create or replace function public.room_results_reject_bots()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if exists (
    select 1 from public.room_players
    where room_id = new.room_id and user_id = new.user_id and is_bot
  ) then
    raise exception 'Bots cannot submit results';
  end if;
  return new;
end;
$$;

drop trigger if exists room_results_reject_bots on public.room_results;
create trigger room_results_reject_bots
  before insert on public.room_results
  for each row execute function public.room_results_reject_bots();

-- Seed a deterministic 15 WPM result for one bot round. Safe to call more than
-- once: the first insert wins and total_score is updated only when inserted.
create or replace function public.room_seed_bot_result(
  p_room_id uuid,
  p_round_no integer,
  p_user_id uuid
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_round public.room_rounds%rowtype;
  v_seconds numeric;
  v_score constant integer := 75;
  v_inserted boolean := false;
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found or v_room.status <> 'live' or v_room.current_round <> p_round_no then
    return;
  end if;

  if not exists (
    select 1 from public.room_players
    where room_id = p_room_id and user_id = p_user_id and is_bot
  ) then
    return;
  end if;

  select * into v_round
  from public.room_rounds
  where room_id = p_room_id and round_no = p_round_no;
  if not found then
    return;
  end if;

  -- If the human already submitted before leaving, keep that real result.
  if exists (
    select 1 from public.room_results
    where room_id = p_room_id and round_no = p_round_no and user_id = p_user_id
  ) then
    return;
  end if;

  v_seconds := greatest(
    0.5,
    least(
      v_room.round_seconds::numeric,
      char_length(v_round.body) * 60.0 / (15 * 5.0)
    )
  );

  insert into public.room_bot_results (
    room_id, round_no, user_id, wpm, accuracy, mistakes, seconds, score
  )
  values (
    p_room_id, p_round_no, p_user_id, 15, 100, 0, v_seconds, v_score
  )
  on conflict (room_id, round_no, user_id) do nothing;

  v_inserted := found;

  if v_inserted then
    update public.room_players
    set total_score = total_score + v_score
    where room_id = p_room_id and user_id = p_user_id;
  end if;
end;
$$;

revoke all on function public.room_seed_bot_result(uuid, integer, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Leaving a live room converts the seat to a bot
-- ---------------------------------------------------------------------------
create or replace function public.leave_room(p_room_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_player public.room_players%rowtype;
  v_next uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;

  if not found then
    return jsonb_build_object('ok', true, 'deleted', true);
  end if;

  select * into v_player
  from public.room_players
  where room_id = p_room_id and user_id = v_user
  for update;

  if not found then
    return jsonb_build_object('ok', true);
  end if;

  -- A seat that is already a bot is not removed; it still belongs to the race.
  if v_player.is_bot then
    return jsonb_build_object('ok', true, 'bot', true);
  end if;

  if v_room.status = 'live' then
    update public.room_players
    set is_bot = true,
        bot_wpm = 15,
        ready = true,
        is_host = false
    where room_id = p_room_id and user_id = v_user;

    if v_player.is_host then
      select user_id into v_next
      from public.room_players
      where room_id = p_room_id and not is_bot
      order by joined_at asc
      limit 1;

      if v_next is not null then
        update public.room_players
        set is_host = true
        where room_id = p_room_id and user_id = v_next;

        update public.rooms set host_id = v_next where id = p_room_id;
      end if;
    end if;

    perform public.room_seed_bot_result(p_room_id, v_room.current_round, v_user);

    return jsonb_build_object('ok', true, 'bot', true, 'converted', true);
  end if;

  delete from public.room_players where room_id = p_room_id and user_id = v_user;

  select user_id into v_next
  from public.room_players
  where room_id = p_room_id and not is_bot
  order by joined_at asc
  limit 1;

  if v_next is null then
    delete from public.rooms where id = p_room_id;
    return jsonb_build_object('ok', true, 'deleted', true);
  end if;

  if v_player.is_host then
    update public.room_players
    set is_host = true
    where room_id = p_room_id and user_id = v_next;

    update public.rooms set host_id = v_next where id = p_room_id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.leave_room(uuid) from public;
grant execute on function public.leave_room(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Advancing only waits for humans, and seeds future bot rounds
-- ---------------------------------------------------------------------------
create or replace function public.advance_room(p_room_id uuid, p_round_no integer)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_round public.room_rounds%rowtype;
  v_active integer;
  v_results integer;
  v_body text;
  v_starts timestamptz;
  v_ends timestamptz;
  v_standings jsonb;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.room_players
    where room_id = p_room_id and user_id = v_user
  ) then
    raise exception 'You are not in this room';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if v_room.status = 'finished' then
    return jsonb_build_object('advanced', false, 'finished', true);
  end if;

  if v_room.status <> 'live' then
    return jsonb_build_object('advanced', false);
  end if;

  if v_room.current_round <> p_round_no then
    return jsonb_build_object('advanced', false);
  end if;

  select * into v_round
  from public.room_rounds
  where room_id = p_room_id and round_no = p_round_no;

  if not found then
    return jsonb_build_object('advanced', false);
  end if;

  -- Bots never hold the round open.
  select count(*) into v_active
  from public.room_players
  where room_id = p_room_id and not is_bot;

  select count(*) into v_results
  from public.room_results
  where room_id = p_room_id and round_no = p_round_no;

  -- Give late human finishers the same 5-second submission window that
  -- submit_room_result allows before forcing the round forward.
  if v_results < v_active and now() < v_round.ends_at + interval '5 seconds' then
    return jsonb_build_object('advanced', false);
  end if;

  update public.room_rounds
  set status = 'done'
  where room_id = p_room_id and round_no = p_round_no;

  if p_round_no >= v_room.rounds then
    update public.rooms
    set status = 'finished', finished_at = now()
    where id = p_room_id;

    select coalesce(
      jsonb_agg(row_to_json(s) order by s.total_score desc, s.joined_at asc),
      '[]'::jsonb
    )
    into v_standings
    from (
      select user_id, handle, flag, total_score, joined_at
      from public.room_players
      where room_id = p_room_id
    ) s;

    return jsonb_build_object('advanced', true, 'finished', true, 'standings', v_standings);
  end if;

  select body into v_body
  from public.room_texts
  where category = v_room.category
    and body not in (select body from public.room_rounds where room_id = p_room_id)
  order by random()
  limit 1;

  if v_body is null then
    select body into v_body
    from public.room_texts
    where category = v_room.category
    order by random()
    limit 1;
  end if;

  if v_body is null then
    select body into v_body from public.room_texts order by random() limit 1;
  end if;

  if v_body is null then
    raise exception 'No room texts are available';
  end if;

  v_starts := now() + interval '3 seconds';
  v_ends := v_starts + make_interval(secs => v_room.round_seconds);

  update public.rooms set current_round = p_round_no + 1 where id = p_room_id;

  insert into public.room_rounds (room_id, round_no, body, starts_at, ends_at, status)
  values (p_room_id, p_round_no + 1, v_body, v_starts, v_ends, 'live');

  perform public.room_seed_bot_result(p_room_id, p_round_no + 1, p.user_id)
  from public.room_players p
  where p.room_id = p_room_id and p.is_bot;

  return jsonb_build_object(
    'advanced', true,
    'finished', false,
    'round', jsonb_build_object(
      'roundNo', p_round_no + 1,
      'body', v_body,
      'startsAt', v_starts,
      'endsAt', v_ends
    )
  );
end;
$$;

revoke all on function public.advance_room(uuid, integer) from public;
grant execute on function public.advance_room(uuid, integer) to authenticated;

-- Arena bots keep their existing pacing. A converted seat is marked with
-- bot_wpm = 15 and is pinned to exactly 15 WPM even though the arena finalizer
-- normally gives bots a small seed-based variance.
create or replace function public.battle_bot_scores_pin_15wpm()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_chars integer;
begin
  if not exists (
    select 1
    from public.battle_entries
    where id = new.entry_id and is_bot and bot_wpm = 15
  ) then
    return new;
  end if;

  select t.chars into v_chars
  from public.battle_rounds r
  join public.texts t on t.id = r.text_id
  where r.match_id = new.match_id and r.round = new.round;

  v_chars := greatest(1, coalesce(v_chars, 1));
  new.net_wpm := 15;
  new.accuracy := 100;
  new.raw_cpm := 75;
  new.consistency := 85;
  new.seconds := greatest(1, round(v_chars / (15 * 5.0 / 60.0))::int);
  new.finish_ms := greatest(1, round(v_chars / (15 * 5.0 / 60.0) * 1000)::int);
  return new;
end;
$$;

drop trigger if exists battle_bot_scores_pin_15wpm on public.battle_round_scores;
create trigger battle_bot_scores_pin_15wpm
  before insert on public.battle_round_scores
  for each row execute function public.battle_bot_scores_pin_15wpm();

-- ---------------------------------------------------------------------------
-- 4. Battle Royale: forfeiting converts the entry to a detached 15 WPM bot
-- ---------------------------------------------------------------------------
create or replace function public.forfeit_arena(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.battle_matches%rowtype;
  v_entry public.battle_entries%rowtype;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_match from public.battle_matches where id = p_match_id for update;
  if not found then
    raise exception 'Arena not found';
  end if;

  select * into v_entry
  from public.battle_entries
  where match_id = p_match_id and user_id = v_user;

  if not found then
    return jsonb_build_object('ok', true, 'converted', false);
  end if;

  if v_entry.is_bot
     or v_entry.eliminated_round is not null
     or v_match.status not in ('live', 'round_end') then
    return jsonb_build_object('ok', true, 'converted', false);
  end if;

  update public.battle_entries
  set user_id = null,
      is_bot = true,
      bot_wpm = 15,
      progress = 0,
      progress_wpm = 0,
      progress_at = null
  where id = v_entry.id;

  perform public.finalize_arena(p_match_id);

  return jsonb_build_object('ok', true, 'converted', true, 'botWpm', 15);
end;
$$;

revoke all on function public.forfeit_arena(uuid) from public, anon, authenticated;
grant execute on function public.forfeit_arena(uuid) to authenticated;

-- Realtime refresh for bot room results.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'room_bot_results'
  ) then
    alter publication supabase_realtime add table public.room_bot_results;
  end if;
end;
$$;

notify pgrst, 'reload schema';
