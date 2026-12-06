-- Keystorm — leave a Battle Royale lobby.
--
-- Before the host starts, a player can leave. If the host leaves, the lobby
-- hands off to the next joined human so the remaining players are not stuck.
-- The last player out cancels the empty match. Live matches cannot be left
-- this way; they are settled by the round clock.

create or replace function public.leave_arena(p_match_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_match public.battle_matches%rowtype;
  v_entry public.battle_entries%rowtype;
  v_remaining integer;
  v_next_host uuid;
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

  if v_match.status <> 'waiting' then
    raise exception 'Arena already started';
  end if;

  delete from public.battle_entries where id = v_entry.id;

  select count(*) into v_remaining
  from public.battle_entries
  where match_id = p_match_id;

  if v_remaining = 0 then
    update public.battle_matches
    set status = 'cancelled', finished_at = now()
    where id = p_match_id;
    return jsonb_build_object('left', true, 'cancelled', true);
  end if;

  if v_match.host_id = v_user then
    select user_id into v_next_host
    from public.battle_entries
    where match_id = p_match_id and user_id is not null
    order by created_at asc
    limit 1;

    if v_next_host is not null then
      update public.battle_matches
      set host_id = v_next_host
      where id = p_match_id;
    end if;
  end if;

  return jsonb_build_object('left', true, 'cancelled', false);
end;
$$;

revoke all on function public.leave_arena(uuid) from public, anon, authenticated;
grant execute on function public.leave_arena(uuid) to authenticated;

notify pgrst, 'reload schema';
