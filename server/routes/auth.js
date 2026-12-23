import { http, need, httpError, publicProfile, validUsername, cleanText } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method === 'GET') {
    if (!ctx.user) return res.status(200).json({ user: null, profile: null });
    return res.status(200).json({
      user: { id: ctx.user.id, email: ctx.user.email },
      profile: ctx.profile ? { ...publicProfile(ctx.profile), age_verified_at: ctx.profile.age_verified_at || null } : null,
    });
  }

  if (req.method === 'POST') {
    need(ctx);
    const { username, display_name, bio = '', preferred_lang = 'ar' } = req.body || {};
    const uname = String(username || '')
      .trim()
      .toLowerCase();
    if (!validUsername(uname)) {
      throw httpError(400, 'username_invalid', 'Usernames use 3–24 letters, numbers or underscores.');
    }
    const name = cleanText(display_name, 40) || uname;
    const { data: existing } = await ctx.service.from('profiles').select('id').eq('username', uname).maybeSingle();
    if (existing && existing.id !== ctx.user.id) {
      throw httpError(409, 'username_taken', 'That username is already taken.');
    }

    const row = {
      id: ctx.user.id,
      username: uname,
      display_name: name,
      bio: cleanText(bio, 200),
      preferred_lang: preferred_lang === 'en' ? 'en' : 'ar',
      role: 'user',
    };

    const { data, error } = await ctx.service
      .from('profiles')
      .upsert(row, { onConflict: 'id' })
      .select('*')
      .single();
    if (error) throw error;
    return res.status(201).json({ profile: publicProfile(data) });
  }

  throw httpError(405, 'method_not_allowed', 'Method not allowed');
});
