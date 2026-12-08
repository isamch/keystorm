-- Cosmetics store: catalog, purchases, and equipped profile cosmetics.
--
-- Items are permanent unlocks bought with sparks or diamonds. A player can
-- equip one item per kind (title, name colour, avatar frame). Purchases are
-- atomic and write a wallet ledger row so the economy stays auditable.

create table if not exists public.store_items (
  id text primary key,
  kind text not null check (kind in ('title', 'color', 'frame')),
  name text not null,
  description text not null default '',
  value text not null,
  rarity text not null default 'common' check (rarity in ('common', 'rare', 'epic', 'legendary')),
  price_sparks integer not null default 0 check (price_sparks >= 0),
  price_diamonds integer not null default 0 check (price_diamonds >= 0),
  sort integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (price_sparks > 0 or price_diamonds > 0)
);

insert into public.store_items (id, kind, name, description, value, rarity, price_sparks, price_diamonds, sort)
values
  ('title-storm', 'title', 'Storm Chaser', 'For the typist who never lets the clock win.', 'Storm Chaser', 'common', 600, 0, 10),
  ('title-night', 'title', 'Night Shift', 'Late-night runs, quiet keys, no excuses.', 'Night Shift', 'rare', 900, 0, 20),
  ('title-ghost', 'title', 'Ghost Runner', 'Disappear at the starting line and reappear at the finish.', 'Ghost Runner', 'epic', 1400, 0, 30),
  ('title-alchemist', 'title', 'Word Alchemist', 'Turn a wall of text into pure speed.', 'Word Alchemist', 'epic', 0, 25, 40),
  ('title-legend', 'title', 'Keystorm Legend', 'The title that only the ladder remembers.', 'Keystorm Legend', 'legendary', 0, 60, 50),
  ('color-cyan', 'color', 'Cyan Ink', 'A cold, electric name colour.', '#38bdf8', 'common', 400, 0, 60),
  ('color-amber', 'color', 'Amber Ink', 'A warm name colour for steady hands.', '#f59e0b', 'common', 400, 0, 70),
  ('color-rose', 'color', 'Rose Ink', 'A sharp name colour with a soft edge.', '#fb7185', 'rare', 650, 0, 80),
  ('color-violet', 'color', 'Violet Ink', 'A deep name colour for night queues.', '#a78bfa', 'epic', 0, 15, 90),
  ('color-lime', 'color', 'Lime Ink', 'A loud name colour that refuses to blend in.', '#a3e635', 'epic', 0, 20, 100),
  ('frame-gold', 'frame', 'Gold Frame', 'A clean gold ring around your avatar.', 'gold', 'rare', 800, 0, 110),
  ('frame-ocean', 'frame', 'Ocean Frame', 'A cool blue ring for calm finishes.', 'ocean', 'rare', 700, 0, 120),
  ('frame-ember', 'frame', 'Ember Frame', 'A warm ring for players who run hot.', 'ember', 'epic', 0, 25, 130),
  ('frame-aurora', 'frame', 'Aurora Frame', 'A shifting ring for the top of the ladder.', 'aurora', 'legendary', 0, 40, 140)
on conflict (id) do nothing;

alter table public.profiles
  add column if not exists equipped_title text references public.store_items(id) on delete set null;
alter table public.profiles
  add column if not exists equipped_color text references public.store_items(id) on delete set null;
alter table public.profiles
  add column if not exists equipped_frame text references public.store_items(id) on delete set null;

create table if not exists public.store_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null references public.store_items(id) on delete cascade,
  price_sparks integer not null default 0 check (price_sparks >= 0),
  price_diamonds integer not null default 0 check (price_diamonds >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, item_id)
);

create index if not exists store_purchases_user_idx
  on public.store_purchases (user_id, created_at desc);

alter table public.store_items enable row level security;
alter table public.store_purchases enable row level security;

drop policy if exists "Players view their own purchases" on public.store_purchases;
create policy "Players view their own purchases"
  on public.store_purchases for select
  to authenticated
  using (auth.uid() = user_id);

-- Public profiles need the equipped cosmetics for the profile page.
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
  p.rp,
  p.equipped_title,
  p.equipped_color,
  p.equipped_frame,
  title_item.value as equipped_title_value,
  color_item.value as equipped_color_value,
  frame_item.value as equipped_frame_value
from public.profiles p
left join public.runs r on r.user_id = p.id
left join public.store_items title_item on title_item.id = p.equipped_title
left join public.store_items color_item on color_item.id = p.equipped_color
left join public.store_items frame_item on frame_item.id = p.equipped_frame
group by
  p.id,
  p.handle,
  p.display_name,
  p.country,
  p.created_at,
  p.rp,
  p.equipped_title,
  p.equipped_color,
  p.equipped_frame,
  title_item.value,
  color_item.value,
  frame_item.value;

grant select on public.player_leaderboard to anon, authenticated;

create or replace function public.get_store_state()
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_items jsonb;
  v_owned jsonb := '[]'::jsonb;
  v_equipped jsonb;
  v_wallet jsonb;
