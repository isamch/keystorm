-- Keystorm — public Battle Royale history for profiles.
--
-- The battle_* tables are RLS-locked for the client (RPCs own the flow), so the
-- profile page reads a narrow, public-safe projection through this function:
-- placement, player count, score and average accuracy for finished matches.

create or replace function public.get_arena_history(
  p_handle text,
  p_limit integer default 8
)
returns jsonb
language sql
security definer set search_path = public
stable
as $$
  with history as (
    select
      m.id as match_id,
      m.finished_at,
      m.rounds,
      e.id as entry_id,
      e.handle,
      e.eliminated_round,
      e.total_score,
      count(*) over (partition by m.id) as total_players,
      row_number() over (
        partition by m.id
        order by (e.eliminated_round is null) desc,
                 e.eliminated_round desc nulls last,
                 e.total_score desc,
                 e.handle asc
      ) as placement
    from public.battle_entries e
    join public.battle_matches m on m.id = e.match_id
    where m.status = 'finished'
      and exists (
        select 1
        from public.battle_entries me
        where me.match_id = m.id
          and lower(me.handle) = lower(coalesce(p_handle, ''))
      )
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'matchId', h.match_id,
    'finishedAt', h.finished_at,
    'rounds', h.rounds,
    'placement', h.placement,
    'totalPlayers', h.total_players,
    'totalScore', h.total_score,
    'won', h.eliminated_round is null,
    'accuracy', coalesce((
      select round(avg(s.accuracy), 1)
      from public.battle_round_scores s
      where s.match_id = h.match_id and s.entry_id = h.entry_id
    ), 0)
  ) order by h.finished_at desc), '[]'::jsonb)
  from (
    select * from history
    where lower(handle) = lower(coalesce(p_handle, ''))
    order by finished_at desc
    limit greatest(1, least(coalesce(p_limit, 8), 20))
  ) h;
$$;

revoke all on function public.get_arena_history(text, integer) from public, anon, authenticated;
grant execute on function public.get_arena_history(text, integer) to anon, authenticated;

notify pgrst, 'reload schema';
