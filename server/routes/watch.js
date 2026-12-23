import { http, need, httpError, requireVideoAccess } from '../server/nexa.js';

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

  const video = await requireVideoAccess(ctx.service, videoId, ctx.user);

  const { error } = await ctx.service.from('video_watch_events').insert({
    user_id: ctx.user.id,
    video_id: video.id,
    event_type: eventType,
    watched_ms: watched,
    duration_ms: duration,
  });
  if (error) throw error;
  return res.status(201).json({ ok: true });
});
