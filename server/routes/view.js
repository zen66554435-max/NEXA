import { http, httpError, bump, requireVideoAccess } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed', message: 'Method not allowed' });
  }

  const videoId = req.body?.videoId;
  if (!videoId) throw httpError(400, 'video_required', 'Video id is required.');
  await requireVideoAccess(ctx.service, videoId, ctx.user);

  if (ctx.user) {
    const since = new Date(Date.now() - 6 * 3600 * 1000).toISOString();
    const { data: recent } = await ctx.service
      .from('video_views')
      .select('id')
      .eq('video_id', videoId)
      .eq('user_id', ctx.user.id)
      .gt('created_at', since)
      .maybeSingle();
    if (recent) return res.status(200).json({ ok: true, counted: false });
  }

  await ctx.service.from('video_views').insert({ video_id: videoId, user_id: ctx.user?.id || null });
  await bump('videos', videoId, 'views', 1);
  return res.status(200).json({ ok: true, counted: true });
});
