import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Search, Sparkles, Users } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import type { CreatorSuggestion } from '../lib/types';
import VideoFeed from '../components/VideoFeed';
import Logo from '../components/Logo';
import LanguageSwitch from '../components/LanguageSwitch';
import Avatar from '../components/Avatar';
import FollowButton from '../components/FollowButton';

type Props = { mode: 'foryou' | 'following' | 'suggested' | 'new' };

export default function FeedPage({ mode }: Props) {
  const { t } = useI18n();
  const { user } = useAuth();
  const [feedLang, setFeedLang] = useState<'all' | 'ar' | 'en'>('all');
  const [suggested, setSuggested] = useState<CreatorSuggestion[]>([]);

  useEffect(() => {
    if (mode !== 'following') return;
    api<{ creators: CreatorSuggestion[] }>('/recommendations')
      .then((d) => setSuggested(d.creators || []))
      .catch(() => undefined);
  }, [mode]);

  const emptyState =
    mode === 'following' ? (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 py-10 text-center">
        <div className="gold-hairline flex size-14 items-center justify-center rounded-2xl bg-white/[0.03]">
          <Users className="size-6 text-gold-300" />
        </div>
        <h2 className="mt-2 text-lg font-bold">{t('feed.followingEmpty')}</h2>
        <p className="max-w-xs text-sm leading-relaxed text-zinc-400">{t('feed.followingEmptyDesc')}</p>
        <Link to="/search" className="btn btn-gold mt-2">
          {t('feed.explore')}
        </Link>

        {suggested.length > 0 && (
          <div className="mt-6 w-full max-w-sm space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              {t('common.suggested')}
            </p>
            {suggested.slice(0, 3).map((s) => (
              <div key={s.profile.id} className="card flex items-center gap-3 p-2.5">
                <Link to={`/profile/${s.profile.username}`}>
                  <Avatar src={s.profile.avatar_url} name={s.profile.display_name} size={38} />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{s.profile.display_name}</p>
                  <p className="truncate text-xs text-zinc-500">@{s.profile.username}</p>
                </div>
                <FollowButton userId={s.profile.id} size="sm" />
              </div>
            ))}
          </div>
        )}
      </div>
    ) : (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
        <Sparkles className="size-8 text-gold-300" />
        <h2 className="text-lg font-bold">{t('feed.noVideos')}</h2>
        <p className="max-w-xs text-sm text-zinc-400">{t('feed.noVideosDesc')}</p>
        <Link to="/upload" className="btn btn-primary mt-2">
          {t('nav.upload')}
        </Link>
      </div>
    );

  return (
    <div className="relative h-[calc(100dvh-60px)] bg-black lg:h-dvh">
      <VideoFeed mode={mode} lang={feedLang} emptyState={emptyState} className="h-full" />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
        <div className="flex items-center justify-between gap-2 px-3 pt-3">
          <Link to="/" className="pointer-events-auto lg:hidden">
            <Logo compact />
          </Link>
          <div className="glass pointer-events-auto flex rounded-full p-1">
            <NavLink
              to="/foryou"
              end
              className={({ isActive }) =>
                `rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  isActive ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                }`}
            >
              {t('feed.title')}
            </NavLink>
            <NavLink
              to="/following"
              end
              className={({ isActive }) =>
                `rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  isActive ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                }`}
            >
              {t('feed.following')}
            </NavLink>
            <NavLink
              to="/suggested"
              end
              className={({ isActive }) =>
                `rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  isActive ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                }`
              }
            >
              {t('feed.suggested')}
            </NavLink>
            <NavLink
              to="/new"
              end
              className={({ isActive }) =>
                `rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  isActive ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                }`
              }
            >
              {t('feed.new')}
            </NavLink>
          </div>
          <div className="pointer-events-auto flex items-center gap-1.5">
            <LanguageSwitch compact className="bg-black/40" />
            <Link to="/search" className="glass rounded-full p-2 text-white" aria-label={t('nav.search')}>
              <Search className="size-4" />
            </Link>
          </div>
        </div>

        <div className="mt-2 flex justify-center gap-1.5">
          {([
            ['all', t('common.all')],
            ['ar', t('common.arabic')],
            ['en', t('common.english')],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFeedLang(value)}
              className={`pointer-events-auto rounded-full px-3 py-1 text-[11px] font-semibold backdrop-blur-md transition ${
                feedLang === value
                  ? 'bg-gradient-to-r from-brand-pink/80 to-brand-violet/80 text-white'
                  : 'bg-black/35 text-zinc-300 hover:bg-black/55'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {!user && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[72px] z-20 flex justify-center lg:bottom-6">
          <Link
            to="/login"
            className="btn btn-primary pointer-events-auto px-5 py-2.5 text-xs shadow-2xl"
          >
            {t('auth.goSignIn')}
          </Link>
        </div>
      )}
    </div>
  );
}
