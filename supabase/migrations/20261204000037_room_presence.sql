-- Keystorm — room presence and stale-lobby cleanup.
--
-- A room is only listed while at least one human is actually present. Browsers
-- heartbeat while the room screen is open; rooms whose humans stopped
-- heartbeating are hidden immediately and deleted after a grace period.

alter table public.room_players
  add column if not exists last_seen_at timestamptz not null default now();

-- Existing seats start from their real join time, so abandoned rooms age out.
update public.room_players set last_seen_at = joined_at;

create or replace function public.room_heartbeat(p_room_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  update public.room_players
  set last_seen_at = now()
  where room_id = p_room_id and user_id = auth.uid() and not is_bot;
end;
$$;

revoke all on function public.room_heartbeat(uuid) from public, anon, authenticated;
grant execute on function public.room_heartbeat(uuid) to authenticated;

create or replace function public.cleanup_stale_rooms()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  delete from public.rooms r
  where not exists (
    select 1
    from public.room_players p
    where p.room_id = r.id
      and not p.is_bot
      and p.last_seen_at > now() - interval '10 minutes'
  );
end;
$$;

revoke all on function public.cleanup_stale_rooms() from public, anon, authenticated;
grant execute on function public.cleanup_stale_rooms() to authenticated;

create or replace view public.room_summaries
with (security_invoker = true)
as
select
  r.id,
  r.code,
  r.host_id,
  r.visibility,
  r.max_players,
  r.rounds,
  r.category,
  r.status,
  r.current_round,
  r.round_seconds,
  r.ring_at,
  r.created_at,
  r.started_at,
  r.finished_at,
  (select count(*)::int from public.room_players p where p.room_id = r.id) as player_count,
  coalesce(
    (select p.handle from public.room_players p where p.room_id = r.id and p.is_host limit 1),
    (select p.handle from public.room_players p
     where p.room_id = r.id and not p.is_bot order by p.joined_at asc limit 1)
  ) as host_handle,
  (
    not exists (
      select 1
      from public.room_players p
      where p.room_id = r.id
        and not p.is_bot
        and p.last_seen_at > now() - interval '2 minutes'
    )
  ) as stale
from public.rooms r
where exists (
  select 1 from public.room_players p
  where p.room_id = r.id and not p.is_bot
);

grant select on public.room_summaries to authenticated;

select public.cleanup_stale_rooms();

notify pgrst, 'reload schema';
