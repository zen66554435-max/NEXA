import { http, need, httpError, publicProfile, validUsername, cleanText, blockedIdsFor } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method === 'GET') {
    const { username, q, blocked, limit } = req.query;

    if (blocked === '1') {
      need(ctx);
      const { data } = await ctx.service
        .from('blocks')
        .select('blocked_id, created_at')
        .eq('blocker_id', ctx.user.id)
        .order('created_at', { ascending: false });
      const ids = (data || []).map((r) => r.blocked_id);
      const { data: profiles } = ids.length
        ? await ctx.service.from('profiles').select('*').in('id', ids)
        : { data: [] };
      const map = new Map((profiles || []).map((p) => [p.id, p]));
      return res.status(200).json({
        items: (data || [])
          .map((r) => map.get(r.blocked_id))
          .filter(Boolean)
          .map((p) => ({ ...publicProfile(p), blocked_at: null })),
      });
    }

    if (q) {
      const term = String(q).replace(/[%_,()]/g, '').slice(0, 40);
      const lim = Math.min(20, Math.max(1, parseInt(limit, 10) || 8));
      if (!term) return res.status(200).json({ items: [] });
      const blocked = await blockedIdsFor(ctx.user?.id);
      const { data, error } = await ctx.service
        .from('profiles')
        .select('*')
        .or(`username.ilike.%${term}%,display_name.ilike.%${term}%`)
        .is('banned_at', null)
        .order('follower_count', { ascending: false })
        .limit(lim);
      if (error) throw error;
      const following = ctx.user
        ? (await ctx.service.from('follows').select('followee_id').eq('follower_id', ctx.user.id)).data || []
        : [];
      const fset = new Set(following.map((r) => r.followee_id));
      return res.status(200).json({
        items: (data || [])
          .filter((p) => !blocked.has(p.id))
          .map((p) => ({ ...publicProfile(p), is_following: fset.has(p.id), is_self: p.id === ctx.user?.id })),
      });
    }

    if (!username) throw httpError(400, 'username_required', 'Username is required.');
    const { data: p } = await ctx.service
      .from('profiles')
      .select('*')
      .eq('username', String(username).toLowerCase())
      .maybeSingle();
    if (!p) throw httpError(404, 'profile_not_found', 'That profile does not exist.');

    let is_following = false;
    let is_blocked = false;
    let is_blocking_me = false;
    if (ctx.user && ctx.user.id !== p.id) {
      const [f, b1, b2] = await Promise.all([
        ctx.service.from('follows').select('id').eq('follower_id', ctx.user.id).eq('followee_id', p.id).maybeSingle(),
        ctx.service.from('blocks').select('id').eq('blocker_id', ctx.user.id).eq('blocked_id', p.id).maybeSingle(),
        ctx.service.from('blocks').select('id').eq('blocker_id', p.id).eq('blocked_id', ctx.user.id).maybeSingle(),
      ]);
      is_following = !!f.data;
      is_blocked = !!b1.data;
      is_blocking_me = !!b2.data;
    }

    return res.status(200).json({
      profile: publicProfile(p),
      is_self: ctx.user?.id === p.id,
      is_following,
      is_blocked,
      is_blocking_me,
    });
  }

  if (req.method === 'PATCH') {
    need(ctx);
    if (!ctx.profile) throw httpError(404, 'profile_missing', 'Create your profile first.');
    const body = req.body || {};
    const patch = {};

    if (body.username !== undefined) {
      const uname = String(body.username).trim().toLowerCase();
      if (!validUsername(uname)) {
        throw httpError(400, 'username_invalid', 'Usernames use 3–24 letters, numbers or underscores.');
      }
      const { data: other } = await ctx.service
        .from('profiles')
        .select('id')
        .eq('username', uname)
        .neq('id', ctx.user.id)
        .maybeSingle();
      if (other) throw httpError(409, 'username_taken', 'That username is already taken.');
      patch.username = uname;
    }
    if (body.display_name !== undefined) {
      const name = cleanText(body.display_name, 40);
      if (!name) throw httpError(400, 'display_name_required', 'Display name cannot be empty.');
      patch.display_name = name;
    }
    if (body.bio !== undefined) patch.bio = cleanText(body.bio, 200);
    if (body.website !== undefined) {
      const url = cleanText(body.website, 200);
      patch.website = url && !/^https?:\/\//i.test(url) ? `https://${url}` : url;
    }
    if (body.preferred_lang !== undefined) patch.preferred_lang = body.preferred_lang === 'en' ? 'en' : 'ar';
    if (body.avatar_url !== undefined) {
      const url = String(body.avatar_url);
      if (!/^https?:\/\//i.test(url)) throw httpError(400, 'avatar_invalid', 'Avatar must be a public URL.');
      if (!url.includes('/storage/v1/object/public/media/')) {
        throw httpError(403, 'avatar_forbidden', 'Avatars must be uploaded to NEXA media storage.');
      }
      patch.avatar_url = url;
    }
    patch.updated_at = new Date().toISOString();

    const { data, error } = await ctx.service
      .from('profiles')
      .update(patch)
      .eq('id', ctx.user.id)
      .select('*')
      .single();
    if (error) throw error;
    return res.status(200).json({ profile: publicProfile(data) });
  }

  throw httpError(405, 'method_not_allowed', 'Method not allowed');
});
