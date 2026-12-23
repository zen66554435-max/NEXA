import { http, need, httpError, publicProfile } from '../server/nexa.js';

function text(value, max = 4000) {
  return String(value || '').replace(/<[^>]*>/g, '').trim().slice(0, max);
}

async function membership(service, conversationId, userId) {
  const { data, error } = await service
    .from('conversation_members')
    .select('conversation_id, role, last_read_at')
    .eq('conversation_id', conversationId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export default http(async (req, res, ctx) => {
  need(ctx);
  const service = ctx.service;
  const userId = ctx.user.id;

  if (req.method === 'GET') {
    const { conversationId } = req.query || {};
    const { data: memberships, error: memberError } = await service
      .from('conversation_members')
      .select('conversation_id, role, last_read_at')
      .eq('user_id', userId);
    if (memberError) throw memberError;

    const ids = (memberships || []).map((row) => row.conversation_id);
    if (conversationId) {
      if (!ids.includes(conversationId)) throw httpError(403, 'conversation_forbidden', 'You are not a member of this conversation.');
      const { data: messages, error } = await service
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .is('deleted_at', null)
        .order('created_at', { ascending: true })
        .limit(100);
      if (error) throw error;
      const senderIds = [...new Set((messages || []).map((message) => message.sender_id))];
      const { data: profiles } = senderIds.length
        ? await service.from('profiles').select('*').in('id', senderIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((profile) => [profile.id, publicProfile(profile)]));
      await service.from('conversation_members')
        .update({ last_read_at: new Date().toISOString() })
        .eq('conversation_id', conversationId)
        .eq('user_id', userId);
      return res.status(200).json({
        messages: (messages || []).map((message) => ({ ...message, sender: profileMap.get(message.sender_id) || null })),
      });
    }

    if (!ids.length) return res.status(200).json({ conversations: [] });
    const [{ data: conversations, error: convError }, { data: allMembers }, { data: latestMessages }] = await Promise.all([
      service.from('conversations').select('*').in('id', ids).order('created_at', { ascending: false }),
      service.from('conversation_members').select('conversation_id,user_id,role').in('conversation_id', ids),
      service.from('messages').select('*').in('conversation_id', ids).order('created_at', { ascending: false }).limit(Math.min(500, ids.length * 10)),
    ]);
    if (convError) throw convError;
    const participantIds = [...new Set((allMembers || []).map((row) => row.user_id))];
    const { data: profiles } = participantIds.length
      ? await service.from('profiles').select('*').in('id', participantIds)
      : { data: [] };
    const profileMap = new Map((profiles || []).map((profile) => [profile.id, publicProfile(profile)]));
    const lastByConversation = new Map();
    for (const message of latestMessages || []) {
      if (!lastByConversation.has(message.conversation_id)) lastByConversation.set(message.conversation_id, message);
    }
    const memberMap = new Map();
    for (const member of allMembers || []) {
      if (!memberMap.has(member.conversation_id)) memberMap.set(member.conversation_id, []);
      memberMap.get(member.conversation_id).push(member);
    }
    return res.status(200).json({
      conversations: (conversations || []).map((conversation) => {
        const members = (memberMap.get(conversation.id) || []).map((member) => ({
          user_id: member.user_id,
          role: member.role,
          profile: profileMap.get(member.user_id) || null,
        }));
        const other = members.find((member) => member.user_id !== userId);
        return {
          ...conversation,
          members,
          title: conversation.title || other?.profile?.display_name || other?.profile?.username || 'Conversation',
          last_message: lastByConversation.get(conversation.id) || null,
        };
      }),
    });
  }

  if (req.method === 'POST') {
    const { action } = req.body || {};
    if (action === 'create') {
      const recipientUsername = text(req.body?.recipientUsername, 24).replace(/^@/, '').toLowerCase();
      if (!recipientUsername) throw httpError(400, 'recipient_required', 'Enter a username.');
      const { data: recipient, error: recipientError } = await service
        .from('profiles')
        .select('*')
        .eq('username', recipientUsername)
        .maybeSingle();
      if (recipientError) throw recipientError;
      if (!recipient || recipient.id === userId || recipient.banned_at) {
        throw httpError(404, 'recipient_not_found', 'That account cannot receive messages.');
      }
      const [{ data: blockA }, { data: blockB }] = await Promise.all([
        service.from('blocks').select('id').eq('blocker_id', userId).eq('blocked_id', recipient.id).maybeSingle(),
        service.from('blocks').select('id').eq('blocker_id', recipient.id).eq('blocked_id', userId).maybeSingle(),
      ]);
      if (blockA || blockB) throw httpError(403, 'messaging_blocked', 'Messaging is unavailable for this account.');

      const { data: ownMemberships } = await service
        .from('conversation_members')
        .select('conversation_id')
        .eq('user_id', userId);
      const ownIds = (ownMemberships || []).map((row) => row.conversation_id);
      if (ownIds.length) {
        const { data: shared } = await service
          .from('conversation_members')
          .select('conversation_id')
          .eq('user_id', recipient.id)
          .in('conversation_id', ownIds);
        const candidateIds = [...new Set((shared || []).map((row) => row.conversation_id))];
        if (candidateIds.length) {
          const { data: existing } = await service
            .from('conversations')
            .select('id')
            .eq('is_group', false)
            .in('id', candidateIds)
            .limit(1)
            .maybeSingle();
          if (existing) return res.status(200).json({ conversationId: existing.id });
        }
      }

      const { data: conversation, error: createError } = await service
        .from('conversations')
        .insert({ created_by: userId, is_group: false })
        .select('id')
        .single();
      if (createError) throw createError;
      const { error: membersError } = await service.from('conversation_members').insert([
        { conversation_id: conversation.id, user_id: userId, role: 'owner' },
        { conversation_id: conversation.id, user_id: recipient.id, role: 'member' },
      ]);
      if (membersError) throw membersError;
      return res.status(201).json({ conversationId: conversation.id });
    }

    if (action === 'send') {
      const conversationId = String(req.body?.conversationId || '');
      const body = text(req.body?.body, 4000);
      if (!conversationId || !body) throw httpError(400, 'message_invalid', 'Write a message first.');
      if (!(await membership(service, conversationId, userId))) {
        throw httpError(403, 'conversation_forbidden', 'You are not a member of this conversation.');
      }
      const { data: message, error } = await service
        .from('messages')
        .insert({ conversation_id: conversationId, sender_id: userId, body })
        .select('*')
        .single();
      if (error) throw error;
      return res.status(201).json({ message });
    }

    throw httpError(400, 'action_invalid', 'Unsupported messages action.');
  }

  throw httpError(405, 'method_not_allowed', 'Method not allowed');
});
