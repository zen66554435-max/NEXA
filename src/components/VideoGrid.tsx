import { Eye, Heart, Play } from 'lucide-react';
import type { FeedVideo } from '../lib/types';
import { formatCount } from '../lib/format';

type Props = {
  videos: FeedVideo[];
  onOpen: (video: FeedVideo) => void;
  columns?: 3 | 4;
  emptyTitle?: string;
  emptyDesc?: string;
};

export default function VideoGrid({ videos, onOpen, columns = 3, emptyTitle, emptyDesc }: Props) {
  if (!videos.length) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm font-medium text-zinc-300">{emptyTitle}</p>
        {emptyDesc && <p className="mt-1.5 text-xs text-zinc-500">{emptyDesc}</p>}
      </div>
    );
  }

  return (
    <div className={`grid gap-1.5 ${columns === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
      {videos.map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => onOpen(v)}
          className="group relative aspect-[3/4] overflow-hidden rounded-xl bg-ink-800 text-start"
        >
          {v.poster_url ? (
            <img src={v.poster_url} alt={v.caption || 'video'} loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-105" />
          ) : (
            <div className="flex size-full items-center justify-center bg-gradient-to-br from-ink-700 to-ink-900">
              <Play className="size-6 text-white/40" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 px-2 pb-1.5 text-[11px] font-semibold text-white">
            <span className="flex items-center gap-1">
              <Play className="size-3" /> {formatCount(v.views)}
            </span>
            <span className="flex items-center gap-1">
              <Heart className="size-3" /> {formatCount(v.likes_count)}
            </span>
            <Eye className="sr-only" />
          </div>
          {v.status !== 'ready' && (
            <span className="absolute start-1.5 top-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-gold-300">
              {v.status}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
