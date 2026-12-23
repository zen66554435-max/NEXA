import { http, httpError, hydrateVideos, publicProfile, blockedIdsFor, followingIdsFor } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method !== 'GET') throw httpError(405, 'method_not_allowed', 'Method not allowed');

  const raw = String(req.query.q || '').trim();
  const q = raw.replace(/[%_,()]/g, '').slice(0, 40);
  if (!q) return res.status(200).json({ videos: [], users: [], tags: [], query: raw });

  const blocked = await blockedIdsFor(ctx.user?.id);
  const following = await followingIdsFor(ctx.user?.id);
  const fset = new Set(following);

  const [{ data: users }, { data: videoRows }, { data: tagRows }] = await Promise.all([
    ctx.service
      .from('profiles')
      .select('*')
      .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
      .is('banned_at', null)
      .limit(10),
    ctx.service
      .from('videos')
      .select('*')
      .eq('status', 'ready')
      .eq('visibility', 'public')
      .or(`caption.ilike.%${q}%`)
      .order('created_at', { ascending: false })
      .limit(12),
    ctx.service.from('videos').select('hashtags').eq('status', 'ready').limit(200),
  ]);

  const tagSet = new Set();
  for (const row of tagRows || []) {
    for (const tag of Array.isArray(row.hashtags) ? row.hashtags : []) {
      if (tag.includes(q.toLowerCase())) tagSet.add(tag);
    }
  }

  return res.status(200).json({
    query: q,
    users: (users || [])
      .filter((p) => !blocked.has(p.id))
      .map((p) => ({ ...publicProfile(p), is_following: fset.has(p.id), is_self: p.id === ctx.user?.id })),
    videos: await hydrateVideos((videoRows || []).filter((v) => !blocked.has(v.owner_id)), ctx.user?.id),
    tags: [...tagSet].slice(0, 10),
  });
});
