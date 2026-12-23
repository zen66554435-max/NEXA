export function scoreVideo(video, followingSet = new Set(), creatorAffinity = new Map(), tagAffinity = new Map(), now = Date.now()) {
  const ageHours = Math.max(0, (now - new Date(video.created_at).getTime()) / 3600000);
  const engagement =
    (video.likes_count || 0) * 2.2 +
    (video.comments_count || 0) * 3 +
    (video.shares_count || 0) * 4 +
    (video.saves_count || 0) * 2.5 +
    Math.log10(1 + (video.views || 0)) * 1.4;
  const freshness = Math.max(0, 72 - ageHours) * 0.25;
  const creatorSignal = (creatorAffinity.get(video.owner_id) || 0) * 0.35;
  const tagSignal = (Array.isArray(video.hashtags) ? video.hashtags : [])
    .reduce((sum, tag) => sum + (tagAffinity.get(String(tag).toLowerCase()) || 0), 0) * 0.45;
  return engagement + freshness + (followingSet.has(video.owner_id) ? 4 : 0) + creatorSignal + tagSignal;
}

export function diversifyVideos(videos) {
  const selected = [];
  const deferred = [];
  const creatorCounts = new Map();
  const tagCounts = new Map();

  for (const video of videos) {
    const tags = (Array.isArray(video.hashtags) ? video.hashtags : []).map((tag) => String(tag).toLowerCase());
    const dominantTag = tags[0] || '';
    const creatorCount = creatorCounts.get(video.owner_id) || 0;
    const tagCount = dominantTag ? tagCounts.get(dominantTag) || 0 : 0;
    if (creatorCount >= 2 || tagCount >= 3) {
      deferred.push(video);
      continue;
    }
    selected.push(video);
    creatorCounts.set(video.owner_id, creatorCount + 1);
    if (dominantTag) tagCounts.set(dominantTag, tagCount + 1);
  }
  return [...selected, ...deferred];
}
