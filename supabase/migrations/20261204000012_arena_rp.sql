-- Keystorm — Battle Royale rank points (RP), first pass.
--
-- Placement-based and server-computed, one settlement per player per match.
-- Winner +30, top half +10, bottom half -10 (floored at 0). Season resets are
-- a later step; for now RP is a single cumulative ladder per account.
--
-- Settlement is requested by the finished client, mirroring the sparks reward.
-- A future season/cron pass can call settle_arena_rp for stragglers.

alter table public.profiles
  add column if not exists rp integer not null default 0 check (rp >= 0);

alter table public.battle_entries
  add column if not exists rp_delta integer not null default 0,
  add column if not exists rp_settled boolean not null default false;

create or replace function public.get_my_rank()
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_rp integer;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select rp into v_rp from public.profiles where id = v_user;
  return jsonb_build_object('rp', coalesce(v_rp, 0));
end;
$$;

revoke all on function public.get_my_rank() from public, anon, authenticated;
grant execute on function public.get_my_rank() to authenticated;

create or replace function public.settle_arena_rp(p_match_id uuid)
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
  v_delta integer := 0;
  v_rp integer;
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

  select rp into v_rp from public.profiles where id = v_user;

  if v_entry.rp_settled then
    return jsonb_build_object(
      'settled', false,
      'rp', coalesce(v_rp, 0),
      'rpDelta', 0
    );
  end if;

  select count(*) into v_total
  from public.battle_entries
  where match_id = p_match_id;

  select pos into v_rank
  from (
    select
      id,
      (row_number() over (
        order by (eliminated_round is null) desc,
                 eliminated_round desc nulls last,
                 total_score desc,
                 handle asc
      ))::int as pos
    from public.battle_entries
    where match_id = p_match_id
  ) ranked
  where id = v_entry.id;

  if v_rank = 1 then
    v_delta := 30;
  elsif v_rank <= (v_total + 1) / 2 then
    v_delta := 10;
  else
    v_delta := -10;
  end if;

  update public.profiles
  set rp = greatest(0, rp + v_delta), updated_at = now()
  where id = v_user
  returning rp into v_rp;

  update public.battle_entries
  set rp_delta = v_delta, rp_settled = true
  where id = v_entry.id;

  return jsonb_build_object(
    'settled', true,
    'rp', coalesce(v_rp, 0),
    'rpDelta', v_delta
  );
end;
$$;

revoke all on function public.settle_arena_rp(uuid) from public, anon, authenticated;
grant execute on function public.settle_arena_rp(uuid) to authenticated;

notify pgrst, 'reload schema';
