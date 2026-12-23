create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text unique not null check (char_length(username) between 3 and 24),
 display_name text not null default '',
 bio text not null default '' check (char_length(bio) <= 160),
 avatar_url text, region text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.posts (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references public.profiles(id) on delete cascade,
 body text not null default '' check (char_length(body) <= 3000),
 media_url text, media_type text check (media_type in ('image','video') or media_type is null),
 visibility text not null default 'public' check (visibility in ('public','followers','private')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint posts_have_content check (char_length(trim(body)) > 0 or media_url is not null)
);
create table if not exists public.follows (
 follower_id uuid not null references public.profiles(id) on delete cascade,
 followed_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(), primary key (follower_id, followed_id),
 constraint no_self_follow check (follower_id <> followed_id)
);
create index if not exists posts_author_created_idx on public.posts(author_id,created_at desc);
create index if not exists posts_created_idx on public.posts(created_at desc);
create index if not exists follows_followed_idx on public.follows(followed_id);
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.follows enable row level security;
create policy "profiles readable by authenticated users" on public.profiles for select to authenticated using (true);
create policy "users create own profile" on public.profiles for insert to authenticated with check (auth.uid()=id);
create policy "users update own profile" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);
create policy "visible posts readable" on public.posts for select to authenticated using (visibility='public' or author_id=auth.uid() or (visibility='followers' and exists(select 1 from public.follows f where f.follower_id=auth.uid() and f.followed_id=author_id)));
create policy "users create own posts" on public.posts for insert to authenticated with check (author_id=auth.uid());
create policy "authors update own posts" on public.posts for update to authenticated using (author_id=auth.uid()) with check (author_id=auth.uid());
create policy "authors delete own posts" on public.posts for delete to authenticated using (author_id=auth.uid());
create policy "follows readable by authenticated users" on public.follows for select to authenticated using (true);
create policy "users follow as themselves" on public.follows for insert to authenticated with check (follower_id=auth.uid());
create policy "users unfollow as themselves" on public.follows for delete to authenticated using (follower_id=auth.uid());
-- Keep the trigger function outside exposed schemas. It is only invoked by the auth.users trigger.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $
declare
 requested_username text;
 safe_username text;
begin
 requested_username := coalesce(new.raw_user_meta_data ->> 'username', '');
 safe_username := lower(regexp_replace(requested_username, '[^a-zA-Z0-9_]', '', 'g'));
 if char_length(safe_username) < 3 then
   safe_username := 'user_' || substr(new.id::text, 1, 8);
 elsif char_length(safe_username) > 24 then
   safe_username := substr(safe_username, 1, 24);
 end if;
 insert into public.profiles(id, username, display_name)
 values (new.id, safe_username, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
 return new;
end;
$;
revoke all on function private.handle_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure private.handle_new_user();
