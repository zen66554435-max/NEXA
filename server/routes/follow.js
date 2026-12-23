import { http, need, httpError, bump, notify, service } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed', message: 'Method not allowed' });
  }
  need(ctx);
  if (!ctx.profile) throw httpError(403, 'profile_missing', 'Create your profile first.');

  const userId = req.body?.userId;
  if (!userId) throw httpError(400, 'user_required', 'User id is required.');
  if (userId === ctx.user.id) throw httpError(400, 'self_follow', 'You cannot follow yourself.');

  const { data: target } = await ctx.service.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (!target) throw httpError(404, 'user_not_found', 'That account does not exist.');
  if (target.banned_at) throw httpError(403, 'user_banned', 'That account is suspended.');

  const [b1, b2] = await Promise.all([
    ctx.service.from('blocks').select('id').eq('blocker_id', ctx.user.id).eq('blocked_id', userId).maybeSingle(),
    ctx.service.from('blocks').select('id').eq('blocker_id', userId).eq('blocked_id', ctx.user.id).maybeSingle(),
  ]);
  if (b1.data || b2.data) throw httpError(403, 'blocked', 'You cannot follow this account.');

  const { data: existing } = await ctx.service
    .from('follows')
    .select('id')
    .eq('follower_id', ctx.user.id)
    .eq('followee_id', userId)
    .maybeSingle();

  if (existing) {
    const { error } = await ctx.service.from('follows').delete().eq('id', existing.id);
    if (error) throw error;
    await bump('profiles', ctx.user.id, 'following_count', -1);
    await bump('profiles', userId, 'follower_count', -1);
    return res.status(200).json({ following: false, followerCount: await countOf(userId, 'follower_count') });
  }

  const { error } = await ctx.service
    .from('follows')
    .insert({ follower_id: ctx.user.id, followee_id: userId });
  if (error) throw error;
  await bump('profiles', ctx.user.id, 'following_count', 1);
  await bump('profiles', userId, 'follower_count', 1);
  await notify({ userId, actorId: ctx.user.id, type: 'follow' });
  return res.status(200).json({ following: true, followerCount: await countOf(userId, 'follower_count') });
});

async function countOf(userId, field) {
  const { data } = await service.from('profiles').select(field).eq('id', userId).maybeSingle();
  return data?.[field] || 0;
}
