import { http, need, httpError, bump, requireVideoAccess } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed', message: 'Method not allowed' });
  }
  need(ctx);
  const commentId = req.body?.commentId;
  if (!commentId) throw httpError(400, 'comment_required', 'Comment id is required.');

  const { data: comment } = await ctx.service
    .from('comments')
    .select('id, video_id, removed')
    .eq('id', commentId)
    .maybeSingle();
  if (!comment || comment.removed) throw httpError(404, 'comment_not_found', 'Comment not found.');
  await requireVideoAccess(ctx.service, comment.video_id, ctx.user);

  const { data: existing } = await ctx.service
    .from('comment_likes')
    .select('id')
    .eq('user_id', ctx.user.id)
    .eq('comment_id', commentId)
    .maybeSingle();

  if (existing) {
    const { error } = await ctx.service.from('comment_likes').delete().eq('id', existing.id);
    if (error) throw error;
    await bump('comments', commentId, 'likes_count', -1);
  } else {
    const { error } = await ctx.service
      .from('comment_likes')
      .insert({ user_id: ctx.user.id, comment_id: commentId });
    if (error) throw error;
    await bump('comments', commentId, 'likes_count', 1);
  }

  const { data: fresh } = await ctx.service
    .from('comments')
    .select('likes_count')
    .eq('id', commentId)
    .maybeSingle();
  return res.status(200).json({ active: !existing, count: fresh?.likes_count || 0 });
});
