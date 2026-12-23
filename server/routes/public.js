import { http, hydrateVideos, publicProfile } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method_not_allowed', message: 'Method not allowed' });
  }

  const [creators, videos] = await Promise.all([
    ctx.service.from('profiles').select('id, likes_received', { count: 'exact', head: true }).is('banned_at', null),
    ctx.service.from('videos').select('views, likes_count, comments_count').eq('status', 'ready'),
  ]);

  const stats = (videos.data || []).reduce(
    (acc, v) => ({
      views: acc.views + (v.views || 0),
      likes: acc.likes + (v.likes_count || 0),
      comments: acc.comments + (v.comments_count || 0),
    }),
    { views: 0, likes: 0, comments: 0 },
  );

  const [{ data: topVideos }, { data: topCreators }] = await Promise.all([
    ctx.service
      .from('videos')
      .select('*')
      .eq('status', 'ready')
      .eq('visibility', 'public')
      .order('likes_count', { ascending: false })
      .limit(6),
    ctx.service.from('profiles').select('*').is('banned_at', null).order('follower_count', { ascending: false }).limit(4),
  ]);

  return res.status(200).json({
    stats: {
      creators: creators.count || 0,
      videos: (videos.data || []).length,
      views: stats.views,
      likes: stats.likes,
      comments: stats.comments,
    },
    videos: await hydrateVideos(topVideos || [], ctx.user?.id),
    creators: (topCreators || []).map(publicProfile),
  });
});
