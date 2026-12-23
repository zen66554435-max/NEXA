drop policy if exists messages_update_own on public.messages;
create policy messages_update_own on public.messages
  for update to authenticated
  using (
    sender_id = (select auth.uid()) and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = messages.conversation_id and cm.user_id = (select auth.uid())
    )
  )
  with check (
    sender_id = (select auth.uid()) and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = messages.conversation_id and cm.user_id = (select auth.uid())
    )
  );

revoke update on table public.messages from public, anon, authenticated;
grant update (body, edited_at) on table public.messages to authenticated;
