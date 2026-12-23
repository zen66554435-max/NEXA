import { http, need, httpError } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed', message: 'Method not allowed' });
  }
  need(ctx);
  if (!ctx.profile) throw httpError(403, 'profile_missing', 'Create your profile first.');

  const userId = req.body?.userId;
  if (!userId) throw httpError(400, 'user_required', 'User id is required.');
  if (userId === ctx.user.id) throw httpError(400, 'self_block', 'You cannot block yourself.');

  const { data: target } = await ctx.service.from('profiles').select('id').eq('id', userId).maybeSingle();
  if (!target) throw httpError(404, 'user_not_found', 'That account does not exist.');

  const { data: existing } = await ctx.service
    .from('blocks')
    .select('id')
    .eq('blocker_id', ctx.user.id)
    .eq('blocked_id', userId)
    .maybeSingle();

  if (existing) {
    const { error } = await ctx.service.from('blocks').delete().eq('id', existing.id);
    if (error) throw error;
    return res.status(200).json({ blocked: false });
  }

  const { error } = await ctx.service
    .from('blocks')
    .insert({ blocker_id: ctx.user.id, blocked_id: userId });
  if (error) throw error;

  // Blocking also severs the follow relationship in both directions.
  await ctx.service.from('follows').delete().or(`and(follower_id.eq.${ctx.user.id},followee_id.eq.${userId}),and(follower_id.eq.${userId},followee_id.eq.${ctx.user.id})`);

  return res.status(200).json({ blocked: true });
});
