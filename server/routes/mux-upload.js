import Mux from '@mux/ts';
import {
  http,
  need,
  httpError,
  cleanText,
  containsBanned,
  parseHashtags,
  mediaPublicUrl,
} from '../server/nexa.js';

const VISIBILITIES = ['public', 'followers', 'private'];

function muxConfigured() {
  return Boolean(
    process.env.MUX_TOKEN_ID &&
    process.env.MUX_TOKEN_SECRET &&
    process.env.MUX_SIGNING_KEY_ID &&
    process.env.MUX_SIGNING_PRIVATE_KEY &&
    process.env.MUX_WEBHOOK_SECRET
  );
}

function requestOrigin(req) {
  const origin = String(req.headers.origin || '');
  const allowed = new Set([
    process.env.NEXA_PUBLIC_URL,
    process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL : '',
    process.env.VERCEL_BRANCH_URL ? 'https://' + process.env.VERCEL_BRANCH_URL : '',
    ...(process.env.NEXA_ALLOWED_ORIGINS || '').split(',').map((item) => item.trim()),
  ].filter(Boolean));
  if (!origin || !allowed.has(origin)) {
    throw httpError(403, 'upload_origin_forbidden', 'This site origin is not allowed to upload.');
  }
  return origin;
}

export default http(async (req, res, ctx) => {
  if (req.method === 'GET') {
    return res.status(200).json({ configured: muxConfigured() });
  }
  if (req.method !== 'POST') throw httpError(405, 'method_not_allowed', 'Method not allowed');
  need(ctx);
  if (!ctx.profile) throw httpError(403, 'profile_missing', 'Create your profile before uploading.');

  const body = req.body || {};
  if (body.action === 'failed') {
    const videoId = String(body.videoId || '');
    const reason = cleanText(body.reason || 'Upload failed', 500);
    const { data: video, error: lookupError } = await ctx.service
      .from('videos').select('id,owner_id,provider').eq('id', videoId).maybeSingle();
    if (lookupError) throw lookupError;
    if (!video || video.owner_id !== ctx.user.id || video.provider !== 'mux') {
      throw httpError(404, 'video_not_found', 'Video not found.');
    }
    await ctx.service.from('videos').update({ status: 'failed', fail_reason: reason })
      .eq('id', videoId).eq('owner_id', ctx.user.id);
    return res.status(200).json({ ok: true });
  }

  if (body.action === 'poster') {
    const videoId = String(body.videoId || '');
    const posterPath = String(body.posterPath || '');
    if (!videoId || !posterPath.startsWith(ctx.user.id + '/images/')) {
      throw httpError(403, 'poster_forbidden', 'Invalid poster path.');
    }
    const { data: video, error: lookupError } = await ctx.service
      .from('videos')
      .select('id,owner_id,provider,visibility')
      .eq('id', videoId)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (!video || video.owner_id !== ctx.user.id || video.provider !== 'mux') {
      throw httpError(404, 'video_not_found', 'Video not found.');
    }
    if (video.visibility !== 'public') return res.status(200).json({ ok: true, skipped: true });
    const { error } = await ctx.service.from('videos')
      .update({ poster_path: posterPath, poster_url: mediaPublicUrl(posterPath) })
      .eq('id', videoId)
      .eq('owner_id', ctx.user.id);
    if (error) throw error;
    return res.status(200).json({ ok: true });
  }

  if (!muxConfigured()) {
    throw httpError(503, 'mux_not_configured', 'Mux upload is not configured. Supabase Storage remains active.');
  }

  const origin = requestOrigin(req);
  const caption = cleanText(body.caption, 300);
  if (containsBanned(caption)) {
    throw httpError(422, 'caption_rejected', 'Your caption was rejected by the safety filter.');
  }
  const visibility = VISIBILITIES.includes(body.visibility) ? body.visibility : 'public';
  const lang = body.lang === 'en' ? 'en' : 'ar';

  const row = {
    owner_id: ctx.user.id,
    caption,
    hashtags: parseHashtags(caption),
    lang,
    visibility,
    status: 'processing',
    provider: 'mux',
    mux_playback_policy: 'signed',
    storage_path: 'mux:pending',
    video_url: null,
    poster_url: null,
    duration_sec: Math.max(0, Number(body.duration_sec) || 0) || null,
    width: Math.max(0, Number(body.width) || 0) || null,
    height: Math.max(0, Number(body.height) || 0) || null,
    size_bytes: Math.max(0, Number(body.size_bytes) || 0) || null,
  };

  const { data: video, error: insertError } = await ctx.service
    .from('videos')
    .insert(row)
    .select('id')
    .single();
  if (insertError) throw insertError;

  try {
    const mux = new Mux({
      tokenId: process.env.MUX_TOKEN_ID,
      tokenSecret: process.env.MUX_TOKEN_SECRET,
    });
    const upload = await mux.video.uploads.create({
      cors_origin: origin,
      timeout: 3600,
      new_asset_settings: {
        passthrough: video.id,
        playback_policies: ['signed'],
        video_quality: 'basic',
        meta: {
          external_id: video.id,
          creator_id: ctx.user.id,
        },
      },
    });
    const { error: updateError } = await ctx.service.from('videos')
      .update({ mux_upload_id: upload.id, storage_path: 'mux:' + upload.id })
      .eq('id', video.id)
      .eq('owner_id', ctx.user.id);
    if (updateError) throw updateError;
    return res.status(201).json({
      provider: 'mux',
      videoId: video.id,
      uploadId: upload.id,
      uploadUrl: upload.url,
      status: 'processing',
    });
  } catch (error) {
    await ctx.service.from('videos').delete().eq('id', video.id).eq('owner_id', ctx.user.id);
    throw httpError(502, 'mux_upload_create_failed', error instanceof Error ? error.message : 'Could not create a Mux upload.');
  }
});
