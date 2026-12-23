import { useCallback, useEffect, useState } from 'react';
import { Ban, CheckCircle2, RotateCcw, ShieldAlert, ShieldCheck, Trash2, Users } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import type { Profile, ReportT } from '../lib/types';
import { useTimeAgo } from '../lib/i18n';
import { useToast } from '../components/Toast';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import Avatar from '../components/Avatar';

type ModData = {
  stats: { openReports: number; bannedUsers: number; removedVideos: number; removedComments: number };
  banned: (Profile & { banned_at: string | null; ban_reason: string | null })[];
  removedVideos: {
    id: string;
    caption: string;
    poster_url: string | null;
    created_at: string;
    removed_reason: string | null;
    owner: Profile | null;
  }[];
  removedComments: { id: string; body: string; created_at: string; owner: Profile | null }[];
};

type Tab = 'queue' | 'content' | 'banned';

export default function ModerationPage() {
  const { t } = useI18n();
  const timeAgo = useTimeAgo();
  const { profile } = useAuth();
  const { push } = useToast();
  const [tab, setTab] = useState<Tab>('queue');
  const [data, setData] = useState<ModData | null>(null);
  const [reports, setReports] = useState<ReportT[]>([]);
  const [loaded, setLoaded] = useState(false);
  const loading = isModerator && !loaded;
  const [note, setNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const isModerator = profile?.role === 'moderator' || profile?.role === 'admin';

  const load = useCallback(async () => {
    const [mod, rep] = await Promise.all([
      api<ModData>('/moderation'),
      api<{ items: ReportT[] }>('/reports'),
    ]);
    setData(mod);
    setReports(rep.items || []);
  }, []);

  useEffect(() => {
    if (!isModerator) return;
    let active = true;
    Promise.all([
      api<ModData>('/moderation'),
      api<{ items: ReportT[] }>('/reports'),
    ])
      .then(([modData, reportData]) => {
        if (!active) return;
        setData(modData);
        setReports(reportData.items || []);
      })
      .catch((err: unknown) => {
        if (active) push(err instanceof Error ? err.message : t('common.error'), 'error');
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => { active = false; };
  }, [isModerator, push, t]);

  const act = async (report: ReportT, action: 'dismiss' | 'remove' | 'ban') => {
    setBusyId(report.id);
    try {
      await api('/reports', { method: 'PATCH', body: { id: report.id, action, note } });
      push(t('moderation.actionDone'), 'success');
      setNote('');
      await load();
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const moderationAction = async (body: Record<string, unknown>) => {
    try {
      await api('/moderation', { method: 'POST', body });
      push(t('moderation.actionDone'), 'success');
      await load();
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    }
  };

  if (!isModerator) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title={t('moderation.roleRequired')}
        desc={t('moderation.roleRequiredDesc')}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-5 lg:pb-10">
      <h1 className="text-xl font-bold sm:text-2xl">{t('moderation.title')}</h1>
      <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">{t('moderation.subtitle')}</p>

      {loading || !data ? (
        <Spinner className="py-16" />
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard
              icon={ShieldAlert}
              label={t('moderation.openReports')}
              value={String(data.stats.openReports)}
              accent
            />
            <StatCard icon={Ban} label={t('moderation.bannedUsers')} value={String(data.stats.bannedUsers)} />
            <StatCard icon={Trash2} label={t('moderation.removedVideos')} value={String(data.stats.removedVideos)} />
            <StatCard icon={Trash2} label={t('moderation.removedComments')} value={String(data.stats.removedComments)} />
          </div>

          <div className="mt-6 flex gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
            {([
              ['queue', t('moderation.queue')],
              ['content', t('moderation.contentTab')],
              ['banned', t('moderation.bannedUsers')],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                  tab === key ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'queue' && (
            <div className="mt-4">
              {reports.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title={t('moderation.emptyQueue')}
                  desc={t('moderation.emptyQueueDesc')}
                />
              ) : (
                <div className="space-y-3">
                  {reports.map((r) => (
                    <div key={r.id} className="card p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <Avatar src={r.reporter?.avatar_url} name={r.reporter?.display_name} size={34} />
                          <div>
                            <p className="text-xs text-zinc-400">
                              {t('moderation.reporter')}{' '}
                              <span className="font-semibold text-zinc-200">@{r.reporter?.username}</span>
                            </p>
                            <p className="text-[11px] text-zinc-600">
                              {t(`moderation.status${r.status.charAt(0).toUpperCase()}${r.status.slice(1)}` as Parameters<typeof t>[0])} ·{' '}
                              {timeAgo(r.created_at)}
                            </p>
                          </div>
                        </div>
                        <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-rose-200">
                          {r.target_type} · {r.reason}
                        </span>
                      </div>

                      <div className="mt-3 rounded-xl border border-white/5 bg-black/30 p-3">
                        {r.target_video && (
                          <div className="flex gap-3">
                            {r.target_video.poster_url && (
                              <img src={r.target_video.poster_url} alt="" className="h-16 w-11 rounded-md object-cover" />
                            )}
                            <div className="min-w-0">
                              <p className="line-clamp-2 text-sm text-zinc-200">{r.target_video.caption}</p>
                              <p className="mt-1 text-[11px] text-zinc-500">
                                {t('moderation.video')} · @{r.target_video.owner?.username} · {r.target_video.status}
                              </p>
                            </div>
                          </div>
                        )}
                        {r.target_comment && (
                          <p className="text-sm text-zinc-200">
                            {t('moderation.comment')} · @{r.target_comment.owner?.username}: “{r.target_comment.body || '—'}”
                          </p>
                        )}
                        {r.target_user && (
                          <div className="flex items-center gap-2.5">
                            <Avatar src={r.target_user.avatar_url} name={r.target_user.display_name} size={34} />
                            <div>
                              <p className="text-sm font-semibold">{r.target_user.display_name}</p>
                              <p className="text-[11px] text-zinc-500">@{r.target_user.username}</p>
                            </div>
                          </div>
                        )}
                        {r.details && <p className="mt-2 text-xs italic text-zinc-500">{r.details}</p>}
                      </div>

                      {r.status === 'open' ? (
                        <>
                          <input
                            className="field mt-3 py-2 text-xs"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder={t('moderation.resolveNote')}
                          />
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => act(r, 'dismiss')}
                              disabled={busyId === r.id}
                              className="btn btn-ghost px-3 py-1.5 text-xs"
                            >
                              {t('moderation.dismiss')}
                            </button>
                            <button
                              type="button"
                              onClick={() => act(r, 'remove')}
                              disabled={busyId === r.id}
                              className="btn btn-danger px-3 py-1.5 text-xs"
                            >
                              {t('moderation.removeContent')}
                            </button>
                            <button
                              type="button"
                              onClick={() => act(r, 'ban')}
                              disabled={busyId === r.id}
                              className="btn btn-danger px-3 py-1.5 text-xs"
                            >
                              {t('moderation.banUser')}
                            </button>
                          </div>
                        </>
                      ) : (
                        <p className="mt-3 text-[11px] text-zinc-500">
                          {r.resolution || t(`moderation.status${r.status.charAt(0).toUpperCase()}${r.status.slice(1)}` as Parameters<typeof t>[0])}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'content' && (
            <div className="mt-4 space-y-6">
              <div>
                <h3 className="text-sm font-bold">{t('moderation.removedVideos')}</h3>
                {data.removedVideos.length === 0 ? (
                  <p className="mt-2 text-sm text-zinc-500">{t('moderation.noRemoved')}</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {data.removedVideos.map((v) => (
                      <div key={v.id} className="card flex items-center gap-3 p-3">
                        {v.poster_url && (
                          <img src={v.poster_url} alt="" className="h-14 w-10 rounded-md object-cover" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-1 text-sm text-zinc-200">{v.caption || '—'}</p>
                          <p className="text-[11px] text-zinc-500">
                            @{v.owner?.username} · {v.removed_reason || ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => moderationAction({ action: 'restore_video', videoId: v.id })}
                          className="btn btn-ghost px-3 py-1.5 text-xs"
                        >
                          <RotateCcw className="size-3.5" />
                          {t('moderation.restore')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold">{t('moderation.removedComments')}</h3>
                {data.removedComments.length === 0 ? (
                  <p className="mt-2 text-sm text-zinc-500">{t('moderation.noRemoved')}</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {data.removedComments.map((c) => (
                      <div key={c.id} className="card flex items-center gap-3 p-3">
                        <Avatar src={c.owner?.avatar_url} name={c.owner?.display_name} size={32} />
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm text-zinc-200">{c.body}</p>
                          <p className="text-[11px] text-zinc-500">@{c.owner?.username}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => moderationAction({ action: 'restore_comment', commentId: c.id })}
                          className="btn btn-ghost px-3 py-1.5 text-xs"
                        >
                          <RotateCcw className="size-3.5" />
                          {t('moderation.restore')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'banned' && (
            <div className="mt-4">
              {data.banned.length === 0 ? (
                <EmptyState icon={Users} title={t('moderation.noBanned')} />
              ) : (
                <div className="space-y-2">
                  {data.banned.map((p) => (
                    <div key={p.id} className="card flex items-center gap-3 p-3">
                      <Avatar src={p.avatar_url} name={p.display_name} size={38} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{p.display_name}</p>
                        <p className="truncate text-[11px] text-zinc-500">
                          @{p.username} · {p.ban_reason || ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => moderationAction({ action: 'unban', userId: p.id })}
                        className="btn btn-gold px-3 py-1.5 text-xs"
                      >
                        {t('moderation.unbanUser')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  accent = false,
}: {
  icon: typeof Ban;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className={`card p-3.5 ${accent ? 'border-rose-500/30' : ''}`}>
      <Icon className={`size-4 ${accent ? 'text-rose-300' : 'text-gold-300'}`} />
      <p className="mt-2 text-xl font-bold leading-none">{value}</p>
      <p className="mt-1 text-[11px] text-zinc-500">{label}</p>
    </div>
  );
}
