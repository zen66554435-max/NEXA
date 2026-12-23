alter table public.profiles
  add column if not exists age_verified_at timestamptz;

create or replace function public.nexa_protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is not null and auth.uid() = old.id then
    new.role := old.role;
    new.is_verified := old.is_verified;
    new.banned_at := old.banned_at;
    new.follower_count := old.follower_count;
    new.following_count := old.following_count;
    new.video_count := old.video_count;
    new.likes_received := old.likes_received;
    new.age_verified_at := old.age_verified_at;
  end if;
  new.updated_at := now();
  return new;
end
$function$;
