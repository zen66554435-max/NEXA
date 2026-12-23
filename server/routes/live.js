import { randomUUID } from 'node:crypto';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { http, need, httpError, publicProfile } from '../server/nexa.js';

function livekitConfig() {
  const url = process.env.LIVEKIT_URL;
  const key = process.env.LIVEKIT_API_KEY;
  const secret = process.env.LIVEKIT_API_SECRET;
  if (!url || !key || !secret) {
    throw httpError(503, 'livekit_not_configured', 'Live streaming is not configured yet.');
  }
  const host = url.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');
  return { url, key, secret, rooms: new RoomServiceClient(host, key, secret) };
}

async function makeToken(config, userId, roomName, canPublish) {
  const token = new AccessToken(config.key, config.secret, {
    identity: userId,
    ttl: '1h',
  });
  token.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish,
    canSubscribe: true,
    canPublishData: true,
  });
  return token.toJwt();
}

async function requireOwnedRoom(service, roomId, userId) {
  const { data: room, error } = await service
    .from('live_rooms')
    .select('*')
    .eq('id', roomId)
    .eq('status', 'live')
    .maybeSingle();
  if (error) throw error;
  if (!room) throw httpError(404, 'live_not_found', 'Live room not found.');
  if (room.owner_id !== userId) throw httpError(403, 'live_owner_required', 'Only the host can manage this live room.');
  return room;
}

export default http(async (req, res, ctx) => {
  if (req.method === 'GET') {
    const { data: rooms, error } = await ctx.service
      .from('live_rooms')
      .select('*')
      .eq('status', 'live')
      .order('started_at', { ascending: false })
      .limit(30);
    if (error) throw error;
    const ownerIds = [...new Set((rooms || []).map((room) => room.owner_id))];
    const { data: profiles } = ownerIds.length
      ? await ctx.service.from('profiles').select('*').in('id', ownerIds)
      : { data: [] };
    const profileMap = new Map((profiles || []).map((profile) => [profile.id, publicProfile(profile)]));
    return res.status(200).json({
      rooms: (rooms || []).map((room) => ({ ...room, owner: profileMap.get(room.owner_id) || null })),
    });
  }

  if (req.method !== 'POST') throw httpError(405, 'method_not_allowed', 'Method not allowed');
  need(ctx);
  const config = livekitConfig();
  const service = ctx.service;
  const userId = ctx.user.id;
  const { action } = req.body || {};

  if (action === 'start') {
    const title = String(req.body?.title || '').trim().slice(0, 100);
    if (!title) throw httpError(400, 'live_title_required', 'Add a title for your live stream.');
    const { data: existing } = await service
      .from('live_rooms')
      .select('id')
      .eq('owner_id', userId)
      .eq('status', 'live')
      .maybeSingle();
    if (existing) throw httpError(409, 'live_already_active', 'You already have an active live room.');

    const id = randomUUID();
    const roomName = 'nexa-live-' + id;
    await config.rooms.createRoom({ name: roomName, emptyTimeout: 60, maxParticipants: 1000 });
    const { data: room, error } = await service
      .from('live_rooms')
      .insert({ id, owner_id: userId, room_name: roomName, title, status: 'live' })
      .select('*')
      .single();
    if (error) {
      await config.rooms.deleteRoom(roomName).catch(() => undefined);
      throw error;
    }
    const token = await makeToken(config, userId, roomName, true);
    return res.status(201).json({ room, token, serverUrl: config.url, role: 'host' });
  }

  const roomId = String(req.body?.roomId || '');
  if (!/^[0-9a-f-]{36}$/i.test(roomId)) throw httpError(400, 'live_id_invalid', 'Invalid live room id.');

  if (action === 'token') {
    const { data: room, error } = await service
      .from('live_rooms')
      .select('*')
      .eq('id', roomId)
      .eq('status', 'live')
      .maybeSingle();
    if (error) throw error;
    if (!room) throw httpError(404, 'live_not_found', 'Live room is no longer active.');
    const role = room.owner_id === userId ? 'host' : room.guest_user_id === userId ? 'guest' : 'viewer';
    const token = await makeToken(config, userId, room.room_name, role !== 'viewer');
    return res.status(200).json({ room, token, serverUrl: config.url, role });
  }

  if (action === 'end') {
    const room = await requireOwnedRoom(service, roomId, userId);
    await config.rooms.deleteRoom(room.room_name).catch(() => undefined);
    const { error } = await service.from('live_rooms')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .eq('id', roomId)
      .eq('owner_id', userId);
    if (error) throw error;
    return res.status(200).json({ ok: true });
  }

  if (action === 'invite') {
    const room = await requireOwnedRoom(service, roomId, userId);
    const username = String(req.body?.username || '').trim().replace(/^@/, '').toLowerCase();
    if (!username) throw httpError(400, 'guest_username_required', 'Enter the guest username.');
    const { data: guest, error } = await service.from('profiles')
      .select('id, username, banned_at')
      .eq('username', username)
      .maybeSingle();
    if (error) throw error;
    if (!guest || guest.banned_at || guest.id === userId) throw httpError(404, 'guest_not_found', 'Guest account not found.');
    const { data: blockA } = await service.from('blocks').select('id').eq('blocker_id', userId).eq('blocked_id', guest.id).maybeSingle();
    const { data: blockB } = await service.from('blocks').select('id').eq('blocker_id', guest.id).eq('blocked_id', userId).maybeSingle();
    if (blockA || blockB) throw httpError(403, 'guest_blocked', 'This guest cannot join your live room.');
    const { error: updateError } = await service.from('live_rooms')
      .update({ guest_user_id: guest.id })
      .eq('id', room.id);
    if (updateError) throw updateError;
    return res.status(200).json({ ok: true, guest: { id: guest.id, username: guest.username } });
  }

  if (action === 'kick' || action === 'mute') {
    const room = await requireOwnedRoom(service, roomId, userId);
    const identity = String(req.body?.participantIdentity || '');
    if (!identity || identity === userId) throw httpError(400, 'participant_invalid', 'Invalid participant.');
    if (action === 'kick') {
      await config.rooms.removeParticipant(room.room_name, identity);
      if (room.guest_user_id === identity) {
        await service.from('live_rooms').update({ guest_user_id: null }).eq('id', room.id);
      }
      return res.status(200).json({ ok: true });
    }
    const participants = await config.rooms.listParticipants(room.room_name);
    const participant = participants.find((item) => item.identity === identity);
    if (!participant) throw httpError(404, 'participant_not_found', 'Participant not found.');
    const audioTracks = (participant.tracks || []).filter((track) => track.type === 'AUDIO' || track.source === 'MICROPHONE');
    for (const track of audioTracks) {
      await config.rooms.mutePublishedTrack(room.room_name, identity, track.sid, true);
    }
    return res.status(200).json({ ok: true, mutedTracks: audioTracks.length });
  }

  throw httpError(400, 'action_invalid', 'Unsupported live action.');
});
