import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Heart,
  MessageCircle,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import type { FeedVideo } from '../lib/types';
import { copyText, formatCount, formatDuration } from '../lib/format';
import { useToast } from '../components/Toast';
import Avatar from '../components/Avatar';
import Spinner from '../components/Spinner';
import VideoGrid from '../components/VideoGrid';
import CommentSheet from '../components/CommentSheet';
import SignInPrompt from '../components/SignInPrompt';

export default function VideoDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const { user } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [video, setVideo] = useState<FeedVideo | null>(null);
  const [related, setRelated] = useState<FeedVideo[]>([]);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [loadResult, setLoadResult] = useState<{ id: string; error: string | null } | null>(null);
  const loading = loadedId !== id;
  const error = loadResult && loadResult.id === id ? loadResult.error : null;
  const [muted, setMuted] = useState(true);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    api<{ video: FeedVideo }>(`/videos?id=${id}`)
      .then(async (result) => {
        if (!active) return;
        setVideo(result.video);
        try {
          const relatedResult = await api<{ items: FeedVideo[] }>('/feed?mode=foryou&limit=8');
          if (active) setRelated(relatedResult.items.filter((item) => item.id !== id).slice(0, 6));
        } catch {
          /* Related videos are optional. */
        }
      })
      .catch((err: unknown) => {
        if (active) setLoadResult({ id, error: err instanceof Error ? err.message : t('errors.videoNotFound') });
      })
      .finally(() => {
        if (active) {
          setLoadedId(id);
          setLoadResult((current) => current?.id === id ? current : { id, error: null });
        }
      });
    return () => { active = false; };
  }, [id, t]);

  const videoId = video?.id;
  useEffect(() => {
    if (videoId) api('/view', { method: 'POST', body: { videoId } }).catch(() => undefined);
  }, [videoId]);

  const react = async (kind: 'like' | 'save') => {
    if (!user) return setAuthPrompt(true);
    if (!video) return;
    const key = kind === 'like' ? 'liked' : 'saved';
    const countKey = kind === 'like' ? 'likes_count' : 'saves_count';
    const next = !video[key];
    setVideo({ ...video, [key]: next, [countKey]: video[countKey] + (next ? 1 : -1) });
    try {
      const res = await api<{ active: boolean; count: number }>(`/${kind === 'like' ? 'like' : 'save'}`, {
        method: 'POST',
        body: { videoId: video.id },
      });
      setVideo((v) => (v ? { ...v, [key]: res.active, [countKey]: res.count } : v));
    } catch {
      setVideo(video);
      push(t('common.error'), 'error');
    }
  };

  const share = async () => {
    if (!video) return;
    const url = `${window.location.origin}/v/${video.id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'NEXA', text: video.caption, url });
      } catch {
        /* dismissed */
      }
    } else {
      await copyText(url);
      push(t('common.copied'), 'success');
    }
    api('/share', { method: 'POST', body: { videoId: video.id } }).catch(() => undefined);
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Spinner size={28} />
      </div>
    );
  }

  if (error || !video) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm text-zinc-300">{error || t('errors.videoNotFound')}</p>
        <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>
          <ArrowLeft className="size-4" />
          {t('common.back')}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-5 lg:pb-10">
      <button type="button" onClick={() => navigate(-1)} className="mb-4 flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white">
        <ArrowLeft className="size-4" />
        {t('common.back')}
      </button>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="card overflow-hidden">
          <div className="relative flex items-center justify-center bg-black">
            <video
              key={video.id}
              src={video.video_url || undefined}
              poster={video.poster_url || undefined}
              controls
              autoPlay
              muted={muted}
              loop
              playsInline
              className="max-h-[74dvh] w-full object-contain"
            />
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="absolute top-3 end-3 flex size-9 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm"
            >
              {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
          </div>

          <div className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <Link to={`/profile/${video.owner?.username}`} className="flex items-center gap-2.5">
                <Avatar src={video.owner?.avatar_url} name={video.owner?.display_name} size={42} />
                <div>
                  <p className="text-sm font-semibold">{video.owner?.display_name}</p>
                  <p className="text-xs text-zinc-500">@{video.owner?.username}</p>
                </div>
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => react('like')}
                  className={`btn btn-ghost ${video.liked ? 'border-brand-pink/50 text-brand-pink' : ''}`}
                >
                  <Heart className={`size-4 ${video.liked ? 'fill-current' : ''}`} />
                  {formatCount(video.likes_count)}
                </button>
                <button type="button" onClick={() => setCommentsOpen(true)} className="btn btn-ghost">
                  <MessageCircle className="size-4" />
                  {formatCount(video.comments_count)}
                </button>
                <button
                  type="button"
                  onClick={() => react('save')}
                  className={`btn btn-ghost ${video.saved ? 'border-gold-400/50 text-gold-200' : ''}`}
                >
                  <Bookmark className={`size-4 ${video.saved ? 'fill-current' : ''}`} />
                  {formatCount(video.saves_count)}
                </button>
                <button type="button" onClick={share} className="btn btn-ghost">
                  <Share2 className="size-4" />
                  {formatCount(video.shares_count)}
                </button>
              </div>
            </div>

            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">{video.caption}</p>

            {video.hashtags?.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {video.hashtags.map((tag) => (
                  <Link
                    key={tag}
                    to={`/search?q=${encodeURIComponent(tag)}`}
                    className="rounded-full bg-white/5 px-2.5 py-1 text-xs font-semibold text-gold-200 hover:bg-white/10"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-white/5 pt-3 text-xs text-zinc-500">
              <span>{formatCount(video.views)} {t('common.views')}</span>
              <span>{formatCount(video.shares_count)} {t('common.shares')}</span>
              <span>{formatDuration(video.duration_sec)}</span>
              <span>{video.width}×{video.height}</span>
              <span className="ms-auto">{t(`common.${video.visibility === 'followers' ? 'followersOnly' : video.visibility === 'private' ? 'private' : 'public'}`)}</span>
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="card p-4">
            <h3 className="mb-3 text-sm font-bold">{t('common.trending')}</h3>
            <VideoGrid videos={related} onOpen={(v) => navigate(`/v/${v.id}`)} columns={3} emptyTitle={t('common.empty')} />
          </div>
        </aside>
      </div>

      {commentsOpen && video && (
        <CommentSheet
          video={video}
          onClose={() => setCommentsOpen(false)}
          onCountChange={(delta) =>
            setVideo((v) => (v ? { ...v, comments_count: v.comments_count + delta } : v))
          }
        />
      )}
      {authPrompt && <SignInPrompt onClose={() => setAuthPrompt(false)} />}
    </div>
  );
}
