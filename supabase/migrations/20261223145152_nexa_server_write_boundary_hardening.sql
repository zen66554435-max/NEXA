-- All application data mutations must pass through the validated server API.
-- The server uses the service_role client after checking identity, ownership,
-- visibility, moderation rules, and related constraints. Browser clients retain
-- SELECT access under RLS, but cannot write directly around those checks.
REVOKE INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public
  FROM PUBLIC, anon, authenticated;

-- Profile creation and edits remain possible for non-privileged profile fields.
-- Privileged flags, counters, account status, timestamps, and role stay server-owned.
GRANT INSERT (id, username, display_name, bio, preferred_lang)
  ON TABLE public.profiles TO authenticated;
GRANT UPDATE (username, display_name, bio, avatar_url, website, preferred_lang)
  ON TABLE public.profiles TO authenticated;