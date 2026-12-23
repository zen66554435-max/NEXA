import { http, need, httpError, BUCKET } from '../server/nexa.js';

const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'];
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_VIDEO = 80 * 1024 * 1024;
const MAX_IMAGE = 8 * 1024 * 1024;

/**
 * Creates a pre-signed storage upload URL. The browser streams the bytes
 * straight to Supabase Storage, so large videos never pass through this
 * function and the serverless body limit is irrelevant.
 */
export default http(async (req, res, ctx) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed', message: 'Method not allowed' });
  }

  need(ctx);
  if (!ctx.profile) throw httpError(403, 'profile_missing', 'Create your profile first.');

  const { kind, fileName, contentType, sizeBytes, visibility = 'public' } = req.body || {};
  const isVideo = kind === 'video';
  const restrictedVideo = isVideo && ['followers', 'private'].includes(visibility);
  const muxPlaybackReady = Boolean(
    process.env.MUX_TOKEN_ID && process.env.MUX_TOKEN_SECRET &&
    process.env.MUX_SIGNING_KEY_ID && process.env.MUX_SIGNING_PRIVATE_KEY &&
    process.env.MUX_WEBHOOK_SECRET
  );
  if (restrictedVideo && !muxPlaybackReady) {
    throw httpError(503, 'restricted_upload_requires_signed_playback', 'Followers-only and private videos require signed Mux playback. Configure Mux or choose Public visibility.');
  }
  const allowed = isVideo ? VIDEO_TYPES : IMAGE_TYPES;
  const maxBytes = isVideo ? MAX_VIDEO : MAX_IMAGE;

  if (!allowed.includes(contentType)) {
    throw httpError(415, 'unsupported_type', 'Unsupported file type.');
  }
  if (Number(sizeBytes) > maxBytes) {
    throw httpError(413, 'file_too_large', `File exceeds the ${isVideo ? '80 MB' : '8 MB'} limit.`);
  }

  const ext = String(fileName || '')
    .toLowerCase()
    .match(/\.([a-z0-9]{2,5})$/)?.[1];
  const fallback = isVideo ? 'mp4' : 'jpg';
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext || fallback}`;
  const path = `${ctx.user.id}/${isVideo ? 'videos' : 'images'}/${safeName}`;

  const { data, error } = await ctx.service.storage.from(BUCKET).createSignedUploadUrl(path, 600);
  if (error) throw error;

  return res.status(200).json({
    path,
    token: data.token,
    url: data.signed_url || data.signedUrl || null,
    kind: isVideo ? 'video' : 'image',
    maxBytes,
  });
});
