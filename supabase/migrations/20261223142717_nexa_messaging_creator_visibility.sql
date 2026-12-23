drop policy if exists conversations_read_member on public.conversations;
create policy conversations_read_member on public.conversations
  for select to authenticated
  using (
    created_by = (select auth.uid()) or exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = id and cm.user_id = (select auth.uid())
    )
  );
