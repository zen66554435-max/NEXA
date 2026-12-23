create table if not exists public.live_rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  room_name text not null unique,
  title text not null check (char_length(title) between 1 and 100),
  status text not null default 'live' check (status in ('live', 'ended')),
  guest_user_id uuid references auth.users(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create index if not exists live_rooms_status_started_idx on public.live_rooms (status, started_at desc);
create index if not exists live_rooms_owner_status_idx on public.live_rooms (owner_id, status);
alter table public.live_rooms enable row level security;
create policy live_rooms_read_live_or_owner on public.live_rooms
  for select to authenticated
  using (status = 'live' or owner_id = (select auth.uid()) or guest_user_id = (select auth.uid()));
create policy live_rooms_insert_owner on public.live_rooms
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy live_rooms_update_owner on public.live_rooms
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
revoke all on table public.live_rooms from public, anon, authenticated;
grant select, insert, update on table public.live_rooms to authenticated;