begin
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'kind', kind,
        'name', name,
        'description', description,
        'value', value,
        'rarity', rarity,
        'priceSparks', price_sparks,
        'priceDiamonds', price_diamonds
      )
      order by sort, name
    ),
    '[]'::jsonb
  )
  into v_items
  from public.store_items
  where active;

  if v_user is not null then
    select coalesce(jsonb_agg(item_id order by created_at), '[]'::jsonb)
      into v_owned
    from public.store_purchases
    where user_id = v_user;

    select
      jsonb_build_object(
        'title', equipped_title,
        'color', equipped_color,
        'frame', equipped_frame
      ),
      jsonb_build_object('sparks', sparks, 'diamonds', diamonds)
      into v_equipped, v_wallet
    from public.profiles
    where id = v_user;
  end if;

  return jsonb_build_object(
    'items', v_items,
    'owned', v_owned,
    'equipped', coalesce(v_equipped, jsonb_build_object('title', null, 'color', null, 'frame', null)),
    'wallet', coalesce(v_wallet, jsonb_build_object('sparks', 0, 'diamonds', 0))
  );
end;
$$;

revoke all on function public.get_store_state() from public, anon, authenticated;
grant execute on function public.get_store_state() to anon, authenticated;

create or replace function public.purchase_store_item(p_item_id text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_item public.store_items%rowtype;
  v_profile public.profiles%rowtype;
  v_purchase uuid;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if p_item_id is null or char_length(p_item_id) = 0 then
    raise exception 'Missing item';
  end if;

  select * into v_item from public.store_items where id = p_item_id and active;
  if not found then
    raise exception 'Item not found';
  end if;

  select * into v_profile from public.profiles where id = v_user for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  if exists (
    select 1 from public.store_purchases
    where user_id = v_user and item_id = p_item_id
  ) then
    return jsonb_build_object(
      'purchased', false,
      'owned', true,
      'itemId', p_item_id,
      'wallet', jsonb_build_object('sparks', v_profile.sparks, 'diamonds', v_profile.diamonds)
    );
  end if;

  if v_profile.sparks < v_item.price_sparks or v_profile.diamonds < v_item.price_diamonds then
    raise exception 'Not enough sparks or diamonds';
  end if;

  begin
    insert into public.store_purchases (user_id, item_id, price_sparks, price_diamonds)
    values (v_user, p_item_id, v_item.price_sparks, v_item.price_diamonds)
    returning id into v_purchase;
  exception
    when unique_violation then
      return jsonb_build_object(
        'purchased', false,
        'owned', true,
        'itemId', p_item_id,
        'wallet', jsonb_build_object('sparks', v_profile.sparks, 'diamonds', v_profile.diamonds)
      );
  end;

  update public.profiles
  set sparks = sparks - v_item.price_sparks,
      diamonds = diamonds - v_item.price_diamonds,
      updated_at = now()
  where id = v_user
  returning * into v_profile;

  insert into public.wallet_transactions (user_id, run_id, mode, sparks, diamonds)
  values (v_user, v_purchase, 'store', v_item.price_sparks, v_item.price_diamonds)
  on conflict (user_id, run_id) do nothing;

  return jsonb_build_object(
    'purchased', true,
    'owned', true,
    'itemId', p_item_id,
    'wallet', jsonb_build_object('sparks', v_profile.sparks, 'diamonds', v_profile.diamonds)
  );
end;
$$;

revoke all on function public.purchase_store_item(text) from public, anon, authenticated;
grant execute on function public.purchase_store_item(text) to authenticated;

create or replace function public.equip_store_item(p_item_id text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_item public.store_items%rowtype;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_item from public.store_items where id = p_item_id and active;
  if not found then
    raise exception 'Item not found';
  end if;

  if not exists (
    select 1 from public.store_purchases
    where user_id = v_user and item_id = p_item_id
  ) then
    raise exception 'You do not own this item';
  end if;

  if v_item.kind = 'title' then
    update public.profiles set equipped_title = p_item_id, updated_at = now() where id = v_user;
  elsif v_item.kind = 'color' then
    update public.profiles set equipped_color = p_item_id, updated_at = now() where id = v_user;
  else
    update public.profiles set equipped_frame = p_item_id, updated_at = now() where id = v_user;
  end if;

  return public.get_store_state();
end;
$$;

revoke all on function public.equip_store_item(text) from public, anon, authenticated;
grant execute on function public.equip_store_item(text) to authenticated;

create or replace function public.unequip_store_kind(p_kind text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if p_kind is null or p_kind not in ('title', 'color', 'frame') then
    raise exception 'Invalid cosmetic kind';
  end if;

  update public.profiles
  set equipped_title = case when p_kind = 'title' then null else equipped_title end,
      equipped_color = case when p_kind = 'color' then null else equipped_color end,
      equipped_frame = case when p_kind = 'frame' then null else equipped_frame end,
      updated_at = now()
  where id = v_user;

  return public.get_store_state();
end;
$$;

revoke all on function public.unequip_store_kind(text) from public, anon, authenticated;
grant execute on function public.unequip_store_kind(text) to authenticated;

-- The store used to be a reserved flag. It is live now, so enable it on
-- existing installs that still carry the old default.
update public.game_settings
set data = jsonb_set(data, '{flags,store}', 'true'::jsonb, true)
where data ? 'flags'
  and data #>> '{flags,store}' = 'false';

notify pgrst, 'reload schema';
