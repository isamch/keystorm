revoke all on public.platform_events from anon, authenticated;
revoke all on function public.finalize_tournament(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
