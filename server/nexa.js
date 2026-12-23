import { createClient } from '@supabase/supabase-js';
import { importPKCS8, SignJWT } from 'jose';
import service from './internal/db-client.js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

export const BUCKET = 'media';

export { service };

let muxSigningKeyPromise = null;

async function muxPlaybackToken(playbackId, audience) {
  const keyId = process.env.MUX_SIGNING_KEY_ID;
  const privatePem = process.env.MUX_SIGNING_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!keyId || !privatePem || !playbackId) return null;
  if (!muxSigningKeyPromise) muxSigningKeyPromise = importPKCS8(privatePem, 'RS256');
  const key = await muxSigningKeyPromise;
  return new SignJWT({ sub: playbackId, aud: audience })
    .setProtectedHeader({ alg: 'RS256', kid: keyId })
    .setIssuedAt()
    .setExpirationTime('6h')
    .sign(key);
}

export function httpError(status, code, message) {
  const err = new Error(message || code || 'error');
  err.status = status;
  err.code = code;
  return err;
}

/**
 * Every route is wrapped with this handler. It resolves the caller from the
 * Supabase JWT and builds a second PostgREST client bound to that token so the
 * database's Row Level Security policies apply to user-initiated writes.
 */
export function http(handler) {
  return async function nexaRoute(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
    if (req.method === 'OPTIONS') return res.status(204).end();

    try {
      const token = String(req.headers.authorization || '')
        .replace(/^Bearer\s+/i, '')
        .trim();
      let user = null;
      if (token) {
        const { data, error } = await service.auth.getUser(token);
        if (!error && data?.user) user = data.user;
      }

      let profile = null;
      if (user) {
        const { data } = await service.from('profiles').select('*').eq('id', user.id).maybeSingle();
        profile = data || null;
      }

      if (profile?.banned_at) {
        return res.status(403).json({ error: 'account_banned', message: 'This account has been suspended by moderation.' });
      }

      const routeName = Array.isArray(req.query?.path)
        ? String(req.query.path[0] || '')
        : typeof req.query?.path === 'string'
          ? req.query.path.split('/')[0]
          : String(req.url || '').split('?')[0].replace(/^\/api\/?/, '').split('/')[0];
      const ageGateExempt = routeName === 'auth' || routeName === 'age-check' || (routeName === 'profiles' && req.method === 'POST');
      if (user && (!profile || !profile.age_verified_at) && !ageGateExempt) {
        return res.status(403).json({
          error: 'age_verification_required',
          message: 'Complete the minimum age check to use NEXA.',
        });
      }

      const supa = user
        ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            global: { headers: { Authorization: `Bearer ${token}` } },
          })
        : null;

      return await handler(req, res, { req, res, user, profile, token, supa, service });
    } catch (err) {
      console.error('[nexa:api]', err?.message || err);
      if (res.headersSent) return res.end();
      return res.status(err.status || 500).json({
        error: err.code || 'server_error',
        message: err.message || 'Unexpected error',
      });
    }
  };
}

export function need(ctx) {
  if (!ctx.user) throw httpError(401, 'unauthorized', 'Sign in to continue.');
  return ctx;
}

export function needRole(ctx, roles = ['moderator', 'admin']) {
  need(ctx);
  if (!roles.includes(ctx.profile?.role)) {
    throw httpError(403, 'forbidden', 'Moderator access required.');
  }
  return ctx;
}

export function publicProfile(p) {
  if (!p) return null;
  return {
    id: p.id,
    username: p.username,
    display_name: p.display_name,
    bio: p.bio,
    avatar_url: p.avatar_url,
    website: p.website,
    is_verified: !!p.is_verified,
    role: p.role || 'user',
    preferred_lang: p.preferred_lang || 'ar',
    follower_count: p.follower_count || 0,
    following_count: p.following_count || 0,
    video_count: p.video_count || 0,
    likes_received: p.likes_received || 0,
    created_at: p.created_at,
    banned: !!p.banned_at,
  };
}

export function validUsername(username) {
  return /^[a-z0-9_]{3,24}$/.test(username);
}

export function cleanText(value, max) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim()
    .slice(0, max);
}

export function parseHashtags(text) {
  const out = [];
  const re = /#([\p{L}\p{N}_]{1,30})/gu;
  let m;
  while ((m = re.exec(String(text || ''))) !== null) {
    const tag = m[1].toLowerCase();
    if (!out.includes(tag)) out.push(tag);
    if (out.length >= 8) break;
  }
  return out;
}

const BANNED = [
  'fuck you',
  'kill yourself',
  'kys',
  'nigger',
  'faggot',
  'كسمك',
  'كس امك',
  'يا ابن الكلب',
  'شرموطة',
  'عاهرة',
  'منيوك',
];

export function containsBanned(text) {
  const hay = ` ${String(text || '').toLowerCase()} `;
  return BANNED.some((w) => hay.includes(w));
}

export async function bump(table, id, field, delta) {
  const { data } = await service.from(table).select(field).eq('id', id).maybeSingle();
  if (!data) return;
  const next = Math.max(0, (Number(data[field]) || 0) + delta);
  await service.from(table).update({ [field]: next }).eq('id', id);
}

