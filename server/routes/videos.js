import {
  http,
  need,
  needRole,
  httpError,
  BUCKET,
  hydrateVideos,
  parseHashtags,
  containsBanned,
  cleanText,
  bump,
  mediaPublicUrl,
  removeVideo,
  requireVideoAccess,
  blockedIdsFor,
} from '../server/nexa.js';

const VISIBILITIES = ['public', 'followers', 'private'];

async function storedObject(service, path) {
  if (!path || typeof path !== 'string' || path.includes('..')) return null;
  const parts = path.split('/');
  const dir = parts.slice(0, -1).join('/');
  const file = parts[parts.length - 1];
  if (!dir || !file) return null;
  const { data, error } = await service.storage.from(BUCKET).list(dir, { search: file, limit: 10 });
  if (error) return null;
  return (data || []).find((o) => o.name === file) || null;
}

async function processVideo(service, video) {
  const object = await storedObject(service, video.storage_path);
  if (!object) {
    await service
      .from('videos')
      .update({ status: 'failed', fail_reason: 'stored_file_missing', processed_at: new Date().toISOString() })
      .eq('id', video.id);
    return { status: 'failed', reason: 'stored_file_missing' };
  }

  if (containsBanned(video.caption)) {
    await service
      .from('videos')
      .update({ status: 'failed', fail_reason: 'caption_rejected', processed_at: new Date().toISOString() })
      .eq('id', video.id);
    return { status: 'failed', reason: 'caption_rejected' };
  }

  const poster = video.poster_path ? await storedObject(service, video.poster_path) : null;
  await service
    .from('videos')
    .update({
      status: 'ready',
      size_bytes: object.metadata?.size || video.size_bytes || 0,
      poster_url: video.poster_path ? mediaPublicUrl(video.poster_path) : null,
      processed_at: new Date().toISOString(),
    })
    .eq('id', video.id);
  return { status: 'ready', posterFound: !!poster };
}

