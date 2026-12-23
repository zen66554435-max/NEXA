import { memo, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Expand,
  Heart,
  Maximize2,
  MessageCircle,
  MoreVertical,
  Music2,
  Pause,
  Play,
  Share2,
  Trash2,
  UserX,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { FeedVideo } from '../lib/types';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import { copyText, formatCount } from '../lib/format';
import { useToast } from './Toast';
import Avatar from './Avatar';
import ReportModal from './ReportModal';

type Props = {
  video: FeedVideo;
  active: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onComments: () => void;
  onMutate: (id: string, patch: Partial<FeedVideo>) => void;
  onRemove: (id: string) => void;
  onRequestAuth: () => void;
};

function VideoCard({
  video,
  active,
  muted,
  onToggleMute,
  onComments,
  onMutate,
  onRemove,
  onRequestAuth,
}: Props) {
  const { t } = useI18n();
  const { user } = useAuth();
  const { push } = useToast();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const actionLocks = useRef(new Set<string>());
  const shellRef = useRef<HTMLElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = muted;
  }, [muted]);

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
      setPlaying(false);
    }
  }, [active]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => undefined);
    else el.pause();
  };

  const toggleFullscreen = () => {
    const el = shellRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    else el.requestFullscreen?.().catch(() => undefined);
  };

  const like = async () => {
    if (!user) return onRequestAuth();
    if (actionLocks.current.has('like')) return;
    actionLocks.current.add('like');
    const next = !video.liked;
    onMutate(video.id, { liked: next, likes_count: Math.max(0, video.likes_count + (next ? 1 : -1)) });
    try {
      const res = await api<{ active: boolean; count: number }>('/like', {
        method: 'POST',
        body: { videoId: video.id },
      });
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
      const res = await api<{ active: boolean; count: number }>('/save', {
        method: 'POST',
        body: { videoId: video.id },
      });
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
      if (navigator.share) {
        await navigator.share({ title: 'NEXA', text: video.caption, url });
      } else {
        await copyText(url);
        push(t('common.copied'), 'success');
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') push(t('common.error'), 'error');
      return;
    }
    api('/share', { method: 'POST', body: { videoId: video.id } }).catch(() => undefined);
    onMutate(video.id, { shares_count: video.shares_count + 1 });
  };

  const follow = async () => {
    if (!user) return onRequestAuth();
    if (actionLocks.current.has('follow')) return;
    actionLocks.current.add('follow');
    const next = !video.is_following;
    onMutate(video.id, { is_following: next });
    try {
      const res = await api<{ following: boolean }>('/follow', {
        method: 'POST',
        body: { userId: video.owner_id },
      });
      onMutate(video.id, { is_following: res.following });
    } catch {
      onMutate(video.id, { is_following: video.is_following });
      push(t('common.error'), 'error');
    } finally {
      actionLocks.current.delete('follow');
    }
  };

  const block = async () => {
    setMenuOpen(false);
    if (!window.confirm(t('feed.blockUserConfirm', { name: video.owner?.username || '' }))) return;
    try {
      await api('/blocks', { method: 'POST', body: { userId: video.owner_id } });
      push(t('feed.blocked'), 'success');
      onRemove(video.id);
    } catch (err: any) {
      push(err?.message || t('common.error'), 'error');
    }
  };

  const remove = async () => {
    setMenuOpen(false);
    if (!window.confirm(t('feed.deleteVideoConfirm'))) return;
    try {
      await api('/videos', { method: 'DELETE', body: { id: video.id } });
      onRemove(video.id);
      push(t('common.done'), 'success');
    } catch (err: any) {
      push(err?.message || t('common.error'), 'error');
    }
  };

  const longCaption = video.caption.length > 200;
  const shownCaption = longCaption && !expanded ? `${video.caption.slice(0, 200)}…` : video.caption;

  return (
    <section
      ref={shellRef}
      className="relative h-full w-full snap-start snap-always overflow-hidden bg-black"
    >
      <video
        ref={videoRef}
        src={video.video_url || undefined}
        poster={video.poster_url || undefined}
        loop
        playsInline
        preload={active ? 'auto' : 'metadata'}
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration) setProgress((el.currentTime / el.duration) * 100);
        }}
        onError={() => setFailed(true)}
        className="absolute inset-0 size-full object-cover sm:object-contain"
      />

      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink-950/90 text-center">
          <p className="text-sm text-zinc-300">{t('feed.videoUnavailable')}</p>
          <span className="text-xs text-zinc-500">{video.caption}</span>
        </div>
      )}

      {!playing && !failed && (
        <button
          type="button"
          onClick={togglePlay}
          className="absolute inset-0 m-auto flex size-16 items-center justify-center text-white drop-shadow-lg"
          aria-label={t('feed.play')}
        >
          <Play className="size-12 fill-white/90" />
        </button>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/60 to-transparent" />

      {/* top controls */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 text-white drop-shadow-md transition hover:scale-110"
            aria-label={muted ? t('feed.unmute') : t('feed.mute')}
          >
            {muted ? <VolumeX className="size-6" /> : <Volume2 className="size-6" />}
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 text-white drop-shadow-md transition hover:scale-110"
            aria-label="Fullscreen"
          >
            {fullscreen ? <Maximize2 className="size-5" /> : <Expand className="size-6" />}
          </button>
        </div>
      </div>

      {/* interaction rail */}
      <div className="absolute bottom-24 end-3 z-10 flex flex-col items-center gap-5 sm:bottom-28">
        <div className="relative">
          <Link to={`/profile/${video.owner?.username || ''}`}>
            <Avatar
              src={video.owner?.avatar_url}
              name={video.owner?.display_name}
              size={46}
              className="ring-2 ring-white/80"
            />
          </Link>
          {!video.is_owner && (
            <button
              type="button"
              onClick={follow}
              className="absolute -bottom-2 start-1/2 -translate-x-1/2 text-2xl leading-none text-white drop-shadow rtl:translate-x-1/2"
              aria-label={video.is_following ? t('common.unfollow') : t('common.follow')}
            >
              {video.is_following ? '✓' : '+'}
            </button>
          )}
        </div>

        <RailButton
          icon={Heart}
          active={video.liked}
          label={formatCount(video.likes_count)}
          onClick={like}
          activeClass="text-brand-pink"
        />
        <RailButton
          icon={MessageCircle}
          label={formatCount(video.comments_count)}
          onClick={onComments}
        />
        <RailButton
          icon={Bookmark}
          active={video.saved}
          label={formatCount(video.saves_count)}
          onClick={save}
          activeClass="text-gold-300"
        />
        <RailButton
          icon={Share2}
          label={formatCount(video.shares_count)}
          onClick={share}
        />
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="p-1.5 text-white drop-shadow-md transition hover:scale-110"
            aria-label={t('feed.moreOptions')}
          >
            <MoreVertical className="size-6" />
          </button>
          {menuOpen && (
            <div className="glass absolute bottom-0 end-10 w-48 animate-pop rounded-2xl p-1.5 shadow-2xl">
              {video.is_owner ? (
                <button
                  type="button"
                  onClick={remove}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-300 hover:bg-white/5"
                >
                  <Trash2 className="size-4" />
                  {t('feed.deleteVideo')}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setReporting(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/5"
                  >
                    <span className="size-4 text-center text-sm">⚑</span>
                    {t('feed.reportVideo')}
                  </button>
                  <button
                    type="button"
                    onClick={block}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/5"
                  >
                    <UserX className="size-4" />
                    {t('feed.blockUser')}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  copyText(`${window.location.origin}/v/${video.id}`).then(() =>
                    push(t('common.copied'), 'success'),
                  );
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/5"
              >
                <Share2 className="size-4" />
                {t('feed.shareLink')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* caption block */}
      <div className="absolute inset-x-3 bottom-4 z-10 me-16 max-w-[calc(100%-84px)] sm:bottom-6">
        <Link
          to={`/profile/${video.owner?.username || ''}`}
          className="flex items-center gap-2 text-sm font-semibold text-white drop-shadow"
        >
          <span className="truncate">@{video.owner?.username}</span>
          {video.owner?.is_verified && (
            <span className="flex size-4 items-center justify-center rounded-full bg-sky-400 text-[9px] font-bold text-white">
              ✓
            </span>
          )}
          {!video.is_owner && (
            <button
              type="button"
              onClick={follow}
              className="ms-1 rounded-full border border-white/40 px-2.5 py-0.5 text-[11px] font-bold text-white transition hover:bg-white/15"
            >
              {video.is_following ? t('common.following') : t('common.follow')}
            </button>
          )}
        </Link>

        {shownCaption && (
          <div className="mt-2 text-[13px] leading-relaxed text-white/95">
            <p className="line-clamp-3 whitespace-pre-wrap break-words drop-shadow sm:line-clamp-4">{shownCaption}</p>
            {longCaption && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="mt-1 text-xs font-semibold text-white/70 hover:text-white"
              >
                {expanded ? t('common.showLess') : t('common.showMore')}
              </button>
            )}
          </div>
        )}

        {video.hashtags?.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5">
            {video.hashtags.map((tag) => (
              <Link
                key={tag}
                to={`/search?q=${encodeURIComponent(tag)}`}
                className="text-xs font-semibold text-white/85 hover:text-gold-300"
              >
                #{tag}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-white/75">
          <Music2 className="size-3.5" />
          <span className="truncate">{t('feed.originalSound')} · @{video.owner?.username}</span>
        </div>
      </div>

      <div className="absolute inset-x-0 top-0 h-0.5 bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-brand-pink via-brand-violet to-brand-amber"
          style={{ width: `${progress}%` }}
        />
      </div>

      {reporting && (
        <ReportModal targetType="video" targetId={video.id} onClose={() => setReporting(false)} />
      )}
    </section>
  );
}

function RailButton({
  icon: Icon,
  label,
  onClick,
  active = false,
  activeClass = 'text-brand-pink',
}: {
  icon: typeof Heart;
  label: string;
  onClick: () => void;
  active?: boolean;
  activeClass?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center gap-1 text-white transition active:scale-90"
    >
      <Icon
        className={`size-8 drop-shadow-md transition group-hover:scale-110 ${active ? `${activeClass} fill-current` : ''}`}
      />
      <span className="text-[11px] font-semibold drop-shadow">{label}</span>
    </button>
  );
}

export default memo(VideoCard);
