create table if not exists public.video_watch_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  event_type text not null check (event_type in ('progress', 'complete', 'replay', 'skip')),
  watched_ms integer not null default 0 check (watched_ms >= 0 and watched_ms <= 3600000),
  duration_ms integer not null default 0 check (duration_ms >= 0 and duration_ms <= 3600000),
  created_at timestamptz not null default now()
);

create index if not exists video_watch_events_user_created_idx
  on public.video_watch_events (user_id, created_at desc);
create index if not exists video_watch_events_video_created_idx
  on public.video_watch_events (video_id, created_at desc);

alter table public.video_watch_events enable row level security;

drop policy if exists video_watch_events_insert_self on public.video_watch_events;
create policy video_watch_events_insert_self
  on public.video_watch_events for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists video_watch_events_read_self on public.video_watch_events;
create policy video_watch_events_read_self
  on public.video_watch_events for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.video_watch_events from public, anon, authenticated;
grant select, insert on table public.video_watch_events to authenticated;
