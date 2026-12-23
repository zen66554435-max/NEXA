import {
  http,
  need,
  httpError,
  publicProfile,
  cleanText,
  containsBanned,
  bump,
  notify,
  removeComment,
} from '../server/nexa.js';

async function hydrateComments(service, rows, userId, withReplies = true) {
  if (!rows?.length) return [];
  const ids = rows.map((r) => r.id);
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const [profiles, likes] = await Promise.all([
    service.from('profiles').select('*').in('id', userIds),
    userId
      ? service.from('comment_likes').select('comment_id').eq('user_id', userId).in('comment_id', ids)
      : { data: [] },
  ]);
  const pmap = new Map((profiles.data || []).map((p) => [p.id, p]));
  const likedSet = new Set((likes.data || []).map((r) => r.comment_id));

  const base = rows.map((r) => ({
    id: r.id,
    video_id: r.video_id,
    parent_id: r.parent_id,
    body: r.removed ? '' : r.body,
    likes_count: r.likes_count || 0,
    reply_count: r.reply_count || 0,
    removed: !!r.removed,
    created_at: r.created_at,
    user: publicProfile(pmap.get(r.user_id)),
    liked: likedSet.has(r.id),
    replies: [],
  }));

  if (!withReplies) return base;

  const { data: replies } = await service
    .from('comments')
    .select('*')
    .in('parent_id', ids)
    .eq('removed', false)
    .order('created_at', { ascending: true })
    .limit(200);
  const hydrated = await hydrateComments(service, replies || [], userId, false);
  const byParent = new Map();
  for (const r of hydrated) {
    if (!byParent.has(r.parent_id)) byParent.set(r.parent_id, []);
    byParent.get(r.parent_id).push(r);
  }
  return base.map((c) => ({ ...c, replies: (byParent.get(c.id) || []).slice(0, 2) }));
}

export default http(async (req, res, ctx) => {
  if (req.method === 'GET') {
    const { videoId, parentId, offset = '0', limit = '20' } = req.query;
    if (!videoId) throw httpError(400, 'video_required', 'Video id is required.');
    const off = Math.max(0, parseInt(offset, 10) || 0);
    const lim = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));

    if (parentId) {
      const { data, error } = await ctx.service
        .from('comments')
        .select('*')
        .eq('parent_id', parentId)
        .eq('video_id', videoId)
        .eq('removed', false)
        .order('created_at', { ascending: true })
        .range(off, off + lim - 1);
      if (error) throw error;
      const items = await hydrateComments(ctx.service, data || [], ctx.user?.id, false);
      return res.status(200).json({ items, hasMore: items.length === lim });
    }

    const { data, error } = await ctx.service
      .from('comments')
      .select('*')
      .eq('video_id', videoId)
      .is('parent_id', null)
      .eq('removed', false)
      .order('created_at', { ascending: false })
      .range(off, off + lim - 1);
    if (error) throw error;
    const { count } = await ctx.service
      .from('comments')
      .select('id', { count: 'exact', head: true })
      .eq('video_id', videoId)
      .eq('removed', false);
    const items = await hydrateComments(ctx.service, data || [], ctx.user?.id, true);
    return res.status(200).json({ items, total: count || 0, hasMore: items.length === lim });
  }

  if (req.method === 'POST') {
    need(ctx);
    if (!ctx.profile) throw httpError(403, 'profile_missing', 'Create your profile first.');
    const { videoId, body, parentId } = req.body || {};
    const text = cleanText(body, 500);
    if (!text) throw httpError(400, 'comment_empty', 'Comment cannot be empty.');
    if (containsBanned(text)) {
      throw httpError(422, 'comment_rejected', 'Your comment was rejected by the safety filter.');
    }

    const { data: video } = await ctx.service
      .from('videos')
      .select('id, owner_id, status')
      .eq('id', videoId)
      .maybeSingle();
    if (!video || video.status !== 'ready') throw httpError(404, 'video_not_found', 'Video not found.');

    let parent = null;
    if (parentId) {
      const { data: p } = await ctx.service.from('comments').select('*').eq('id', parentId).maybeSingle();
      if (!p || p.video_id !== videoId || p.removed) {
        throw httpError(400, 'parent_invalid', 'You cannot reply to that comment.');
      }
      if (p.parent_id) throw httpError(400, 'thread_depth', 'Replies only go one level deep.');
      parent = p;
    }

    const { data: created, error } = await ctx.supa
      .from('comments')
      .insert({
        video_id: videoId,
        user_id: ctx.user.id,
        parent_id: parent ? parent.id : null,
        body: text,
      })
      .select('*')
      .single();
    if (error) throw error;

    await bump('videos', videoId, 'comments_count', 1);
    if (parent) {
      await bump('comments', parent.id, 'reply_count', 1);
      await notify({
        userId: parent.user_id,
        actorId: ctx.user.id,
        type: 'reply',
        videoId,
        commentId: parent.id,
      });
    }
    await notify({ userId: video.owner_id, actorId: ctx.user.id, type: 'comment', videoId, commentId: created.id });

    const [dto] = await hydrateComments(ctx.service, [created], ctx.user.id, false);
    return res.status(201).json({ comment: dto });
  }

  if (req.method === 'DELETE') {
    need(ctx);
    const { id } = req.body || {};
    const { data: comment } = await ctx.service.from('comments').select('*').eq('id', id).maybeSingle();
    if (!comment) throw httpError(404, 'comment_not_found', 'Comment not found.');
    const isModerator = ['moderator', 'admin'].includes(ctx.profile?.role);
    if (comment.user_id !== ctx.user.id && !isModerator) {
      throw httpError(403, 'forbidden', 'You can only delete your own comments.');
    }
    await removeComment(comment.id, ctx.user.id);
    return res.status(200).json({ ok: true });
  }

  throw httpError(405, 'method_not_allowed', 'Method not allowed');
});
