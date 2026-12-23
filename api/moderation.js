import {
  http,
  needRole,
  httpError,
  publicProfile,
  cleanText,
  banUser,
  unbanUser,
  removeVideo,
  restoreVideo,
  removeComment,
  restoreComment,
} from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method === 'GET') {
    needRole(ctx);
    const [openReports, banned, removedVideos, removedComments] = await Promise.all([
      ctx.service.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'open'),
      ctx.service.from('profiles').select('id', { count: 'exact', head: true }).not('banned_at', 'is', null),
      ctx.service.from('videos').select('id', { count: 'exact', head: true }).eq('status', 'removed'),
      ctx.service.from('comments').select('id', { count: 'exact', head: true }).eq('removed', true),
    ]);

    const [{ data: bannedRows }, { data: videoRows }, { data: commentRows }] = await Promise.all([
      ctx.service.from('profiles').select('*').not('banned_at', 'is', null).order('banned_at', { ascending: false }).limit(20),
      ctx.service.from('videos').select('*').eq('status', 'removed').order('created_at', { ascending: false }).limit(20),
      ctx.service.from('comments').select('*').eq('removed', true).order('created_at', { ascending: false }).limit(20),
    ]);

    const ownerIds = [
      ...new Set([
        ...(videoRows || []).map((v) => v.owner_id),
        ...(commentRows || []).map((c) => c.user_id),
      ]),
    ];
    const { data: owners } = ownerIds.length
      ? await ctx.service.from('profiles').select('*').in('id', ownerIds)
      : { data: [] };
    const omap = new Map((owners || []).map((p) => [p.id, p]));

    return res.status(200).json({
      stats: {
        openReports: openReports.count || 0,
        bannedUsers: banned.count || 0,
        removedVideos: removedVideos.count || 0,
        removedComments: removedComments.count || 0,
      },
      banned: (bannedRows || []).map((p) => ({
        ...publicProfile(p),
        banned_at: p.banned_at,
        ban_reason: p.ban_reason,
      })),
      removedVideos: (videoRows || []).map((v) => ({
        id: v.id,
        caption: v.caption,
        poster_url: v.poster_url,
        created_at: v.created_at,
        removed_reason: v.removed_reason,
        owner: publicProfile(omap.get(v.owner_id)),
      })),
      removedComments: (commentRows || []).map((c) => ({
        id: c.id,
        body: c.body,
        created_at: c.created_at,
        video_id: c.video_id,
        owner: publicProfile(omap.get(c.user_id)),
      })),
    });
  }

  if (req.method === 'POST') {
    needRole(ctx);
    const { action, userId, videoId, commentId, reason } = req.body || {};
    const note = cleanText(reason, 300) || 'Removed by moderation';

    if (action === 'ban') {
      if (!userId) throw httpError(400, 'user_required', 'User id is required.');
      if (userId === ctx.user.id) throw httpError(400, 'self_action', 'You cannot ban yourself.');
      await banUser(userId, ctx.user.id, note);
      return res.status(200).json({ ok: true, banned: true });
    }
    if (action === 'unban') {
      if (!userId) throw httpError(400, 'user_required', 'User id is required.');
      await unbanUser(userId);
      return res.status(200).json({ ok: true, banned: false });
    }
    if (action === 'remove_video') {
      await removeVideo(videoId, ctx.user.id, note);
      return res.status(200).json({ ok: true });
    }
    if (action === 'restore_video') {
      await restoreVideo(videoId);
      return res.status(200).json({ ok: true });
    }
    if (action === 'remove_comment') {
      await removeComment(commentId, ctx.user.id);
      return res.status(200).json({ ok: true });
    }
    if (action === 'restore_comment') {
      await restoreComment(commentId);
      return res.status(200).json({ ok: true });
    }
    throw httpError(400, 'action_invalid', 'Unknown moderation action.');
  }

  throw httpError(405, 'method_not_allowed', 'Method not allowed');
});
