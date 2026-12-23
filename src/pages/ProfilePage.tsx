import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Ban,
  CalendarDays,
  Link as LinkIcon,
  MoreVertical,
  Settings,
  Share2,
  ShieldAlert,
  Users,
  Clapperboard,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import type { FeedVideo, Profile } from '../lib/types';
import { copyText, formatCount } from '../lib/format';
import { useToast } from '../components/Toast';
import Avatar from '../components/Avatar';
import Spinner from '../components/Spinner';
import VideoGrid from '../components/VideoGrid';
import ReportModal from '../components/ReportModal';
import EmptyState from '../components/EmptyState';

type ProfileData = {
  profile: Profile;
  is_self: boolean;
  is_following: boolean;
  is_blocked: boolean;
  is_blocking_me: boolean;
};

type Tab = 'videos' | 'liked' | 'saved';

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { t } = useI18n();
  const { user } = useAuth();
  const { push } = useToast();
  const [data, setData] = useState<ProfileData | null>(null);
  const [tab, setTab] = useState<Tab>('videos');
  const [videos, setVideos] = useState<FeedVideo[]>([]);
  const [loadedUsername, setLoadedUsername] = useState<string | null>(null);
  const [profileLoadError, setProfileLoadError] = useState<{ username: string; message: string } | null>(null);
  const loading = loadedUsername !== username;
  const error = profileLoadError && profileLoadError.username === username ? profileLoadError.message : null;
  const [loadedVideosKey, setLoadedVideosKey] = useState('');
  const videosKey = data ? data.profile.id + ':' + tab : '';
  const videosLoading = !!videosKey && loadedVideosKey !== videosKey;
  const [following, setFollowing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    if (!username) return;
    let active = true;
    api<ProfileData>(`/profiles?username=${encodeURIComponent(username)}`)
      .then((result) => {
        if (!active) return;
        setData(result);
        setFollowing(result.is_following);
        setTab('videos');
      })
      .catch((err: unknown) => {
        if (active) setProfileLoadError({
          username,
          message: err instanceof Error ? err.message : t('errors.notFound'),
        });
      })
      .finally(() => {
        if (active) setLoadedUsername(username);
      });
    return () => { active = false; };
  }, [username, t]);

  useEffect(() => {
    if (!data) return;
    let active = true;
    const path = tab === 'videos'
      ? `/videos?owner=${data.profile.id}&limit=30`
      : `/videos?${tab}=1`;
    api<{ items: FeedVideo[] }>(path)
      .then((result) => { if (active) setVideos(result.items || []); })
      .catch(() => { if (active) setVideos([]); })
      .finally(() => { if (active) setLoadedVideosKey(videosKey); });
    return () => { active = false; };
  }, [data, tab, videosKey]);

  const toggleFollow = async () => {
    if (!data) return;
    if (!user) {
      window.location.href = '/login';
      return;
    }
    try {
      const res = await api<{ following: boolean }>('/follow', {
        method: 'POST',
        body: { userId: data.profile.id },
      });
      setFollowing(res.following);
      setData((d) => (d ? { ...d, is_following: res.following } : d));
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    }
  };

  const toggleBlock = async () => {
    if (!data) return;
    setMenuOpen(false);
    try {
      const res = await api<{ blocked: boolean }>('/blocks', {
        method: 'POST',
        body: { userId: data.profile.id },
      });
      setData((d) => (d ? { ...d, is_blocked: res.blocked } : d));
      push(res.blocked ? t('feed.blocked') : t('feed.unblocked'), 'success');
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size={28} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        icon={Users}
        title={error || t('errors.notFound')}
        action={
          <Link to="/search" className="btn btn-ghost">
            {t('nav.search')}
          </Link>
        }
      />
    );
  }

  const { profile, is_self, is_blocked, is_blocking_me } = data;

  if (is_blocked || is_blocking_me) {
    return (
      <div className="mx-auto max-w-2xl px-4 pb-20 pt-10 text-center">
        <div className="gold-hairline mx-auto flex size-16 items-center justify-center rounded-2xl bg-white/[0.03]">
          <Ban className="size-7 text-gold-300" />
        </div>
        <h1 className="mt-4 text-xl font-bold">
          {is_blocked ? t('profile.blocked') : t('profile.blockingYou')}
        </h1>
        <p className="mt-2 text-sm text-zinc-400">{t('profile.blockedDesc')}</p>
        {is_blocked && (
          <button type="button" onClick={toggleBlock} className="btn btn-gold mt-5">
            {t('common.unblock')}
          </button>
        )}
      </div>
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'videos', label: t('profile.videos') },
    ...(is_self
      ? [
          { key: 'liked' as const, label: t('profile.liked') },
          { key: 'saved' as const, label: t('profile.saved') },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-4 lg:pb-10">
      <div className="relative h-28 overflow-hidden rounded-2xl bg-gradient-to-r from-brand-pink/25 via-brand-violet/25 to-brand-amber/20 sm:h-36">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.12),transparent_60%)]" />
      </div>

      <div className="-mt-10 px-2 sm:px-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Avatar
            src={profile.avatar_url}
            name={profile.display_name}
            size={92}
            className="ring-4 ring-ink-950"
          />
          <div className="flex flex-wrap items-center gap-2 pb-1">
            {is_self ? (
              <>
                <Link to="/settings" className="btn btn-ghost">
                  <Settings className="size-4" />
                  {t('profile.edit')}
                </Link>
                <Link to="/studio" className="btn btn-primary">
                  <Clapperboard className="size-4" />
                  {t('nav.studio')}
                </Link>
              </>
            ) : (
              <>
                <button type="button" onClick={toggleFollow} className={`btn ${following ? 'btn-ghost' : 'btn-primary'}`}>
                  {following ? t('common.following') : t('common.follow')}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await copyText(`${window.location.origin}/profile/${profile.username}`);
                    push(t('common.copied'), 'success');
                  }}
                  className="btn btn-ghost px-3"
                  aria-label={t('profile.shareProfile')}
                >
                  <Share2 className="size-4" />
                </button>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMenuOpen((v) => !v)}
                    className="btn btn-ghost px-3"
                    aria-label={t('common.more')}
                  >
                    <MoreVertical className="size-4" />
                  </button>
                  {menuOpen && (
                    <div className="glass absolute end-0 top-11 z-20 w-52 animate-pop rounded-2xl p-1.5 shadow-2xl">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setReporting(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/5"
                      >
                        <ShieldAlert className="size-4" />
                        {t('profile.reportUser')}
                      </button>
                      <button
                        type="button"
                        onClick={toggleBlock}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-200 hover:bg-white/5"
                      >
                        <Ban className="size-4" />
                        {is_blocked ? t('common.unblock') : t('common.block')}
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="mt-3">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">{profile.display_name}</h1>
            {profile.is_verified && (
              <span className="flex size-5 items-center justify-center rounded-full bg-brand-pink text-[11px] text-white">✓</span>
            )}
          </div>
          <p className="text-sm text-zinc-500">@{profile.username}</p>
          {profile.bio && <p className="mt-2 max-w-xl whitespace-pre-line text-sm leading-relaxed text-zinc-300">{profile.bio}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
            {profile.website && (
              <a
                href={profile.website}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 text-gold-300 hover:underline"
              >
                <LinkIcon className="size-3.5" />
                {profile.website.replace(/^https?:\/\//, '')}
              </a>
            )}
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-3.5" />
              {t('profile.joined')} {new Date(profile.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-6">
            <Stat value={formatCount(profile.follower_count)} label={t('common.followers')} />
            <Stat value={formatCount(profile.following_count)} label={t('common.followingCount')} />
            <Stat value={formatCount(profile.likes_received)} label={t('common.likes')} />
            <Stat value={formatCount(profile.video_count)} label={t('common.videos')} />
          </div>
        </div>
      </div>

      <div className="mt-6 flex gap-1 border-b border-white/5">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`relative px-4 py-2.5 text-sm font-semibold transition ${
              tab === item.key ? 'text-white' : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            {item.label}
            {tab === item.key && (
              <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-gradient-to-r from-brand-pink via-brand-violet to-brand-amber" />
            )}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {videosLoading ? (
          <Spinner className="py-12" />
        ) : (
          <VideoGrid
            videos={videos}
            onOpen={(v) => (window.location.href = `/v/${v.id}`)}
            columns={3}
            emptyTitle={
              tab === 'videos'
                ? t('profile.noVideos')
                : tab === 'liked'
                  ? t('profile.noLiked')
                  : t('profile.noSaved')
            }
          />
        )}
      </div>

      {reporting && (
        <ReportModal
          targetType="user"
          targetId={profile.id}
          onClose={() => setReporting(false)}
        />
      )}
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="text-lg font-bold leading-none">{value}</p>
      <p className="mt-1 text-[11px] text-zinc-500">{label}</p>
    </div>
  );
}
