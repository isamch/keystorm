create table if not exists public.platform_events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  tagline text not null default '',
  description text not null default '',
  theme text not null default 'aurora' check (theme in ('aurora', 'ember', 'frost', 'royal', 'neon')),
  kind text not null default 'challenge' check (kind in ('seasonal', 'challenge', 'community', 'tournament')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  cta_label text not null default 'Enter the arena',
  cta_href text not null default '/play',
  reward_multiplier numeric(4, 2) not null default 1.00 check (reward_multiplier between 1 and 5),
  published boolean not null default false,
  featured boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index if not exists platform_events_window_idx
  on public.platform_events (starts_at, ends_at)
  where published;

create index if not exists platform_events_featured_idx
  on public.platform_events (featured desc, starts_at desc)
  where published;

alter table public.platform_events enable row level security;

drop policy if exists "Published events are public" on public.platform_events;
create policy "Published events are public"
  on public.platform_events for select
  using (published);

revoke all on public.platform_events from anon, authenticated;
grant select on public.platform_events to anon, authenticated;

create or replace function public.event_status(e public.platform_events)
returns text
language sql
stable
as $$
  select case
    when not e.published then 'draft'
    when now() < e.starts_at then 'scheduled'
    when now() >= e.ends_at then 'finished'
    else 'live'
  end;
$$;

revoke all on function public.event_status(public.platform_events) from public, anon, authenticated;

create or replace function public.event_summary(e public.platform_events)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'id', e.id,
    'slug', e.slug,
    'title', e.title,
    'tagline', e.tagline,
    'description', e.description,
    'theme', e.theme,
    'kind', e.kind,
    'startsAt', e.starts_at,
    'endsAt', e.ends_at,
    'ctaLabel', e.cta_label,
    'ctaHref', e.cta_href,
    'rewardMultiplier', e.reward_multiplier,
    'published', e.published,
    'featured', e.featured,
    'status', public.event_status(e)
  );
$$;

revoke all on function public.event_summary(public.platform_events) from public, anon, authenticated;

create or replace function public.active_event_multiplier()
returns numeric
language sql
stable
security definer set search_path = public
as $$
  select coalesce(max(e.reward_multiplier), 1.00)
  from public.platform_events e
  where e.published
    and now() >= e.starts_at
    and now() < e.ends_at;
$$;

revoke all on function public.active_event_multiplier() from public, anon, authenticated;

create or replace function public.get_platform_events(p_limit integer default 30)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 30), 100));
  v_events jsonb;
begin
  select coalesce(jsonb_agg(public.event_summary(e) order by
    case public.event_status(e)
      when 'live' then 0
      when 'scheduled' then 1
      else 2
    end,
    e.featured desc,
    e.starts_at desc
  ), '[]'::jsonb)
  into v_events
  from public.platform_events e
  where e.published;

  return jsonb_build_object('now', now(), 'events', v_events);
end;
$$;

revoke all on function public.get_platform_events(integer) from public, anon, authenticated;
grant execute on function public.get_platform_events(integer) to anon, authenticated;

create or replace function public.get_platform_event(p_slug text)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_event jsonb;
begin
  select public.event_summary(e)
  into v_event
  from public.platform_events e
  where e.slug = lower(trim(coalesce(p_slug, '')))
    and e.published;

  return jsonb_build_object('now', now(), 'event', v_event);
end;
$$;

revoke all on function public.get_platform_event(text) from public, anon, authenticated;
grant execute on function public.get_platform_event(text) to anon, authenticated;

create or replace function public.admin_list_events(
  p_search text default null,
  p_status text default null,
  p_limit integer default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 25), 100));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_search text := nullif(trim(coalesce(p_search, '')), '');
  v_status text := nullif(trim(coalesce(p_status, '')), '');
  v_total integer := 0;
  v_rows jsonb;
begin
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  select count(*)::int into v_total
  from public.platform_events e
  where (v_search is null or (
      e.title ilike '%' || v_search || '%' or
      e.slug ilike '%' || v_search || '%' or
      e.tagline ilike '%' || v_search || '%'
    ))
    and (v_status is null or public.event_status(e) = v_status);

  select coalesce(jsonb_agg(public.event_summary(e) order by e.starts_at desc), '[]'::jsonb)
  into v_rows
  from public.platform_events e
  where e.id in (
    select page.id
    from public.platform_events page
    where (v_search is null or (
        page.title ilike '%' || v_search || '%' or
        page.slug ilike '%' || v_search || '%' or
        page.tagline ilike '%' || v_search || '%'
      ))
      and (v_status is null or public.event_status(page) = v_status)
    order by page.starts_at desc
    limit v_limit offset v_offset
  );

  return jsonb_build_object('rows', v_rows, 'total', v_total, 'now', now());