export async function notify({ userId, actorId, type, videoId = null, commentId = null }) {
  if (!userId || !actorId || userId === actorId) return;
  const { error } = await service.from('notifications').insert({
    user_id: userId,
    actor_id: actorId,
    type,
    video_id: videoId,
    comment_id: commentId,
  });
  if (error) console.error('[nexa:notify]', error.message);
}

/** Attaches owner profiles + the caller's like/save/follow state to videos. */
export async function hydrateVideos(videos, userId) {
  if (!videos?.length) return [];
  const ids = videos.map((v) => v.id);
  const ownerIds = [...new Set(videos.map((v) => v.owner_id))];

  const [owners, likes, saves, follows] = await Promise.all([
    service.from('profiles').select('*').in('id', ownerIds),
    userId ? service.from('likes').select('video_id').eq('user_id', userId).in('video_id', ids) : { data: [] },
    userId ? service.from('saves').select('video_id').eq('user_id', userId).in('video_id', ids) : { data: [] },
    userId
      ? service.from('follows').select('followee_id').eq('follower_id', userId).in('followee_id', ownerIds)
      : { data: [] },
  ]);

  const ownerMap = new Map((owners.data || []).map((p) => [p.id, p]));
  const likedSet = new Set((likes.data || []).map((r) => r.video_id));
  const savedSet = new Set((saves.data || []).map((r) => r.video_id));
  const followSet = new Set((follows.data || []).map((r) => r.followee_id));

  const visibleVideos = videos.filter((video) => {
    if (!ownerMap.has(video.owner_id)) return false;
    if (video.visibility === 'public') return true;
    if (userId && video.owner_id === userId) return true;
    if (video.visibility === 'followers' && userId && followSet.has(video.owner_id)) return true;
    return false;
  });

  return Promise.all(visibleVideos.map(async (v) => {
    let videoUrl = v.video_url;
    let posterUrl = v.visibility === 'public' ? v.poster_url : null;
    if (v.provider === 'mux' && v.mux_playback_id) {
      if (v.mux_playback_policy === 'signed') {
        const [videoToken, imageToken] = await Promise.all([
          muxPlaybackToken(v.mux_playback_id, 'v'),
          muxPlaybackToken(v.mux_playback_id, 't'),
        ]);
        videoUrl = videoToken ? `https://stream.mux.com/${v.mux_playback_id}.m3u8?token=${videoToken}` : null;
        if (!posterUrl && imageToken) {
          posterUrl = `https://image.mux.com/${v.mux_playback_id}/thumbnail.jpg?token=${imageToken}`;
        }
      } else {
        videoUrl = `https://stream.mux.com/${v.mux_playback_id}.m3u8`;
        if (!posterUrl) posterUrl = `https://image.mux.com/${v.mux_playback_id}/thumbnail.jpg`;
      }
    }
    return {
      id: v.id,
      owner_id: v.owner_id,
      caption: v.caption || '',
      hashtags: Array.isArray(v.hashtags) ? v.hashtags : [],
      lang: v.lang || 'ar',
      visibility: v.visibility || 'public',
      status: v.status,
      provider: v.provider || 'supabase',
      video_url: videoUrl,
      poster_url: posterUrl,
      duration_sec: v.duration_sec,
      width: v.width,
      height: v.height,
      size_bytes: v.size_bytes,
      views: v.views || 0,
      likes_count: v.likes_count || 0,
      comments_count: v.comments_count || 0,
      shares_count: v.shares_count || 0,
      saves_count: v.saves_count || 0,
      created_at: v.created_at,
      fail_reason: v.fail_reason || null,
      removed_reason: v.removed_reason || null,
      owner: publicProfile(ownerMap.get(v.owner_id)),
      liked: likedSet.has(v.id),
      saved: savedSet.has(v.id),
      is_owner: userId === v.owner_id,
      is_following: followSet.has(v.owner_id),
    };
  }));
}

export async function requireVideoAccess(serviceClient, videoId, user) {
  const { data: video, error } = await serviceClient
    .from('videos')
    .select('id, owner_id, status, visibility')
    .eq('id', videoId)
    .maybeSingle();
  if (error) throw error;
  if (!video || video.status !== 'ready') {
    throw httpError(404, 'video_not_found', 'Video not found.');
  }

  if (user?.id && video.owner_id === user.id) return video;

  const blocked = await blockedIdsFor(user?.id, serviceClient);
  if (blocked.has(video.owner_id)) {
    throw httpError(404, 'video_not_found', 'Video not found.');
  }

  const visibility = video.visibility || 'public';
  if (visibility === 'private') {
    throw httpError(403, 'video_private', 'This video is private.');
  }
  if (visibility === 'followers') {
    if (!user?.id) throw httpError(403, 'followers_only', 'Sign in and follow this creator to watch.');
    const { data: follow, error: followError } = await serviceClient
      .from('follows')
      .select('id')
      .eq('follower_id', user.id)
      .eq('followee_id', video.owner_id)
      .maybeSingle();
    if (followError) throw followError;
    if (!follow) throw httpError(403, 'followers_only', 'Follow this creator to watch.');
  }

  return video;
}

