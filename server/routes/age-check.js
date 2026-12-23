import { http, need, httpError } from '../server/nexa.js';

function minimumAge() {
  const configured = Number.parseInt(process.env.NEXA_MINIMUM_AGE || '13', 10);
  return Number.isFinite(configured) ? Math.max(13, Math.min(configured, 21)) : 13;
}

function calculateAge(date) {
  const now = new Date();
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  const month = now.getUTCMonth() - date.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < date.getUTCDate())) age -= 1;
  return age;
}

export default http(async (req, res, ctx) => {
  need(ctx);
  if (req.method === 'GET') {
    return res.status(200).json({
      minimumAge: minimumAge(),
      verified: Boolean(ctx.profile?.age_verified_at),
    });
  }
  if (req.method !== 'POST') throw httpError(405, 'method_not_allowed', 'Method not allowed');

  const birthDate = String(req.body?.birthDate || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    throw httpError(400, 'birth_date_invalid', 'Enter a valid date of birth.');
  }
  const date = new Date(birthDate + 'T00:00:00.000Z');
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== birthDate || date > new Date()) {
    throw httpError(400, 'birth_date_invalid', 'Enter a valid date of birth.');
  }

  const age = calculateAge(date);
  if (age < minimumAge()) {
    throw httpError(403, 'minimum_age_not_met', 'You do not meet the minimum age requirement for NEXA.');
  }
  if (age > 120) throw httpError(400, 'birth_date_invalid', 'Enter a valid date of birth.');

  const { error } = await ctx.service.from('profiles')
    .update({ age_verified_at: new Date().toISOString() })
    .eq('id', ctx.user.id);
  if (error) throw error;
  return res.status(200).json({ verified: true, minimumAge: minimumAge() });
});
