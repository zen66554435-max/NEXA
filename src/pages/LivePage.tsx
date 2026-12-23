import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LiveKitRoom, VideoConference, useChat, useParticipants } from '@livekit/components-react';
import '@livekit/components-styles';
import { ArrowLeft, Heart, Loader2, Radio, ShieldCheck, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../lib/i18n';

type LiveRoom = {
  id: string;
  title: string;
  owner_id: string;
  owner?: { username: string; display_name: string; avatar_url: string | null } | null;
  started_at: string;
};

type LiveCredentials = {
  room: LiveRoom;
  token: string;
  serverUrl: string;
  role: 'host' | 'guest' | 'viewer';
};

export default function LivePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { dir, lang } = useI18n();
  const navigate = useNavigate();
  const ar = lang === 'ar';
  const userId = user?.id;
  const [title, setTitle] = useState('');
  const [rooms, setRooms] = useState<LiveRoom[]>([]);
  const [credentials, setCredentials] = useState<LiveCredentials | null>(null);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (id) return;
    api<{ rooms: LiveRoom[] }>('/live')
      .then((result) => setRooms(result.rooms || []))
      .catch(() => setRooms([]));
  }, [id]);

  useEffect(() => {
    if (!id || !userId) return;
    let active = true;
    api<LiveCredentials>('/live', { method: 'POST', body: { action: 'token', roomId: id } })
      .then((result) => { if (active) setCredentials(result); })
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : (ar ? 'تعذر دخول البث.' : 'Could not join this live room.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, userId, ar]);

  const startLive = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await api<LiveCredentials>('/live', { method: 'POST', body: { action: 'start', title: title.trim() } });
      navigate('/live/' + result.room.id, { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : (ar ? 'تعذر بدء البث.' : 'Could not start the live stream.'));
    } finally {
      setBusy(false);
    }
  };

  const endLive = async () => {
    if (!credentials || credentials.role !== 'host' || busy) return;
    setBusy(true);
    try {
      await api('/live', { method: 'POST', body: { action: 'end', roomId: credentials.room.id } });
      setCredentials(null);
      navigate('/studio', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : (ar ? 'تعذر إنهاء البث.' : 'Could not end the live stream.'));
    } finally {
      setBusy(false);
    }
  };

  if (id && loading) {
    return <div className="flex min-h-[70vh] items-center justify-center"><Loader2 className="size-7 animate-spin text-brand-pink" /></div>;
  }

  if (id && credentials) {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-7xl flex-col px-3 pb-24 pt-4 lg:px-6 lg:pb-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-bold text-rose-300"><span className="size-2 animate-pulse rounded-full bg-rose-400" /> LIVE</p>
            <h1 className="mt-1 truncate text-lg font-bold">{credentials.room.title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/studio" className="btn btn-ghost px-3 py-2 text-xs"><ArrowLeft className="size-4" /> {ar ? 'الاستوديو' : 'Studio'}</Link>
            {credentials.role === 'host' && <button type="button" onClick={() => void endLive()} disabled={busy} className="btn btn-danger px-3 py-2 text-xs">{ar ? 'إنهاء البث' : 'End live'}</button>}
          </div>
        </div>
        {error && <p role="alert" className="mb-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
        <div className="relative min-h-[65vh] flex-1 overflow-hidden rounded-2xl border border-white/10 bg-black">
          <LiveKitRoom
            token={credentials.token}
            serverUrl={credentials.serverUrl}
            connect={true}
            video={credentials.role !== 'viewer'}
            audio={credentials.role !== 'viewer'}
            className="h-full min-h-[65vh]"
          >
            <VideoConference />
            <LiveRoomTools
              roomId={credentials.room.id}
              role={credentials.role}
              currentUserId={user?.id || ''}
              dir={dir}
              ar={ar}
            />
          </LiveKitRoom>
        </div>
      </div>
    );
  }

  if (id && error) {
    return (
      <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-5 text-center">
        <Radio className="size-10 text-zinc-500" />
        <h1 className="mt-4 text-xl font-bold">{ar ? 'تعذر فتح البث' : 'Unable to open live stream'}</h1>
        <p className="mt-2 text-sm text-zinc-400">{error}</p>
        <Link to="/live" className="btn btn-primary mt-5">{ar ? 'استعراض البثوث' : 'Browse live rooms'}</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 pt-5 lg:pb-10">
      <div className="mb-6">
        <p className="flex items-center gap-2 text-xs font-bold tracking-widest text-rose-300"><span className="size-2 animate-pulse rounded-full bg-rose-400" /> NEXA LIVE</p>
        <h1 className="mt-2 text-2xl font-bold">{ar ? 'البث المباشر' : 'Live streaming'}</h1>
        <p className="mt-1 text-sm text-zinc-400">{ar ? 'ابدأ بثاً وتفاعل مع مجتمعك لحظياً.' : 'Go live and interact with your community in real time.'}</p>
      </div>

      <form onSubmit={startLive} className="card gold-hairline max-w-xl space-y-3 p-4">
        <label className="block text-xs font-semibold text-zinc-400">{ar ? 'عنوان البث' : 'Live title'}</label>
        <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} className="field" placeholder={ar ? 'ماذا ستشارك اليوم؟' : 'What are you sharing today?'} />
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <button type="submit" disabled={!title.trim() || busy} className="btn btn-primary w-full py-3">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Radio className="size-4" />}
          {ar ? 'ابدأ البث المباشر' : 'Start live stream'}
        </button>
        <p className="text-[11px] leading-relaxed text-zinc-500">{ar ? 'يتطلب إعداد مفاتيح LiveKit في متغيرات Vercel قبل التشغيل.' : 'LiveKit credentials must be configured in Vercel before this can run.'}</p>
      </form>

      <div className="mt-8">
        <h2 className="mb-3 text-lg font-bold">{ar ? 'البثوث النشطة' : 'Active live rooms'}</h2>
        {rooms.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => (
              <Link key={room.id} to={'/live/' + room.id} className="card flex items-center gap-3 p-4 transition hover:border-rose-400/30">
                <span className="flex size-11 items-center justify-center rounded-xl bg-rose-500/10 text-rose-300"><Radio className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{room.title}</span>
                  <span className="mt-1 block truncate text-xs text-zinc-500">@{room.owner?.username || 'NEXA'}</span>
                </span>
                <span className="rounded-md bg-rose-500/10 px-2 py-1 text-[10px] font-bold text-rose-300">LIVE</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-white/10 bg-white/[0.02] p-5 text-sm text-zinc-500">{ar ? 'لا توجد بثوث نشطة حالياً.' : 'No active live rooms right now.'}</p>
        )}
      </div>
    </div>
  );
}

function LiveRoomTools({ roomId, role, currentUserId, dir, ar }: { roomId: string; role: 'host' | 'guest' | 'viewer'; currentUserId: string; dir: 'rtl' | 'ltr'; ar: boolean }) {
  const participants = useParticipants();
  const { chatMessages, send } = useChat();
  const [guestUsername, setGuestUsername] = useState('');
  const [busyIdentity, setBusyIdentity] = useState('');
  const [error, setError] = useState('');
  const hearts = chatMessages.filter((message) => message.message === '💙').length;

  const sendHeart = () => { void send('💙').catch(() => undefined); };

  const moderate = async (action: 'mute' | 'kick', identity: string) => {
    setBusyIdentity(identity);
    setError('');
    try {
      await api('/live', { method: 'POST', body: { action, roomId, participantIdentity: identity } });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : (ar ? 'تعذر تنفيذ الإجراء.' : 'Could not complete moderation action.'));
    } finally {
      setBusyIdentity('');
    }
  };

  const inviteGuest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!guestUsername.trim()) return;
    setBusyIdentity('invite');
    setError('');
    try {
      await api('/live', { method: 'POST', body: { action: 'invite', roomId, username: guestUsername.trim() } });
      setGuestUsername('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : (ar ? 'تعذرت دعوة الضيف.' : 'Could not invite guest.'));
    } finally {
      setBusyIdentity('');
    }
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3" dir={dir}>
      <div className="pointer-events-auto flex items-center gap-2 rounded-xl bg-black/65 px-3 py-2 text-xs text-white backdrop-blur">
        <Users className="size-4" /> {participants.length} {ar ? 'مشاهد ومشارك' : 'participants'}
        <span className="mx-1 text-white/30">·</span>
        <Heart className="size-4 fill-rose-400 text-rose-400" /> {hearts}
      </div>
      <div className="pointer-events-auto flex items-center gap-2">
        <button type="button" onClick={sendHeart} className="flex size-10 items-center justify-center rounded-full bg-rose-500 text-white shadow-lg" aria-label={ar ? 'إرسال قلب' : 'Send heart'}><Heart className="size-5 fill-current" /></button>
        {role === 'host' && (
          <div className="max-h-[60vh] w-60 overflow-y-auto rounded-xl bg-black/75 p-3 text-white backdrop-blur">
            <p className="mb-2 flex items-center gap-2 text-xs font-bold"><ShieldCheck className="size-4 text-emerald-300" /> {ar ? 'إدارة المشاركين' : 'Moderation'}</p>
            <form onSubmit={inviteGuest} className="mb-3 flex gap-1.5">
              <input value={guestUsername} onChange={(event) => setGuestUsername(event.target.value)} placeholder={ar ? 'اسم الضيف' : 'Guest username'} className="min-w-0 flex-1 rounded-lg bg-white/10 px-2 py-1.5 text-xs outline-none" />
              <button type="submit" disabled={!guestUsername.trim() || busyIdentity === 'invite'} className="rounded-lg bg-white/15 px-2 text-xs">{ar ? 'دعوة' : 'Invite'}</button>
            </form>
            {participants.filter((participant) => participant.identity !== currentUserId).map((participant) => (
              <div key={participant.identity} className="flex items-center justify-between gap-2 border-t border-white/10 py-2">
                <span className="min-w-0 flex-1 truncate text-[11px]">{participant.identity.slice(0, 8)}</span>
                <button type="button" onClick={() => void moderate('mute', participant.identity)} disabled={busyIdentity === participant.identity} className="rounded-md bg-white/10 px-2 py-1 text-[10px]">{ar ? 'كتم' : 'Mute'}</button>
                <button type="button" onClick={() => void moderate('kick', participant.identity)} disabled={busyIdentity === participant.identity} className="rounded-md bg-rose-500/20 px-2 py-1 text-[10px] text-rose-200">{ar ? 'طرد' : 'Kick'}</button>
              </div>
            ))}
            {error && <p className="mt-2 text-[10px] text-rose-300">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
