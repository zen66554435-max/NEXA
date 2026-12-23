import { http, need, httpError, bump, readVideoCount, requireVideoAccess } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed', message: 'Method not allowed' });
  }

  const videoId = req.body?.videoId;
  if (!videoId) throw httpError(400, 'video_required', 'Video id is required.');
  await requireVideoAccess(ctx.service, videoId, ctx.user);

  if (ctx.user) {
    const { error } = await ctx.service.from('shares').insert({ user_id: ctx.user.id, video_id: videoId });
    if (error) throw error;
    await bump('videos', videoId, 'shares_count', 1);
  }

  return res.status(200).json({
    ok: true,
    sharesCount: await readVideoCount(videoId, 'shares_count'),
    url: `${req.headers.origin || ''}/v/${videoId}`,
  });
});