export default http(async (req, res, ctx) => {
  if (req.method === 'POST') {
    need(ctx);
    if (!ctx.profile) throw httpError(403, 'profile_missing', 'Create your profile before uploading.');
    const body = req.body || {};
    const storagePath = String(body.storage_path || '');
    const posterPath = body.poster_path ? String(body.poster_path) : null;

    if (!storagePath.startsWith(`${ctx.user.id}/videos/`)) {
      throw httpError(403, 'storage_forbidden', 'Video must be uploaded to your own media folder.');
    }
    if (posterPath && !posterPath.startsWith(`${ctx.user.id}/images/`)) {
      throw httpError(403, 'storage_forbidden', 'Poster must be uploaded to your own media folder.');
    }
    const caption = cleanText(body.caption, 300);
    if (containsBanned(caption)) {
      throw httpError(422, 'caption_rejected', 'Your caption was rejected by the safety filter.');
    }
    const visibility = VISIBILITIES.includes(body.visibility) ? body.visibility : 'public';
    if (visibility !== 'public') {
      throw httpError(503, 'restricted_upload_requires_signed_playback', 'Followers-only and private videos require signed Mux playback. Configure Mux or choose Public visibility.');
    }
    const lang = body.lang === 'en' ? 'en' : 'ar';

    const object = await storedObject(ctx.service, storagePath);
    if (!object) throw httpError(400, 'file_not_found', 'Uploaded file was not found in storage.');

    const row = {
      owner_id: ctx.user.id,
      caption,
      hashtags: parseHashtags(caption),
      lang,
      visibility,
      status: 'processing',
      storage_path: storagePath,
      poster_path: posterPath,
      video_url: mediaPublicUrl(storagePath),
      poster_url: posterPath ? mediaPublicUrl(posterPath) : null,
      duration_sec: Number(body.duration_sec) || null,
      width: Number(body.width) || null,
      height: Number(body.height) || null,
      size_bytes: object.metadata?.size || Number(body.size_bytes) || null,
    };

    const { data: created, error } = await ctx.service.from('videos').insert(row).select('*').single();
    if (error) throw error;

    const result = await processVideo(ctx.service, created);
    if (result.status === 'ready') {
      await bump('profiles', ctx.user.id, 'video_count', 1);
    }

    const { data: fresh } = await ctx.service.from('videos').select('*').eq('id', created.id).maybeSingle();
    const [dto] = await hydrateVideos([fresh], ctx.user.id);
    return res.status(201).json({ video: dto, processing: result });
  }

  if (req.method === 'GET') {
    const { id, mine, owner, offset = '0', limit = '12' } = req.query;
    const off = Math.max(0, parseInt(offset, 10) || 0);
    const lim = Math.min(30, Math.max(1, parseInt(limit, 10) || 12));

    if (id) {
      const v = await requireVideoAccess(ctx.service, id, ctx.user);
      const [dto] = await hydrateVideos([v], ctx.user?.id);
      return res.status(200).json({ video: dto });
    }

    if (mine === '1') {
      need(ctx);
      const { data, error } = await ctx.service
        .from('videos')
        .select('*')
        .eq('owner_id', ctx.user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const items = await hydrateVideos(data || [], ctx.user.id);
      return res.status(200).json({ items });
    }

    if (req.query.liked === '1' || req.query.saved === '1') {
      need(ctx);
      const table = req.query.liked === '1' ? 'likes' : 'saves';
      const { data: rows } = await ctx.service
        .from(table)
        .select('video_id')
        .eq('user_id', ctx.user.id)
        .order('created_at', { ascending: false })
        .limit(80);
      const ids = (rows || []).map((r) => r.video_id);
      if (!ids.length) return res.status(200).json({ items: [] });
      const { data: vids } = await ctx.service
        .from('videos')
        .select('*')
        .in('id', ids)
        .eq('status', 'ready');
      const items = await hydrateVideos(vids || [], ctx.user.id);
      const order = new Map(ids.map((id, index) => [id, index]));
      items.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
      return res.status(200).json({ items });
    }

    if (owner) {
      let query = ctx.service
        .from('videos')
        .select('*')
        .eq('owner_id', owner)
        .eq('status', 'ready')
        .order('created_at', { ascending: false })
        .range(off, off + lim - 1);
      if (ctx.user?.id !== owner) {
        const blocked = await blockedIdsFor(ctx.user?.id, ctx.service);
        if (blocked.has(String(owner))) return res.status(200).json({ items: [], nextOffset: 0, hasMore: false });
        let canSeeFollowersOnly = false;
        if (ctx.user?.id) {
          const { data: follow, error: followError } = await ctx.service
            .from('follows')
            .select('id')
            .eq('follower_id', ctx.user.id)
            .eq('followee_id', owner)
            .maybeSingle();
          if (followError) throw followError;
          canSeeFollowersOnly = Boolean(follow);
        }
        query = query.in('visibility', canSeeFollowersOnly ? ['public', 'followers'] : ['public']);
      }
      const { data, error } = await query;
      if (error) throw error;
      const items = await hydrateVideos(data || [], ctx.user?.id);
      return res.status(200).json({ items, nextOffset: off + items.length, hasMore: items.length === lim });
    }

    throw httpError(400, 'missing_param', 'Provide id, mine or owner.');
  }

  if (req.method === 'PATCH') {
    need(ctx);
    const { id, caption, visibility, lang } = req.body || {};
    const { data: v } = await ctx.service.from('videos').select('*').eq('id', id).maybeSingle();
    if (!v) throw httpError(404, 'video_not_found', 'Video not found.');
    if (v.owner_id !== ctx.user.id) throw httpError(403, 'forbidden', 'You can only edit your own videos.');

    const patch = {};
    if (caption !== undefined) {
      const text = cleanText(caption, 300);
      if (containsBanned(text)) throw httpError(422, 'caption_rejected', 'Caption rejected by the safety filter.');
      patch.caption = text;
      patch.hashtags = parseHashtags(text);
    }
    if (VISIBILITIES.includes(visibility)) patch.visibility = visibility;
    if (lang === 'ar' || lang === 'en') patch.lang = lang;

    const { data, error } = await ctx.service.from('videos').update(patch).eq('id', id).select('*').single();
    if (error) throw error;
    const [dto] = await hydrateVideos([data], ctx.user.id);
    return res.status(200).json({ video: dto });
  }

  if (req.method === 'DELETE') {
    need(ctx);
    const { id } = req.body || {};
    const { data: v } = await ctx.service.from('videos').select('*').eq('id', id).maybeSingle();
    if (!v) throw httpError(404, 'video_not_found', 'Video not found.');
    const isModerator = ['moderator', 'admin'].includes(ctx.profile?.role);
    if (v.owner_id !== ctx.user.id && !isModerator) {
      throw httpError(403, 'forbidden', 'You can only delete your own videos.');
    }

    for (const path of [v.storage_path, v.poster_path]) {
      if (!path) continue;
      const parts = path.split('/');
      const dir = parts.slice(0, -1).join('/');
      const file = parts[parts.length - 1];
      await ctx.service.storage.from(BUCKET).remove([`${dir}/${file}`]);
    }
    await ctx.service.from('videos').delete().eq('id', v.id);
    await bump('profiles', v.owner_id, 'video_count', -1);
    return res.status(200).json({ ok: true });
  }

  throw httpError(405, 'method_not_allowed', 'Method not allowed');
});