end;
$$;

revoke all on function public.admin_list_events(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_list_events(text, text, integer, integer) to authenticated;

create or replace function public.admin_upsert_event(
  p_id uuid,
  p_slug text,
  p_title text,
  p_tagline text,
  p_description text,
  p_theme text,
  p_kind text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_cta_label text,
  p_cta_href text,
  p_reward_multiplier numeric,
  p_published boolean,
  p_featured boolean
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
  v_before jsonb;
  v_after jsonb;
  v_published boolean := coalesce(p_published, false);
  v_featured boolean := coalesce(p_featured, false);
  v_multiplier numeric := coalesce(p_reward_multiplier, 1.00);
begin
  if v_user is null or not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  p_slug := lower(trim(coalesce(p_slug, '')));
  p_title := trim(coalesce(p_title, ''));
  p_tagline := trim(coalesce(p_tagline, ''));
  p_description := trim(coalesce(p_description, ''));
  p_cta_label := trim(coalesce(p_cta_label, 'Enter the arena'));
  p_cta_href := trim(coalesce(p_cta_href, '/play'));

  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug) > 80 then
    raise exception 'Slug must be lowercase words separated by hyphens';
  end if;

  if char_length(p_title) = 0 or char_length(p_title) > 90 then
    raise exception 'Title must be between 1 and 90 characters';
  end if;

  if char_length(p_tagline) > 220 then
    raise exception 'Tagline cannot exceed 220 characters';
  end if;

  if char_length(p_description) > 5000 then
    raise exception 'Description cannot exceed 5000 characters';
  end if;

  if p_theme is null or p_theme not in ('aurora', 'ember', 'frost', 'royal', 'neon') then
    raise exception 'Invalid event theme';
  end if;

  if p_kind is null or p_kind not in ('seasonal', 'challenge', 'community', 'tournament') then
    raise exception 'Invalid event kind';
  end if;

  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at then
    raise exception 'Event end must be after its start';
  end if;

  if char_length(p_cta_label) = 0 or char_length(p_cta_label) > 40 then
    raise exception 'CTA label must be between 1 and 40 characters';
  end if;

  if char_length(p_cta_href) = 0 or char_length(p_cta_href) > 300
    or (p_cta_href !~ '^/(?!/)' and p_cta_href !~ '^https?://') then
    raise exception 'CTA link must start with / or http(s)://';
  end if;

  if v_multiplier < 1 or v_multiplier > 5 then
    raise exception 'Reward multiplier must be between 1 and 5';
  end if;

  if exists (select 1 from public.platform_events where slug = p_slug and id is distinct from p_id) then
    raise exception 'That slug is already in use';
  end if;

  if p_id is not null then
    select public.event_summary(e) into v_before
    from public.platform_events e
    where e.id = p_id;

    if v_before is null then
      raise exception 'Event not found';
    end if;
  end if;

  if p_id is null then
    insert into public.platform_events (
      slug, title, tagline, description, theme, kind, starts_at, ends_at,
      cta_label, cta_href, reward_multiplier, published, featured, created_by
    )
    values (
      p_slug, p_title, p_tagline, p_description, p_theme, p_kind, p_starts_at, p_ends_at,
      p_cta_label, p_cta_href, v_multiplier, v_published, v_featured, v_user
    )
    returning id into v_id;
  else
    update public.platform_events
    set slug = p_slug,
        title = p_title,
        tagline = p_tagline,
        description = p_description,
        theme = p_theme,
        kind = p_kind,
        starts_at = p_starts_at,
        ends_at = p_ends_at,
        cta_label = p_cta_label,
        cta_href = p_cta_href,
        reward_multiplier = v_multiplier,
        published = v_published,
        featured = v_featured,
        updated_at = now()
    where id = p_id;

    v_id := p_id;
  end if;

  select public.event_summary(e) into v_after
  from public.platform_events e
  where e.id = v_id;

  insert into public.admin_audit_log (actor, key, before, after)
  values (v_user, case when p_id is null then 'event_create' else 'event_update' end, v_before, v_after);

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke all on function public.admin_upsert_event(uuid, text, text, text, text, text, text, timestamptz, timestamptz, text, text, numeric, boolean, boolean) from public, anon, authenticated;
grant execute on function public.admin_upsert_event(uuid, text, text, text, text, text, text, timestamptz, timestamptz, text, text, numeric, boolean, boolean) to authenticated;

create or replace function public.admin_delete_event(p_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_before jsonb;
begin
  if v_user is null or not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  select public.event_summary(e) into v_before
  from public.platform_events e
  where e.id = p_id;

  if v_before is null then
    raise exception 'Event not found';
  end if;

  delete from public.platform_events where id = p_id;

  insert into public.admin_audit_log (actor, key, before, after)
  values (v_user, 'event_delete', v_before, '{}'::jsonb);

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.admin_delete_event(uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_event(uuid) to authenticated;

insert into public.platform_events (
  slug, title, tagline, description, theme, kind, starts_at, ends_at,
  cta_label, cta_href, reward_multiplier, published, featured
)
values (
  'storm-surge',
  'Storm Surge',
  'Every ranked duel, room round, arena finish, and tournament prize pool pays double sparks.',
  $event$The storm is here. For a limited time, every completed ranked duel, room round, Battle Royale finish, and tournament prize pool pays double sparks. Diamonds from daily runs are boosted too.

Use the surge to stack sparks for the store, climb the arena, or finally unlock that cosmetic you have been eyeing. The boost is applied automatically by the server — no code, no coupon, no extra step.$event$,
  'ember',
  'challenge',
  now() - interval '6 hours',
  now() + interval '7 days',
  'Enter the arena',
  '/play',
  2.00,
  true,
  true
)
on conflict (slug) do nothing;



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
  v_multiplier numeric := public.active_event_multiplier();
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

  if v_multiplier > 1 then
    v_sparks := floor(v_sparks * v_multiplier)::int;
    v_diamonds := floor(v_diamonds * v_multiplier)::int;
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
create or replace function public.award_arena(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.battle_matches%rowtype;
  v_entry public.battle_entries%rowtype;
  v_total integer;
  v_rank integer;
  v_sparks integer := 0;
  v_diamonds integer := 0;
  v_awarded boolean := false;
  v_diamonds_balance integer;
  v_sparks_balance integer;
  v_multiplier numeric := public.active_event_multiplier();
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

  if v_match.status <> 'finished' then
    raise exception 'Arena is not finished';
  end if;

  -- Idempotent: a player can only be paid once for a match.
  if exists (
    select 1 from public.wallet_transactions
    where user_id = v_user and run_id = p_match_id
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

  select count(*) into v_total
  from public.battle_entries
  where match_id = p_match_id;

  -- Winner first, then later elimination, then total score.
  with ranked as (
    select id, row_number() over (
      order by (eliminated_round is null) desc,
               eliminated_round desc nulls last,
               total_score desc,
               handle asc
    ) as pos
    from public.battle_entries
    where match_id = p_match_id
  )
  select pos::int into v_rank from ranked where id = v_entry.id;

  if v_rank = 1 then
    v_sparks := 30;
  elsif v_rank <= (v_total + 1) / 2 then
    v_sparks := 15;
  else
    v_sparks := 5;
  end if;

  if v_multiplier > 1 then
    v_sparks := floor(v_sparks * v_multiplier)::int;
  end if;

  insert into public.wallet_transactions (user_id, run_id, mode, sparks, diamonds)
  values (v_user, p_match_id, 'battle-royale', v_sparks, v_diamonds)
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
    'sparks', case when v_awarded then v_sparks else 0 end,
    'diamonds', case when v_awarded then v_diamonds else 0 end,
    'wallet', jsonb_build_object(
      'diamonds', coalesce(v_diamonds_balance, 0),
      'sparks', coalesce(v_sparks_balance, 0)
    )
  );
end;
$$;

revoke all on function public.award_arena(uuid) from public, anon, authenticated;
grant execute on function public.award_arena(uuid) to authenticated;
create or replace function public.submit_room_result(
  p_room_id uuid,
  p_round_no integer,
  p_wpm integer,
  p_accuracy numeric,
  p_mistakes integer,
  p_seconds numeric
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_round public.room_rounds%rowtype;
  v_inserted boolean := false;
  v_score integer;
  v_min_seconds numeric;
  v_expected_chars numeric;
  v_max_wpm numeric;
  v_sparks integer := 0;
  v_room_rewards integer := 0;
  v_capped boolean := false;
  v_room_reward_cap constant integer := 12;
  v_multiplier numeric := public.active_event_multiplier();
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

  if v_room.status <> 'live' then
    raise exception 'The room is not live';
  end if;

  if v_room.current_round <> p_round_no then
    raise exception 'That round is already over';
  end if;

  select * into v_round
  from public.room_rounds
  where room_id = p_room_id and round_no = p_round_no;

  if not found then
    raise exception 'Round not found';
  end if;

  if now() < v_round.starts_at then
    raise exception 'The round has not started yet';
  end if;

  if now() > v_round.ends_at + interval '5 seconds' then
    raise exception 'The round is over';
  end if;

  if p_wpm is null or p_wpm < 0 or p_wpm > 400 then
    raise exception 'Invalid speed';
  end if;

  if p_accuracy is null or p_accuracy < 0 or p_accuracy > 100 then
    raise exception 'Invalid accuracy';
  end if;

  if p_mistakes is null or p_mistakes < 0 or p_mistakes > 10000 then
    raise exception 'Invalid mistakes';
  end if;

  if p_seconds is null or p_seconds < 0.5 or p_seconds > v_room.round_seconds + 5 then
    raise exception 'Invalid time';
  end if;

  -- No human can clear the text faster than 400 WPM.
  v_min_seconds := char_length(v_round.body) * 60.0 / 2000.0;
  if p_seconds + 0.25 < v_min_seconds then
    raise exception 'That result is faster than possible';
  end if;

  v_expected_chars := p_wpm * 5.0 * (p_seconds / 60.0);
  if v_expected_chars > char_length(v_round.body) + 12 then
    raise exception 'Result does not match the round text';
  end if;

  -- The claimed speed cannot beat the full text at the submitted time.
  v_max_wpm := char_length(v_round.body) * 60.0 / (5.0 * greatest(p_seconds, 0.5));
  if p_wpm > v_max_wpm + 2 then
    raise exception 'Result does not match the round text';
  end if;

  v_score := greatest(0, round(p_wpm * 5));

  insert into public.room_results (room_id, round_no, user_id, wpm, accuracy, mistakes, seconds, score)
  values (p_room_id, p_round_no, v_user, p_wpm, p_accuracy, p_mistakes, p_seconds, v_score)
  on conflict (room_id, round_no, user_id) do nothing;

  v_inserted := found;

  if v_inserted then
    update public.room_players
    set total_score = total_score + v_score
    where room_id = p_room_id and user_id = v_user;

    select count(*) into v_room_rewards
    from public.wallet_transactions
    where user_id = v_user
      and mode = 'room'
      and created_at >= date_trunc('day', now());

    v_capped := v_room_rewards >= v_room_reward_cap;

    if not v_capped and p_accuracy >= 80 then
      v_sparks := greatest(0, public.room_setting_int('sparksPerRace', 12));

      if v_multiplier > 1 then
        v_sparks := floor(v_sparks * v_multiplier)::int;
      end if;

      if v_sparks > 0 then
        insert into public.wallet_transactions (user_id, run_id, mode, sparks, diamonds)
        values (v_user, gen_random_uuid(), 'room', v_sparks, 0);

        update public.profiles
        set sparks = sparks + v_sparks,
            updated_at = now()
        where id = v_user;
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'inserted', v_inserted,
    'score', v_score,
    'sparks', v_sparks,
    'capped', v_capped
  );
end;
$$;

revoke all on function public.submit_room_result(uuid, integer, integer, numeric, integer, numeric) from public;
grant execute on function public.submit_room_result(uuid, integer, integer, numeric, integer, numeric) to authenticated;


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
  v_multiplier numeric := public.active_event_multiplier();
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

      if v_multiplier > 1 then
        v_sparks := floor(v_sparks * v_multiplier)::int;
        v_diamonds := floor(v_diamonds * v_multiplier)::int;
      end if;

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
grant execute on function public.finalize_tournament(uuid) to authenticated;

notify pgrst, 'reload schema';
