import { http, need, httpError } from '../server/nexa.js';

const EVENT_TYPES = new Set(['progress', 'complete', 'replay', 'skip']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default http(async (req, res, ctx) => {
  if (req.method !== 'POST') throw httpError(405, 'method_not_allowed', 'Method not allowed');
  need(ctx);

  const { videoId, eventType, watchedMs = 0, durationMs = 0 } = req.body || {};
  if (!UUID.test(String(videoId || ''))) throw httpError(400, 'video_id_invalid', 'Invalid video id.');
  if (!EVENT_TYPES.has(eventType)) throw httpError(400, 'event_invalid', 'Invalid watch event.');

  const watched = Math.max(0, Math.min(3600000, Math.floor(Number(watchedMs) || 0)));
  const duration = Math.max(0, Math.min(3600000, Math.floor(Number(durationMs) || 0)));
  if (watched > duration && duration > 0) throw httpError(400, 'watch_duration_invalid', 'Invalid watch duration.');

  const { data: video, error: videoError } = await ctx.service
    .from('videos')
    .select('id, owner_id, status, visibility')
    .eq('id', videoId)
    .maybeSingle();
  if (videoError) throw videoError;
  if (!video || video.status !== 'ready') throw httpError(404, 'video_not_found', 'Video not found.');

  if (video.visibility === 'private' && video.owner_id !== ctx.user.id) {
    throw httpError(403, 'video_private', 'This video is private.');
  }
  if (video.visibility === 'followers' && video.owner_id !== ctx.user.id) {
    const { data: follow } = await ctx.service
      .from('follows')
      .select('id')
      .eq('follower_id', ctx.user.id)
      .eq('followee_id', video.owner_id)
      .maybeSingle();
    if (!follow) throw httpError(403, 'followers_only', 'Follow this creator to watch.');
  }

  const { error } = await ctx.supa.from('video_watch_events').insert({
    user_id: ctx.user.id,
    video_id: video.id,
    event_type: eventType,
    watched_ms: watched,
    duration_ms: duration,
  });
  if (error) throw error;
  return res.status(201).json({ ok: true });
});
