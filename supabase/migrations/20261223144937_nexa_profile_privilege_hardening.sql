-- Prevent self-promotion and client-side mutation of server-owned profile fields.
REVOKE INSERT, UPDATE ON TABLE public.profiles FROM PUBLIC, anon, authenticated;

-- Keep profile creation limited to non-privileged identity fields. The role column
-- retains its database default ('user'); privileged fields remain server-managed.
GRANT INSERT (id, username, display_name, bio, preferred_lang)
  ON TABLE public.profiles TO authenticated;

-- Users may edit only their own public profile details under profiles_update_self RLS.
GRANT UPDATE (username, display_name, bio, avatar_url, website, preferred_lang)
  ON TABLE public.profiles TO authenticated;