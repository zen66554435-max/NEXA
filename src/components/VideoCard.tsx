import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Heart, MessageCircle, Music2, Play, Share2 } from 'lucide-react';
import type { FeedVideo } from '../lib/types';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import { copyText, formatCount } from '../lib/format';
import { useToast } from './Toast';
import Avatar from './Avatar';

type Props = {
  video: FeedVideo;
  active: boolean;
  muted: boolean;
  onComments: () => void;
  onMutate: (id: string, patch: Partial<FeedVideo>) => void;
  onRequestAuth: () => void;
};

function VideoCard({ video, active, muted, onComments, onMutate, onRequestAuth }: Props) {
  const { t, dir } = useI18n();
  const { user } = useAuth();
  const { push } = useToast();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const actionLocks = useRef(new Set<string>());
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const watchedMsRef = useRef(0);
  const lastMediaTimeRef = useRef(0);
  const lastProgressSentAtRef = useRef(0);
  const completionSentRef = useRef(false);
  const hasPlayedRef = useRef(false);

  const recordWatch = useCallback((eventType: 'progress' | 'complete' | 'replay' | 'skip', watchedMs: number) => {
    if (!user) return;
    api('/watch', {
      method: 'POST',
      body: {
        videoId: video.id,
        eventType,
        watchedMs: Math.max(0, Math.round(watchedMs)),
        durationMs: Math.max(0, Math.round((video.duration_sec || 0) * 1000)),
      },
    }).catch(() => undefined);
  }, [user, video.id, video.duration_sec]);

  useEffect(() => {
    const el = videoRef.current;
    if (el) el.muted = muted;
  }, [muted]);

  useEffect(() => {
    if (active) {
      watchedMsRef.current = 0;
      lastMediaTimeRef.current = 0;
      lastProgressSentAtRef.current = Date.now();
      completionSentRef.current = false;
      hasPlayedRef.current = false;
    } else if (hasPlayedRef.current && !completionSentRef.current && watchedMsRef.current > 0) {
      recordWatch('skip', watchedMsRef.current);
      watchedMsRef.current = 0;
    }
  }, [active, video.id, recordWatch]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (active) {
      const attempt = el.play();
      if (attempt && typeof attempt.catch === 'function') {
        attempt.catch(() => {
          el.muted = true;
          el.play().catch(() => setPlaying(false));
        });
      }
    } else {
      el.pause();
    }
  }, [active]);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => undefined);
    else el.pause();
  };

  const like = async () => {
    if (!user) return onRequestAuth();
    if (actionLocks.current.has('like')) return;
    actionLocks.current.add('like');
    const next = !video.liked;
    onMutate(video.id, { liked: next, likes_count: Math.max(0, video.likes_count + (next ? 1 : -1)) });
    try {
      const res = await api<{ active: boolean; count: number }>('/like', { method: 'POST', body: { videoId: video.id } });
      onMutate(video.id, { liked: res.active, likes_count: res.count });
    } catch {
      onMutate(video.id, { liked: video.liked, likes_count: video.likes_count });
      push(t('common.error'), 'error');
    } finally {
      actionLocks.current.delete('like');
    }
  };

  const save = async () => {
    if (!user) return onRequestAuth();
    if (actionLocks.current.has('save')) return;
    actionLocks.current.add('save');
    const next = !video.saved;
    onMutate(video.id, { saved: next, saves_count: Math.max(0, video.saves_count + (next ? 1 : -1)) });
    try {
      const res = await api<{ active: boolean; count: number }>('/save', { method: 'POST', body: { videoId: video.id } });
      onMutate(video.id, { saved: res.active, saves_count: res.count });
    } catch {
      onMutate(video.id, { saved: video.saved, saves_count: video.saves_count });
      push(t('common.error'), 'error');
    } finally {
      actionLocks.current.delete('save');
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/v/${video.id}`;
    try {
      if (navigator.share) await navigator.share({ title: 'NEXA', text: video.caption, url });
      else {
        await copyText(url);
        push(t('common.copied'), 'success');
      }
    } catch (err: unknown) {
      if (!(err instanceof Error && err.name === 'AbortError')) push(t('common.error'), 'error');
      return;
    }
    api('/share', { method: 'POST', body: { videoId: video.id } }).catch(() => undefined);
    onMutate(video.id, { shares_count: video.shares_count + 1 });
  };

  const follow = async () => {
    if (!user) return onRequestAuth();
    if (actionLocks.current.has('follow')) return;
    actionLocks.current.add('follow');
    onMutate(video.id, { is_following: true });
    try {
      const res = await api<{ following: boolean }>('/follow', { method: 'POST', body: { userId: video.owner_id } });
      onMutate(video.id, { is_following: res.following });
    } catch {
      onMutate(video.id, { is_following: video.is_following });
      push(t('common.error'), 'error');
    } finally {
      actionLocks.current.delete('follow');
    }
  };

  return (
    <section className="relative h-full w-full snap-start snap-always overflow-hidden bg-black">
      <video
        ref={videoRef}
        src={video.video_url || undefined}
        poster={video.poster_url || undefined}
        loop
        playsInline
        preload={active ? 'auto' : 'metadata'}
        onClick={togglePlay}
        onPlay={() => { setPlaying(true); hasPlayedRef.current = true; }}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (!el.duration) return;
          setProgress((el.currentTime / el.duration) * 100);

          const currentTime = el.currentTime;
          const previousTime = lastMediaTimeRef.current;
          if (currentTime + 0.8 < previousTime && previousTime / el.duration > 0.8 && currentTime < 1.5) {
            recordWatch('replay', 0);
          }
          if (currentTime >= previousTime) {
            watchedMsRef.current += Math.max(0, (currentTime - previousTime) * 1000);
          }
          lastMediaTimeRef.current = currentTime;

          if (currentTime / el.duration >= 0.9 && !completionSentRef.current) {
            completionSentRef.current = true;
            recordWatch('complete', 0);
            watchedMsRef.current = 0;
          }

          if (active && Date.now() - lastProgressSentAtRef.current >= 5000 && watchedMsRef.current >= 1000) {
            recordWatch('progress', watchedMsRef.current);
            watchedMsRef.current = 0;
            lastProgressSentAtRef.current = Date.now();
          }
        }}
        onError={() => setFailed(true)}
        className="absolute inset-0 size-full object-cover"
      />

      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/90 text-center">
          <p className="text-sm text-zinc-300">{t('feed.videoUnavailable')}</p>
          <span className="text-xs text-zinc-500">{video.caption}</span>
        </div>
      )}

      {!playing && !failed && (
        <button type="button" onClick={togglePlay} className="absolute inset-0 z-[1] m-auto flex size-16 items-center justify-center text-white drop-shadow-lg" aria-label={t('feed.play')}>
          <Play className="size-12 fill-white/90" />
        </button>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

      <div className="absolute bottom-4 right-3 z-10 flex flex-col items-center gap-[18px]" dir="ltr">
        <div className="relative mb-1">
          <Link to={`/profile/${video.owner?.username || ''}`} aria-label={video.owner?.display_name || video.owner?.username || 'Creator'}>
            <Avatar src={video.owner?.avatar_url} name={video.owner?.display_name} size={46} className="ring-2 ring-white shadow-lg" />
          </Link>
          {!video.is_owner && !video.is_following && (
            <button type="button" onClick={follow} className="absolute -bottom-2 left-1/2 flex size-[19px] -translate-x-1/2 items-center justify-center rounded-full bg-[#fe2c55] text-sm font-bold leading-none text-white shadow-md" aria-label={t('common.follow')}>
              +
            </button>
          )}
        </div>
        <RailButton icon={Heart} label={formatCount(video.likes_count)} onClick={like} active={video.liked} />
        <RailButton icon={MessageCircle} label={formatCount(video.comments_count)} onClick={onComments} />
        <RailButton icon={Bookmark} label={formatCount(video.saves_count)} onClick={save} active={video.saved} />
        <RailButton icon={Share2} label={formatCount(video.shares_count)} onClick={share} />
        <div className="mt-1 flex size-11 items-center justify-center overflow-hidden rounded-full border-[3px] border-white/80 bg-zinc-800 shadow-lg">
          {video.poster_url || video.owner?.avatar_url ? (
            <img src={video.poster_url || video.owner?.avatar_url || ''} alt="" className="size-full animate-[spin_8s_linear_infinite] rounded-full object-cover" />
          ) : (
            <Music2 className="size-5 animate-[spin_8s_linear_infinite] text-white" />
          )}
        </div>
      </div>

      <div className="absolute bottom-5 left-4 right-[76px] z-10 max-w-[calc(100%-92px)] text-end text-white" dir={dir}>
        <div className="flex min-w-0 items-center gap-2 drop-shadow-[0_1px_2px_rgba(0,0,0,.95)]">
          <Link to={`/profile/${video.owner?.username || ''}`} className="truncate text-[14px] font-bold">
            {video.owner?.display_name || `@${video.owner?.username || ''}`}
          </Link>
          {video.owner?.is_verified && <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-sky-400 text-[9px] font-bold text-white">✓</span>}
        </div>
        <div className="mt-2 flex min-w-0 items-center gap-1.5 text-[11px] text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,.95)]">
          <Music2 className="size-3.5 shrink-0" />
          <span className="truncate">{t('feed.originalSound')} · @{video.owner?.username}</span>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-0.5 bg-white/20">
        <div className="h-full bg-white" style={{ width: `${progress}%` }} />
      </div>
    </section>
  );
}

function RailButton({ icon: Icon, label, onClick, active = false }: {
  icon: typeof Heart;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} className="group flex flex-col items-center gap-1 text-white transition active:scale-90">
      <Icon className={`size-[29px] drop-shadow-[0_1px_2px_rgba(0,0,0,.9)] transition group-hover:scale-110 ${active ? 'fill-white text-white' : 'text-white'}`} />
      <span className="text-[10px] font-semibold leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,.95)]">{label}</span>
    </button>
  );
}

export default memo(VideoCard);
