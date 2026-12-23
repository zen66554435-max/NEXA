import { http, need, httpError, publicProfile } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method === 'GET') {
    need(ctx);
    if (req.query.count === '1') {
      const { count, error } = await ctx.service
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', ctx.user.id)
        .is('read_at', null);
      if (error) throw error;
      return res.status(200).json({ count: count || 0 });
    }

    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
    const { data, error } = await ctx.service
      .from('notifications')
      .select('*')
      .eq('user_id', ctx.user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;

    const rows = data || [];
    const actorIds = [...new Set(rows.map((r) => r.actor_id))];
    const videoIds = [...new Set(rows.map((r) => r.video_id).filter(Boolean))];
    const commentIds = [...new Set(rows.map((r) => r.comment_id).filter(Boolean))];

    const [actors, videos, comments] = await Promise.all([
      actorIds.length ? ctx.service.from('profiles').select('*').in('id', actorIds) : { data: [] },
      videoIds.length ? ctx.service.from('videos').select('id, caption, poster_url').in('id', videoIds) : { data: [] },
      commentIds.length
        ? ctx.service.from('comments').select('id, body, removed').in('id', commentIds)
        : { data: [] },
    ]);

    const amap = new Map((actors.data || []).map((p) => [p.id, p]));
    const vmap = new Map((videos.data || []).map((v) => [v.id, v]));
    const cmap = new Map((comments.data || []).map((c) => [c.id, c]));

    const items = rows.map((n) => {
      const video = vmap.get(n.video_id) || null;
      const comment = cmap.get(n.comment_id) || null;
      return {
        id: n.id,
        type: n.type,
        read_at: n.read_at,
        created_at: n.created_at,
        actor: publicProfile(amap.get(n.actor_id)),
        video: video ? { id: video.id, caption: video.caption, poster_url: video.poster_url } : null,
        comment_body: comment && !comment.removed ? comment.body : null,
      };
    });

    return res.status(200).json({ items, nextOffset: offset + items.length, hasMore: items.length === limit });
  }

  if (req.method === 'POST') {
    need(ctx);
    const { ids, all } = req.body || {};
    const now = new Date().toISOString();
    if (all) {
      const { error } = await ctx.service
        .from('notifications')
        .update({ read_at: now })
        .eq('user_id', ctx.user.id)
        .is('read_at', null);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (Array.isArray(ids) && ids.length) {
      const { error } = await ctx.service
        .from('notifications')
        .update({ read_at: now })
        .eq('user_id', ctx.user.id)
        .in('id', ids);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    throw httpError(400, 'ids_required', 'Provide ids or all.');
  }

  throw httpError(405, 'method_not_allowed', 'Method not allowed');
});
