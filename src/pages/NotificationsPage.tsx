import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Heart, MessageCircle, Reply, UserPlus } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { api } from '../lib/api';
import type { NotificationT } from '../lib/types';
import { useTimeAgo } from '../lib/i18n';
import Avatar from '../components/Avatar';
import Spinner from '../components/Spinner';
import EmptyState from '../components/EmptyState';
import { useToast } from '../components/Toast';

const ICONS: Record<string, typeof Heart> = {
  like: Heart,
  comment: MessageCircle,
  follow: UserPlus,
  reply: Reply,
  system: Bell,
};

export default function NotificationsPage() {
  const { t } = useI18n();
  const timeAgo = useTimeAgo();
  const navigate = useNavigate();
  const { push } = useToast();
  const [items, setItems] = useState<NotificationT[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api<{ items: NotificationT[] }>('/notifications?limit=50')
      .then((data) => { if (active) setItems(data.items || []); })
      .catch((err: unknown) => {
        if (active) push(err instanceof Error ? err.message : t('common.error'), 'error');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [push, t]);

  const markAll = async () => {
    try {
      await api('/notifications', { method: 'POST', body: { all: true } });
      setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() })));
    } catch {
      push(t('common.error'), 'error');
    }
  };

  const open = async (n: NotificationT) => {
    if (!n.read_at) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)));
      api('/notifications', { method: 'POST', body: { ids: [n.id] } }).catch(() => undefined);
    }
    if (n.video?.id) navigate(`/v/${n.video.id}`);
    else if (n.actor?.username) navigate(`/profile/${n.actor.username}`);
  };

  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="mx-auto max-w-2xl px-4 pb-20 pt-5 lg:pb-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">{t('notifications.title')}</h1>
          <p className="mt-1 text-xs text-zinc-500">
            {unread > 0 ? `${unread} ${t('common.unread')}` : t('notifications.all')}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => navigate('/messages')} className="btn btn-ghost px-3 py-1.5 text-xs">
            <MessageCircle className="size-4" />
            {t('nav.messages')}
          </button>
          <button type="button" onClick={markAll} className="btn btn-ghost px-3 py-1.5 text-xs" disabled={unread === 0}>
            <CheckCheck className="size-4" />
            {t('common.markAllRead')}
          </button>
        </div>
      </div>

      {loading ? (
        <Spinner className="py-16" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={t('notifications.empty')}
          desc={t('notifications.emptyDesc')}
        />
      ) : (
        <div className="mt-5 space-y-1.5">
          {items.map((n) => {
            const Icon = ICONS[n.type] || Bell;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => open(n)}
                className={`card flex w-full items-center gap-3 p-3 text-start transition hover:border-white/15 ${
                  !n.read_at ? 'bg-white/[0.05]' : ''
                }`}
              >
                <div className="relative shrink-0">
                  <Avatar src={n.actor?.avatar_url} name={n.actor?.display_name} size={42} />
                  <span
                    className={`absolute -bottom-1 -end-1 flex size-5 items-center justify-center rounded-full ${
                      n.type === 'like' ? 'bg-brand-pink' : n.type === 'follow' ? 'bg-brand-violet' : 'bg-brand-amber'
                    } text-white`}
                  >
                    <Icon className="size-3" />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug text-zinc-200">
                    <span className="font-semibold text-white">{n.actor?.display_name || t('notifications.system')}</span>{' '}
                    {t(`notifications.${n.type}` as Parameters<typeof t>[0])}
                  </p>
                  {n.comment_body && (
                    <p className="mt-0.5 truncate text-xs text-zinc-500">{n.comment_body}</p>
                  )}
                  <p className="mt-0.5 text-[11px] text-zinc-600">{timeAgo(n.created_at)}</p>
                </div>
                {n.video?.poster_url && (
                  <img src={n.video.poster_url} alt="" className="h-14 w-10 shrink-0 rounded-md object-cover" />
                )}
                {!n.read_at && <span className="size-2 shrink-0 rounded-full bg-brand-pink" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
