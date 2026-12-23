import { http, need, toggleReaction } from '../server/nexa.js';

export default http(async (req, res, ctx) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed', message: 'Method not allowed' });
  }
  need(ctx);
  const result = await toggleReaction(ctx, 'saves', req.body?.videoId, 'saves_count');
  return res.status(200).json(result);
});
