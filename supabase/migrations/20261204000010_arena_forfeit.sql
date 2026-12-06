-- Keystorm — forfeit a live Battle Royale round.
--
-- Leaving a waiting lobby uses leave_arena. Once the clock is running, a
-- player who wants out can forfeit instead of silently disappearing: the
-- server marks them eliminated for the current round and resolves the round
-- with everyone else's real progress.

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
    raise exception 'Not a participant';
  end if;

  if v_match.status <> 'live' or v_entry.eliminated_round is not null then
    return public.arena_payload(p_match_id);
  end if;

  update public.battle_entries
  set eliminated_round = greatest(v_match.round, 1)
  where id = v_entry.id;

  perform public.finalize_arena(p_match_id);
  return public.arena_payload(p_match_id);
end;
$$;

revoke all on function public.forfeit_arena(uuid) from public, anon, authenticated;
grant execute on function public.forfeit_arena(uuid) to authenticated;

notify pgrst, 'reload schema';