export async function blockedIdsFor(userId, serviceClient = service) {
  if (!userId) return new Set();
  const [a, b] = await Promise.all([
    serviceClient.from('blocks').select('blocked_id').eq('blocker_id', userId),
    serviceClient.from('blocks').select('blocker_id').eq('blocked_id', userId),
  ]);
  const set = new Set();
  (a.data || []).forEach((r) => set.add(r.blocked_id));
  (b.data || []).forEach((r) => set.add(r.blocker_id));
  return set;
}

export async function followingIdsFor(userId) {
  if (!userId) return [];
  const { data } = await service.from('follows').select('followee_id').eq('follower_id', userId);
  return (data || []).map((r) => r.followee_id);
}

export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mediaPublicUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;
}

export async function removeVideo(videoId, moderatorId, reason) {
  const { data: v } = await service.from('videos').select('id').eq('id', videoId).maybeSingle();
  if (!v) return null;
  const { data } = await service
    .from('videos')
    .update({ status: 'removed', removed_reason: reason || 'Removed by moderation' })
    .eq('id', videoId)
    .select('*')
    .single();
  await service.from('reports').update({ status: 'resolved', resolved_at: new Date().toISOString(), resolved_by: moderatorId }).eq('target_type', 'video').eq('target_id', videoId).eq('status', 'open');
  return data;
}

export async function restoreVideo(videoId) {
  const { data } = await service
    .from('videos')
    .update({ status: 'ready', removed_reason: null })
    .eq('id', videoId)
    .select('*')
    .single();
  return data;
}

export async function removeComment(commentId, moderatorId) {
  const { data: c } = await service.from('comments').select('*').eq('id', commentId).maybeSingle();
  if (!c) return null;
  await service.from('comments').update({ removed: true }).eq('id', commentId);
  if (c.parent_id) await bump('comments', c.parent_id, 'reply_count', -1);
  await bump('videos', c.video_id, 'comments_count', -1);
  await service.from('reports').update({ status: 'resolved', resolved_at: new Date().toISOString(), resolved_by: moderatorId }).eq('target_type', 'comment').eq('target_id', commentId).eq('status', 'open');
  return c;
}

export async function restoreComment(commentId) {
  const { data: c } = await service.from('comments').select('*').eq('id', commentId).maybeSingle();
  if (!c || !c.removed) return c;
  await service.from('comments').update({ removed: false }).eq('id', commentId);
  if (c.parent_id) await bump('comments', c.parent_id, 'reply_count', 1);
  await bump('videos', c.video_id, 'comments_count', 1);
  return c;
}

export async function banUser(userId, moderatorId, reason) {
  await service
    .from('profiles')
    .update({ banned_at: new Date().toISOString(), ban_reason: reason || 'Banned by moderation' })
    .eq('id', userId);
  await service.from('reports').update({ status: 'resolved', resolved_at: new Date().toISOString(), resolved_by: moderatorId }).eq('target_type', 'user').eq('target_id', userId).eq('status', 'open');
}

export async function unbanUser(userId) {
  await service.from('profiles').update({ banned_at: null, ban_reason: null }).eq('id', userId);
}

/**
 * Shared like/save toggle. The write itself runs through the caller's
 * token-scoped client so the likes/saves RLS policies are enforced, while the
 * denormalised counters are maintained with the service client.
 */
export async function toggleReaction(ctx, table, videoId, field) {
  const { data: video } = await service
    .from('videos')
    .select('id, owner_id, status')
    .eq('id', videoId)
    .maybeSingle();
  if (!video || video.status !== 'ready') {
    throw httpError(404, 'video_not_found', 'Video not found.');
  }

  const { data: existing } = await ctx.supa
    .from(table)
    .select('id')
    .eq('user_id', ctx.user.id)
    .eq('video_id', videoId)
    .maybeSingle();

  if (existing) {
    const { error } = await ctx.supa.from(table).delete().eq('id', existing.id);
    if (error) throw error;
    await bump('videos', videoId, field, -1);
    if (field === 'likes_count' && video.owner_id !== ctx.user.id) {
      await bump('profiles', video.owner_id, 'likes_received', -1);
    }
    return { active: false, count: await readVideoCount(videoId, field) };
  }

  const { error } = await ctx.supa.from(table).insert({ user_id: ctx.user.id, video_id: videoId });
  if (error) throw error;
  await bump('videos', videoId, field, 1);
  if (field === 'likes_count' && video.owner_id !== ctx.user.id) {
    await bump('profiles', video.owner_id, 'likes_received', 1);
    await notify({ userId: video.owner_id, actorId: ctx.user.id, type: 'like', videoId });
  }
  return { active: true, count: await readVideoCount(videoId, field) };
}

export async function readVideoCount(videoId, field) {
  const { data } = await service.from('videos').select(field).eq('id', videoId).maybeSingle();
  return data?.[field] || 0;
}
