-- Keystorm — Battle Royale sparks rewards.
--
-- The arena server already owns placements, so the reward is computed from the
-- stored match, never from client input. One reward per player per match,
-- recorded in the wallet ledger for idempotency and auditability.
--
-- Casual BR pays Sparks only. Diamonds stay reserved for milestones/seasons
-- (see .documents/ECONOMY.md).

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

notify pgrst, 'reload schema';
