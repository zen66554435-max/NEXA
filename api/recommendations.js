import { http, httpError, hydrateVideos, publicProfile, blockedIdsFor, followingIdsFor } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method !== 'GET') throw httpError(405, 'method_not_allowed', 'Method not allowed');

  const blocked = await blockedIdsFor(ctx.user?.id);
  const following = await followingIdsFor(ctx.user?.id);
  const fset = new Set(following);

  const [{ data: profiles }, { data: videos }] = await Promise.all([
    ctx.service
      .from('profiles')
      .select('*')
      .is('banned_at', null)
      .order('likes_received', { ascending: false })
      .limit(24),
    ctx.service.from('videos').select('*').eq('status', 'ready').eq('visibility', 'public').limit(120),
  ]);

  const creators = (profiles || [])
    .filter((p) => p.id !== ctx.user?.id && !blocked.has(p.id) && !fset.has(p.id))
    .slice(0, 8)
    .map((p) => ({
      profile: publicProfile(p),
      is_following: false,
      reason: p.likes_received > 0 ? 'popular' : 'new',
    }));

  const tagCounts = new Map();
  for (const v of videos || []) {
    for (const tag of Array.isArray(v.hashtags) ? v.hashtags : []) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }
  const hashtags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  const trending = (videos || [])
    .filter((v) => !blocked.has(v.owner_id))
    .sort(
      (a, b) =>
        b.likes_count * 2 +
        b.comments_count * 3 +
        Math.log10(1 + b.views) -
        (a.likes_count * 2 + a.comments_count * 3 + Math.log10(1 + a.views)),
    )
    .slice(0, 6);

  return res.status(200).json({
    creators,
    hashtags,
    videos: await hydrateVideos(trending, ctx.user?.id),
  });
});
