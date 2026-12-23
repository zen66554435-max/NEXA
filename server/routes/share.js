import { http, need, httpError, bump, readVideoCount } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed', message: 'Method not allowed' });
  }

  const videoId = req.body?.videoId;
  if (!videoId) throw httpError(400, 'video_required', 'Video id is required.');
  const { data: video } = await ctx.service
    .from('videos')
    .select('id, status')
    .eq('id', videoId)
    .maybeSingle();
  if (!video || video.status !== 'ready') throw httpError(404, 'video_not_found', 'Video not found.');

  if (ctx.user) {
    const { error } = await ctx.supa.from('shares').insert({ user_id: ctx.user.id, video_id: videoId });
    if (error) throw error;
    await bump('videos', videoId, 'shares_count', 1);
  }

  return res.status(200).json({
    ok: true,
    sharesCount: await readVideoCount(videoId, 'shares_count'),
    url: `${req.headers.origin || ''}/v/${videoId}`,
  });
});
