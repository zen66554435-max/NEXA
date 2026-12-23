-- Restrict direct browser updates to user-editable fields only.
-- Server-owned counters, moderation fields, storage paths and ownership remain
-- writable only through trusted server-side code using the service role.

REVOKE UPDATE ON TABLE public.videos FROM PUBLIC, anon, authenticated;
GRANT UPDATE (caption, hashtags, visibility, lang)
  ON TABLE public.videos TO authenticated;

REVOKE UPDATE ON TABLE public.comments FROM PUBLIC, anon, authenticated;
GRANT UPDATE (body)
  ON TABLE public.comments TO authenticated;
