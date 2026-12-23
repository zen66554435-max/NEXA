import Mux from '@mux/ts';
import { service, bump } from '../server/nexa.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

async function rawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

async function findVideoId(data) {
  if (data.passthrough || data.meta?.external_id) return data.passthrough || data.meta.external_id;
  if (data.id) {
    const { data: byAsset } = await service.from('videos').select('id').eq('mux_asset_id', data.id).maybeSingle();
    if (byAsset?.id) return byAsset.id;
    const { data: byUpload } = await service.from('videos').select('id').eq('mux_upload_id', data.id).maybeSingle();
    if (byUpload?.id) return byUpload.id;
  }
  if (data.upload_id) {
    const { data: byUpload } = await service.from('videos').select('id').eq('mux_upload_id', data.upload_id).maybeSingle();
    if (byUpload?.id) return byUpload.id;
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  if (!process.env.MUX_WEBHOOK_SECRET || !process.env.MUX_TOKEN_ID || !process.env.MUX_TOKEN_SECRET) {
    return res.status(503).json({ error: 'mux_webhook_not_configured' });
  }

  try {
    const body = await rawBody(req);
    const mux = new Mux({
      tokenId: process.env.MUX_TOKEN_ID,
      tokenSecret: process.env.MUX_TOKEN_SECRET,
      webhookSecret: process.env.MUX_WEBHOOK_SECRET,
    });
    const event = await mux.webhooks.unwrap(body, req.headers);
    const data = event.data || {};
    const videoId = await findVideoId(data);
    if (!videoId) return res.status(200).json({ received: true, ignored: true });

    if (event.type === 'video.upload.asset_created') {
      await service.from('videos')
        .update({ mux_asset_id: data.asset_id, mux_upload_id: data.id })
        .eq('id', videoId)
        .eq('provider', 'mux');
    } else if (event.type === 'video.asset.ready') {
      const { data: current } = await service.from('videos')
        .select('id,owner_id,status')
        .eq('id', videoId)
        .eq('provider', 'mux')
        .maybeSingle();
      const playback = (data.playback_ids || []).find((item) => item.policy === 'signed') || (data.playback_ids || [])[0];
      const videoTrack = (data.tracks || []).find((track) => track.type === 'video');
      const { data: updated } = await service.from('videos')
        .update({
          mux_asset_id: data.id,
          mux_playback_id: playback?.id || null,
          video_url: playback?.id ? 'https://stream.mux.com/' + playback.id + '.m3u8' : null,
          duration_sec: Number(data.duration) || null,
          width: Number(videoTrack?.max_width) || null,
          height: Number(videoTrack?.max_height) || null,
          status: 'ready',
          fail_reason: null,
          processed_at: new Date().toISOString(),
        })
        .eq('id', videoId)
        .eq('provider', 'mux')
        .neq('status', 'ready')
        .select('id,owner_id')
        .maybeSingle();
      if (updated?.owner_id) await bump('profiles', updated.owner_id, 'video_count', 1);
    } else if (event.type === 'video.asset.errored' || event.type === 'video.upload.errored') {
      const reason = data.errors?.messages?.join('; ') || data.error?.message || 'Mux processing failed';
      await service.from('videos')
        .update({ status: 'failed', fail_reason: String(reason).slice(0, 500), processed_at: new Date().toISOString() })
        .eq('id', videoId)
        .eq('provider', 'mux');
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('[mux-webhook]', error);
    return res.status(400).json({ error: 'invalid_webhook' });
  }
}
