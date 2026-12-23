import { http, httpError, hydrateVideos, publicProfile, blockedIdsFor, followingIdsFor } from '../server/nexa.js';
import { scoreVideo, diversifyVideos } from '../internal/recommendation-scoring.js';

async function loadWatchAffinity(service, userId) {
  const creatorAffinity = new Map();
  const tagAffinity = new Map();
  if (!userId) return { creatorAffinity, tagAffinity };

  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const { data: events, error } = await service
    .from('video_watch_events')
    .select('video_id,event_type,watched_ms')
    .eq('user_id', userId)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1200);
  if (error || !events?.length) return { creatorAffinity, tagAffinity };

  const ids = [...new Set(events.map((event) => event.video_id))];
  const { data: watchedVideos } = await service
    .from('videos')
    .select('id,owner_id,hashtags')
    .in('id', ids);
  const videoMap = new Map((watchedVideos || []).map((video) => [video.id, video]));

  for (const event of events) {
    const video = videoMap.get(event.video_id);
    if (!video) continue;
    let weight = 0;
    if (event.event_type === 'progress') weight = Math.min(3, (event.watched_ms || 0) / 10000);
    if (event.event_type === 'complete') weight = 5;
    if (event.event_type === 'replay') weight = 3;
    if (event.event_type === 'skip') weight = -3;
    if (video.owner_id) creatorAffinity.set(video.owner_id, (creatorAffinity.get(video.owner_id) || 0) + weight);
    for (const tag of Array.isArray(video.hashtags) ? video.hashtags : []) {
      const normalized = String(tag).toLowerCase();
      tagAffinity.set(normalized, (tagAffinity.get(normalized) || 0) + weight);
    }
  }

  return { creatorAffinity, tagAffinity };
}

export default http(async (req, res, ctx) => {
  if (req.method !== 'GET') throw httpError(405, 'method_not_allowed', 'Method not allowed');

  const blocked = await blockedIdsFor(ctx.user?.id);
  const following = await followingIdsFor(ctx.user?.id);
  const followingSet = new Set(following);

  const [{ data: profiles }, { data: videos }, affinity] = await Promise.all([
    ctx.service
      .from('profiles')
      .select('*')
      .is('banned_at', null)
      .order('likes_received', { ascending: false })
      .limit(24),
    ctx.service.from('videos').select('*').eq('status', 'ready').eq('visibility', 'public').limit(120),
    loadWatchAffinity(ctx.service, ctx.user?.id),
  ]);

  const creators = (profiles || [])
    .filter((profile) => profile.id !== ctx.user?.id && !blocked.has(profile.id) && !followingSet.has(profile.id))
    .slice(0, 8)
    .map((profile) => ({
      profile: publicProfile(profile),
      is_following: false,
      reason: profile.likes_received > 0 ? 'popular' : 'new',
    }));

  const tagCounts = new Map();
  for (const video of videos || []) {
    for (const tag of Array.isArray(video.hashtags) ? video.hashtags : []) {
      const normalized = String(tag).toLowerCase();
      tagCounts.set(normalized, (tagCounts.get(normalized) || 0) + 1);
    }
  }
  const hashtags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  const ranked = (videos || [])
    .filter((video) => !blocked.has(video.owner_id) && video.owner_id !== ctx.user?.id)
    .sort((a, b) =>
      scoreVideo(b, followingSet, affinity.creatorAffinity, affinity.tagAffinity) -
      scoreVideo(a, followingSet, affinity.creatorAffinity, affinity.tagAffinity),
    );
  const trending = diversifyVideos(ranked).slice(0, 6);

  return res.status(200).json({
    creators,
    hashtags,
    videos: await hydrateVideos(trending, ctx.user?.id),
  });
});
