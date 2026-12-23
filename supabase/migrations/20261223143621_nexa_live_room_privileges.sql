create unique index if not exists live_rooms_one_active_per_owner
  on public.live_rooms (owner_id) where status = 'live';
revoke insert, update, delete on table public.live_rooms from public, anon, authenticated;
grant select on table public.live_rooms to authenticated;
