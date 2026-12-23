import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Copy, ExternalLink, Eye, Heart, MessageCircle, Radio, Trash2, Upload } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { api } from '../lib/api';
import type { FeedVideo } from '../lib/types';
import { copyText, formatCount } from '../lib/format';
import { useToast } from '../components/Toast';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';

const STATUS_STYLE: Record<string, string> = {
  ready: 'bg-emerald-500/15 text-emerald-300',
  processing: 'bg-gold-400/15 text-gold-200',
  failed: 'bg-rose-500/15 text-rose-300',
  removed: 'bg-zinc-500/20 text-zinc-300',
};

export default function StudioPage() {
  const { t, lang } = useI18n();
  const { push } = useToast();
  const [videos, setVideos] = useState<FeedVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchVideos = useCallback(async () => {
    const data = await api<{ items: FeedVideo[] }>('/videos?mine=1');
    return data.items;
  }, []);

  useEffect(() => {
    let active = true;
    fetchVideos()
      .then((items) => { if (active) setVideos(items); })
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : t('common.error')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fetchVideos, t]);

  const hasProcessing = videos.some((v) => v.status === 'processing');

  useEffect(() => {
    if (!hasProcessing) return;
    const interval = window.setInterval(() => fetchVideos().then(setVideos).catch(() => undefined), 2500);
    const stop = window.setTimeout(() => window.clearInterval(interval), 30000);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(stop);
    };
  }, [hasProcessing, fetchVideos]);

  const remove = async (video: FeedVideo) => {
    if (!window.confirm(t('feed.deleteVideoConfirm'))) return;
    try {
      await api('/videos', { method: 'DELETE', body: { id: video.id } });
      setVideos((prev) => prev.filter((v) => v.id !== video.id));
      push(t('common.done'), 'success');
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    }
  };

  const totalViews = videos.reduce((sum, v) => sum + v.views, 0);
  const totalLikes = videos.reduce((sum, v) => sum + v.likes_count, 0);

  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-5 lg:pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">{t('studio.title')}</h1>
          <p className="mt-1.5 text-sm text-zinc-400">{t('studio.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/live" className="btn btn-ghost">
            <Radio className="size-4" />
            {lang === 'ar' ? 'ابدأ بثاً مباشراً' : 'Start live'}
          </Link>
          <Link to="/upload" className="btn btn-primary">
            <Upload className="size-4" />
            {t('studio.uploadFirst')}
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard icon={BarChart3} label={t('studio.totalViews')} value={formatCount(totalViews)} />
        <StatCard icon={Heart} label={t('studio.totalLikes')} value={formatCount(totalLikes)} />
        <StatCard icon={MessageCircle} label={t('common.videos')} value={String(videos.length)} />
      </div>

      {loading ? (
        <Spinner className="py-16" />
      ) : error ? (
        <p className="mt-8 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      ) : videos.length === 0 ? (
        <EmptyState
          icon={Upload}
          title={t('studio.noVideos')}
          desc={t('studio.noVideosDesc')}
          action={
            <Link to="/upload" className="btn btn-primary">
              {t('studio.uploadFirst')}
            </Link>
          }
        />
      ) : (
        <div className="mt-6 space-y-2.5">
          {videos.map((v) => (
            <div key={v.id} className="card flex gap-3 p-3">
              <Link to={v.status === 'ready' ? `/v/${v.id}` : '/studio'} className="relative shrink-0">
                <div className="h-24 w-16 overflow-hidden rounded-lg bg-ink-800">
                  {v.poster_url ? (
                    <img src={v.poster_url} alt="" className="size-full object-cover" />
                  ) : (
                    <div className="flex size-full items-center justify-center text-zinc-600">
                      <Upload className="size-4" />
                    </div>
                  )}
                </div>
              </Link>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${STATUS_STYLE[v.status] || STATUS_STYLE.ready}`}>
                    {t(`common.${v.status}` as Parameters<typeof t>[0])}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {t(`common.${v.visibility === 'followers' ? 'followersOnly' : v.visibility === 'private' ? 'private' : 'public'}`)}
                  </span>
                  {v.status === 'failed' && v.fail_reason && (
                    <span className="text-[11px] text-rose-300">{v.fail_reason}</span>
                  )}
                </div>
                <p className="mt-1.5 line-clamp-2 text-sm text-zinc-200">{v.caption || '—'}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
                  <span className="flex items-center gap-1">
                    <Eye className="size-3" /> {formatCount(v.views)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Heart className="size-3" /> {formatCount(v.likes_count)}
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageCircle className="size-3" /> {formatCount(v.comments_count)}
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 flex-col justify-center gap-1.5">
                {v.status === 'ready' && (
                  <>
                    <Link to={`/v/${v.id}`} className="btn btn-ghost px-2.5 py-1.5 text-[11px]">
                      <ExternalLink className="size-3.5" />
                      {t('common.open')}
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        await copyText(`${window.location.origin}/v/${v.id}`);
                        push(t('studio.linkCopied'), 'success');
                      }}
                      className="btn btn-ghost px-2.5 py-1.5 text-[11px]"
                    >
                      <Copy className="size-3.5" />
                      {t('common.copy')}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => remove(v)}
                  className="btn btn-danger px-2.5 py-1.5 text-[11px]"
                >
                  <Trash2 className="size-3.5" />
                  {t('common.delete')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: typeof Eye; label: string; value: string }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <div className="gold-hairline flex size-10 items-center justify-center rounded-xl bg-white/[0.03]">
        <Icon className="size-4 text-gold-300" />
      </div>
      <div>
        <p className="text-lg font-bold leading-none">{value}</p>
        <p className="mt-1 text-[11px] text-zinc-500">{label}</p>
      </div>
    </div>
  );
}
