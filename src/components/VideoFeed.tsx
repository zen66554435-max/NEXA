import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import type { FeedVideo } from '../lib/types';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import VideoCard from './VideoCard';
import CommentSheet from './CommentSheet';
import Spinner from './Spinner';
import SignInPrompt from './SignInPrompt';

type Props = {
  mode: 'foryou' | 'following' | 'suggested' | 'new';
  lang?: 'ar' | 'en' | 'all';
  focusId?: string;
  emptyState?: ReactNode;
  className?: string;
};

export default function VideoFeed({ mode, lang = 'all', focusId, emptyState, className = '' }: Props) {
  const { t } = useI18n();
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef(0);
  const viewedRef = useRef(new Set<string>());
  const loadingMoreRef = useRef(false);

  const [items, setItems] = useState<FeedVideo[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [commentsVideo, setCommentsVideo] = useState<FeedVideo | null>(null);
  const [authPrompt, setAuthPrompt] = useState(false);

  const load = useCallback(
    async (reset: boolean) => {
      const offset = reset ? 0 : offsetRef.current;
      if (reset) {
        setLoading(true);
        setError(null);
      } else {
        if (loadingMoreRef.current) return;
        loadingMoreRef.current = true;
        setLoadingMore(true);
      }
      try {
        const data = await api<{ items: FeedVideo[]; nextOffset: number; hasMore: boolean }>(
          `/feed?mode=${mode}&offset=${offset}&limit=8&lang=${lang}`,
        );
        offsetRef.current = data.nextOffset;
        setHasMore(data.hasMore);
        setItems((prev) => {
          if (reset) return data.items;
          const seen = new Set(prev.map((v) => v.id));
          return [...prev, ...data.items.filter((v) => !seen.has(v.id))];
        });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : t('errors.generic'));
      } finally {
        setLoading(false);
        setLoadingMore(false);
        loadingMoreRef.current = false;
      }
    },
    [mode, lang, t],
  );

  useEffect(() => {
    let active = true;
    api<{ items: FeedVideo[]; nextOffset: number; hasMore: boolean }>(
      `/feed?mode=${mode}&offset=0&limit=8&lang=${lang}`,
    )
      .then((data) => {
        if (!active) return;
        offsetRef.current = data.nextOffset;
        setHasMore(data.hasMore);
        setItems(data.items);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : t('errors.generic'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [mode, lang, t]);

  const syncActive = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const children = Array.from(el.querySelectorAll<HTMLElement>('[data-video-id]'));
    if (!children.length) return;
    const center = el.scrollTop + el.clientHeight / 2;
    let best = children[0];
    let bestDist = Number.POSITIVE_INFINITY;
    for (const child of children) {
      const mid = child.offsetTop + child.offsetHeight / 2;
      const dist = Math.abs(mid - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = child;
      }
    }
    const id = best.dataset.videoId;
    if (id) setActiveId((prev) => (prev === id ? prev : id));
  }, []);

  useEffect(() => {
    syncActive();
  }, [items, syncActive]);

  useEffect(() => {
    if (!focusId || !items.length) return;
    const el = scrollerRef.current?.querySelector<HTMLElement>(`[data-video-id="${focusId}"]`);
    if (el) el.scrollIntoView({ block: 'start' });
  }, [focusId, items.length]);

  useEffect(() => {
    if (!activeId || viewedRef.current.has(activeId)) return;
    viewedRef.current.add(activeId);
    api('/view', { method: 'POST', body: { videoId: activeId } }).catch(() => undefined);
    setItems((prev) => prev.map((v) => (v.id === activeId ? { ...v, views: v.views + 1 } : v)));
  }, [activeId]);

  const onScroll = () => {
    syncActive();
    const el = scrollerRef.current;
    if (el && hasMore && !loadingMore && el.scrollTop + el.clientHeight > el.scrollHeight - 400) {
      load(false);
    }
  };

  const mutate = (id: string, patch: Partial<FeedVideo>) =>
    setItems((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));

  if (loading) {
    return (
      <div className={`flex h-full items-center justify-center bg-black ${className}`}>
        <Spinner label={t('common.loading')} />
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex h-full flex-col items-center justify-center gap-3 bg-black p-6 text-center ${className}`}>
        <p className="text-sm text-zinc-300">{t('common.errorDesc')}</p>
        <button type="button" className="btn btn-ghost" onClick={() => load(true)}>
          <RefreshCw className="size-4" />
          {t('common.retry')}
        </button>
      </div>
    );
  }

  if (!items.length) {
    return <div className={`flex h-full flex-col justify-center bg-ink-950 ${className}`}>{emptyState}</div>;
  }

  return (
    <div className={`relative h-full bg-black ${className}`}>
      <div
        ref={scrollerRef}
        onScroll={onScroll}
        className="no-scrollbar h-full snap-y snap-mandatory overflow-y-scroll"
      >
        {items.map((video) => (
          <div key={video.id} data-video-id={video.id} className="h-full w-full">
            <VideoCard
              video={video}
              active={video.id === activeId}
              muted={true}
              onComments={() => setCommentsVideo(video)}
              onMutate={mutate}
              onRequestAuth={() => setAuthPrompt(true)}
            />
          </div>
        ))}
        {loadingMore && (
          <div className="flex items-center justify-center py-6">
            <Spinner />
          </div>
        )}
        {!hasMore && (
          <div className="flex flex-col items-center gap-1 py-8 text-center">
            <p className="text-sm font-medium text-zinc-200">{t('feed.endOfFeed')}</p>
            <p className="text-xs text-zinc-500">{t('feed.endOfFeedDesc')}</p>
          </div>
        )}
      </div>

      {commentsVideo && (
        <CommentSheet
          video={commentsVideo}
          onClose={() => setCommentsVideo(null)}
          onCountChange={(delta) =>
            mutate(commentsVideo.id, { comments_count: commentsVideo.comments_count + delta })
          }
        />
      )}

      {authPrompt && <SignInPrompt onClose={() => setAuthPrompt(false)} />}
    </div>
  );
}
