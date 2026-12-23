alter table public.videos
  add column if not exists provider text not null default 'supabase',
  add column if not exists mux_upload_id text,
  add column if not exists mux_asset_id text,
  add column if not exists mux_playback_id text,
  add column if not exists mux_playback_policy text;

alter table public.videos drop constraint if exists videos_provider_check;
alter table public.videos add constraint videos_provider_check
  check (provider in ('supabase', 'mux'));

alter table public.videos drop constraint if exists videos_mux_playback_policy_check;
alter table public.videos add constraint videos_mux_playback_policy_check
  check (mux_playback_policy is null or mux_playback_policy in ('public', 'signed'));

create unique index if not exists videos_mux_upload_id_unique
  on public.videos (mux_upload_id) where mux_upload_id is not null;
create unique index if not exists videos_mux_asset_id_unique
  on public.videos (mux_asset_id) where mux_asset_id is not null;
