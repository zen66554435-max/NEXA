import {
  http,
  need,
  needRole,
  httpError,
  publicProfile,
  cleanText,
  removeVideo,
  removeComment,
  banUser,
  unbanUser,
} from '../server/nexa.js';

const REASONS = ['spam', 'harassment', 'hate', 'nudity', 'violence', 'misinfo', 'other'];

export default http(async (req, res, ctx) => {
  if (req.method === 'POST') {
    need(ctx);
    const { targetType, targetId, reason, details } = req.body || {};
    if (!['video', 'comment', 'user'].includes(targetType)) {
      throw httpError(400, 'target_invalid', 'Invalid report target.');
    }
    if (!targetId) throw httpError(400, 'target_required', 'Missing target id.');
    if (!REASONS.includes(reason)) throw httpError(400, 'reason_invalid', 'Choose a valid reason.');

    if (targetType === 'video') {
      const { data: v } = await ctx.service.from('videos').select('owner_id').eq('id', targetId).maybeSingle();
      if (!v) throw httpError(404, 'not_found', 'Content not found.');
      if (v.owner_id === ctx.user.id) throw httpError(400, 'self_report', 'You cannot report your own content.');
    } else if (targetType === 'comment') {
      const { data: c } = await ctx.service.from('comments').select('user_id').eq('id', targetId).maybeSingle();
      if (!c) throw httpError(404, 'not_found', 'Content not found.');
      if (c.user_id === ctx.user.id) throw httpError(400, 'self_report', 'You cannot report your own content.');
    } else {
      if (targetId === ctx.user.id) throw httpError(400, 'self_report', 'You cannot report yourself.');
      const { data: p } = await ctx.service.from('profiles').select('id').eq('id', targetId).maybeSingle();
      if (!p) throw httpError(404, 'not_found', 'Account not found.');
    }

    const { data: dupe } = await ctx.service
      .from('reports')
      .select('id')
      .eq('reporter_id', ctx.user.id)
      .eq('target_type', targetType)
      .eq('target_id', targetId)
      .eq('status', 'open')
      .maybeSingle();
    if (dupe) throw httpError(409, 'already_reported', 'You already reported this.');

    const { data, error } = await ctx.service
      .from('reports')
      .insert({
        reporter_id: ctx.user.id,
        target_type: targetType,
        target_id: targetId,
        reason,
        details: cleanText(details, 500) || null,
        status: 'open',
      })
      .select('*')
      .single();
    if (error) throw error;
    return res.status(201).json({ report: data });
  }

  if (req.method === 'GET') {
    needRole(ctx);
    const status = req.query.status;
    let query = ctx.service.from('reports').select('*').order('created_at', { ascending: false }).limit(60);
    if (status && ['open', 'resolved', 'dismissed'].includes(status)) query = query.eq('status', status);
    const { data, error } = await query;
    if (error) throw error;

    const rows = data || [];
    const reporterIds = [...new Set(rows.map((r) => r.reporter_id))];
    const videoIds = [...new Set(rows.filter((r) => r.target_type === 'video').map((r) => r.target_id))];
    const commentIds = [...new Set(rows.filter((r) => r.target_type === 'comment').map((r) => r.target_id))];
    const userIds = [...new Set(rows.filter((r) => r.target_type === 'user').map((r) => r.target_id))];

    const [reporters, videos, comments, users] = await Promise.all([
      reporterIds.length ? ctx.service.from('profiles').select('*').in('id', reporterIds) : { data: [] },
      videoIds.length ? ctx.service.from('videos').select('*').in('id', videoIds) : { data: [] },
      commentIds.length ? ctx.service.from('comments').select('*').in('id', commentIds) : { data: [] },
      userIds.length ? ctx.service.from('profiles').select('*').in('id', userIds) : { data: [] },
    ]);

    const rmap = new Map((reporters.data || []).map((p) => [p.id, p]));
    const vmap = new Map((videos.data || []).map((v) => [v.id, v]));
    const cmap = new Map((comments.data || []).map((c) => [c.id, c]));
    const umap = new Map((users.data || []).map((u) => [u.id, u]));

    const items = rows.map((r) => ({
      id: r.id,
      target_type: r.target_type,
      target_id: r.target_id,
      reason: r.reason,
      details: r.details,
      status: r.status,
      resolution: r.resolution,
      created_at: r.created_at,
      reporter: publicProfile(rmap.get(r.reporter_id)),
      target_video: r.target_type === 'video' && vmap.get(r.target_id)
        ? {
            id: vmap.get(r.target_id).id,
            caption: vmap.get(r.target_id).caption,
            poster_url: vmap.get(r.target_id).poster_url,
            status: vmap.get(r.target_id).status,
            owner: publicProfile(umap.get(vmap.get(r.target_id).owner_id)) || null,
          }
        : null,
      target_comment: r.target_type === 'comment' && cmap.get(r.target_id)
        ? {
            id: cmap.get(r.target_id).id,
            body: cmap.get(r.target_id).removed ? '' : cmap.get(r.target_id).body,
            removed: !!cmap.get(r.target_id).removed,
            owner: publicProfile(umap.get(cmap.get(r.target_id).user_id)) || null,
          }
        : null,
      target_user: r.target_type === 'user' ? publicProfile(umap.get(r.target_id)) : null,
    }));

    return res.status(200).json({ items });
  }

  if (req.method === 'PATCH') {
    needRole(ctx);
    const { id, action, note } = req.body || {};
    const { data: report } = await ctx.service.from('reports').select('*').eq('id', id).maybeSingle();
    if (!report) throw httpError(404, 'not_found', 'Report not found.');

    const now = new Date().toISOString();
    const resolution = cleanText(note, 300) || null;

    if (action === 'dismiss') {
      await ctx.service
        .from('reports')
        .update({ status: 'dismissed', resolved_at: now, resolved_by: ctx.user.id, resolution })
        .eq('id', id);
    } else if (action === 'remove') {
      if (report.target_type === 'video') await removeVideo(report.target_id, ctx.user.id, resolution || 'Removed by moderation');
      if (report.target_type === 'comment') await removeComment(report.target_id, ctx.user.id);
      if (report.target_type === 'user') await banUser(report.target_id, ctx.user.id, resolution || 'Banned by moderation');
      await ctx.service
        .from('reports')
        .update({ status: 'resolved', resolved_at: now, resolved_by: ctx.user.id, resolution })
        .eq('id', id);
    } else if (action === 'ban') {
      await banUser(report.target_id, ctx.user.id, resolution || 'Banned by moderation');
      await ctx.service
        .from('reports')
        .update({ status: 'resolved', resolved_at: now, resolved_by: ctx.user.id, resolution })
        .eq('id', id);
    } else if (action === 'resolve') {
      await ctx.service
        .from('reports')
        .update({ status: 'resolved', resolved_at: now, resolved_by: ctx.user.id, resolution })
        .eq('id', id);
    } else {
      throw httpError(400, 'action_invalid', 'Unknown moderation action.');
    }

    return res.status(200).json({ ok: true });
  }

  throw httpError(405, 'method_not_allowed', 'Method not allowed');
});
