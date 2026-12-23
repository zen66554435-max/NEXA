import { http, httpError, hydrateVideos, blockedIdsFor, followingIdsFor, hashSeed } from '../server/nexa.js';

function scoreVideo(v, followingSet) {
  const ageH = Math.max(0, (Date.now() - new Date(v.created_at).getTime()) / 3600000);
  const base =
    (v.likes_count || 0) * 2.2 +
    (v.comments_count || 0) * 3 +
    (v.shares_count || 0) * 4 +
    (v.saves_count || 0) * 2.5 +
    Math.log10(1 + (v.views || 0)) * 1.4 +
    Math.max(0, 72 - ageH) * 0.25;
  return base + (followingSet.has(v.owner_id) ? 4 : 0);
}

export default http(async (req, res, ctx) => {
  if (req.method !== 'GET') throw httpError(405, 'method_not_allowed', 'Method not allowed');

  const mode = ['foryou', 'following', 'suggested', 'new'].includes(req.query.mode)
    ? req.query.mode
    : 'foryou';
  const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
  const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 8));
  const lang = req.query.lang === 'ar' || req.query.lang === 'en' ? req.query.lang : 'all';

  const blocked = await blockedIdsFor(ctx.user?.id);
  const following = await followingIdsFor(ctx.user?.id);
  const followingSet = new Set(following);

  let pool = [];

  if (mode === 'following') {
    if (!ctx.user || following.length === 0) {
      return res.status(200).json({ items: [], nextOffset: 0, hasMore: false });
    }
    const { data, error } = await ctx.service
      .from('videos')
      .select('*')
      .in('owner_id', following)
      .eq('status', 'ready')
      .neq('visibility', 'private')
      .order('created_at', { ascending: false })
      .limit(80);
    if (error) throw error;
    pool = data || [];
  } else {
    const { data, error } = await ctx.service
      .from('videos')
      .select('*')
      .eq('status', 'ready')
      .eq('visibility', 'public')
      .order('created_at', { ascending: false })
      .limit(160);
    if (error) throw error;
    pool = data || [];
  }

  let candidates = pool.filter(
    (v) =>
      !blocked.has(v.owner_id) &&
      (mode === 'following' || lang === 'all' || v.lang === lang || !v.lang),
  );

  if (mode === 'suggested' && ctx.user) {
    candidates = candidates.filter((v) => v.owner_id !== ctx.user.id && !followingSet.has(v.owner_id));
  }
  if (mode === 'foryou' && ctx.user) {
    candidates = candidates.filter((v) => v.owner_id !== ctx.user.id);
  }

  if (mode === 'foryou' || mode === 'suggested') {
    const day = Math.floor(Date.now() / 86400000);
    const seed = `${ctx.user?.id || 'anon'}-${day}-${mode}`;
    candidates.sort((a, b) => {
      const diff = scoreVideo(b, followingSet) - scoreVideo(a, followingSet);
      if (Math.abs(diff) > 0.001) return diff;
      return hashSeed(a.id + seed) - hashSeed(b.id + seed);
    });
  }

  const slice = candidates.slice(offset, offset + limit);
  const items = await hydrateVideos(slice, ctx.user?.id);

  return res.status(200).json({
    items,
    nextOffset: offset + slice.length,
    hasMore: offset + slice.length < candidates.length,
    total: candidates.length,
  });
});
