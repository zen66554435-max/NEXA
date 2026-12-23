import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Bell,
  House,
  Inbox,
  MessageCircle,
  UserRound,
  Clapperboard,
  Compass,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import supabase from '../lib/supabase';
import Logo from './Logo';
import Avatar from './Avatar';
import LanguageSwitch from './LanguageSwitch';

type NavItem = {
  to: string;
  label: string;
  icon: typeof Sparkles;
  end?: boolean;
};

function useUnreadCount(enabled: boolean, userId?: string) {
  const [count, setCount] = useState(0);
  const location = useLocation();

  useEffect(() => {
    if (!enabled || !userId) return;
    let active = true;
    const load = async () => {
      try {
        const data = await api<{ count: number }>('/notifications?count=1');
        if (active) setCount(data.count);
      } catch {
        /* badge is best-effort */
      }
    };
    load();
    const channel = supabase
      .channel('nexa-notifications-' + userId)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: 'user_id=eq.' + userId,
      }, load)
      .subscribe();
    const id = window.setInterval(load, 120000);
    return () => {
      active = false;
      window.clearInterval(id);
      void supabase.removeChannel(channel);
    };
  }, [enabled, userId, location.pathname]);

  return enabled && userId ? count : 0;
}

export default function AppShell() {
  const { t, dir } = useI18n();
  const { user, profile, signOut } = useAuth();
  const location = useLocation();
  const unread = useUnreadCount(!!user, user?.id);
  const isModerator = profile?.role === 'moderator' || profile?.role === 'admin';
  const isFeed =
    location.pathname === '/foryou' ||
    location.pathname === '/following' ||
    location.pathname === '/suggested' ||
    location.pathname === '/new' ||
    location.pathname.startsWith('/v/');

  const items: NavItem[] = [
    { to: '/foryou', label: t('nav.forYou'), icon: Sparkles, end: true },
    { to: '/following', label: t('nav.following'), icon: Users, end: true },
    { to: '/search', label: t('nav.search'), icon: Search, end: true },
    { to: '/messages', label: t('nav.messages'), icon: MessageCircle, end: true },
    { to: '/studio', label: t('nav.studio'), icon: Clapperboard, end: true },
    ...(isModerator ? [{ to: '/moderation', label: t('nav.moderation'), icon: ShieldCheck, end: true }] : []),
    { to: '/settings', label: t('nav.settings'), icon: Settings, end: true },
  ];

  return (
    <div className="min-h-dvh bg-ink-950">
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[252px] flex-col border-e border-white/5 bg-ink-900/85 backdrop-blur-2xl lg:flex">
        <div className="px-5 pb-4 pt-5">
          <Link to="/">
            <Logo />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 thin-scroll">
          <NavLink
            to="/foryou"
            end
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-white/[0.07] text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white'
              }`}
          >
            <Sparkles className="size-[18px]" />
            {t('nav.forYou')}
          </NavLink>
          <NavLink
            to="/following"
            end
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-white/[0.07] text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white'
              }`}
          >
            <Users className="size-[18px]" />
            {t('nav.following')}
          </NavLink>
          <NavLink
            to="/search"
            end
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-white/[0.07] text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white'
              }`}
          >
            <Search className="size-[18px]" />
            {t('nav.search')}
          </NavLink>

          <Link to="/upload" className="btn btn-primary mt-3 w-full">
            <Plus className="size-4" />
            {t('nav.upload')}
          </Link>

          <div className="pt-3">
            {items
              .filter((i) => i.to !== '/foryou' && i.to !== '/following' && i.to !== '/search')
              .map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      isActive ? 'bg-white/[0.07] text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white'
                    }`}
                >
                  <item.icon className="size-[18px]" />
                  {item.label}
                </NavLink>
              ))}
            <NavLink
              to="/notifications"
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-white/[0.07] text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white'
                }`}
            >
              <span className="relative">
                <Bell className="size-[18px]" />
                {unread > 0 && (
                  <span className="absolute -end-1.5 -top-1.5 flex size-4 items-center justify-center rounded-full bg-brand-pink text-[9px] font-bold text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </span>
              {t('nav.notifications')}
            </NavLink>
          </div>
        </nav>

        <div className="space-y-3 border-t border-white/5 p-4">
          {user ? (
            <div className="flex items-center gap-2.5">
              <Link to={`/profile/${profile?.username || ''}`}>
                <Avatar src={profile?.avatar_url} name={profile?.display_name} size={34} />
              </Link>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-zinc-100">{profile?.display_name}</p>
                <p className="truncate text-[11px] text-zinc-500">@{profile?.username}</p>
              </div>
              <button
                type="button"
                onClick={() => signOut()}
                className="text-[11px] font-semibold text-zinc-500 transition hover:text-rose-300"
              >
                {t('nav.signOut')}
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn btn-ghost w-full text-xs">
              {t('auth.goSignIn')}
            </Link>
          )}
          <LanguageSwitch compact className="w-full" />
        </div>
      </aside>

      <div className="lg:ps-[252px]">
        {!isFeed && (
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/5 bg-ink-950/85 px-4 backdrop-blur-xl lg:hidden">
            <Link to="/">
              <Logo compact />
            </Link>
            <div className="flex items-center gap-1.5">
              <LanguageSwitch compact />
              <Link
                to="/notifications"
                className="relative rounded-xl p-2 text-zinc-300 hover:bg-white/5"
                aria-label={t('nav.notifications')}
              >
                <Bell className="size-5" />
                {unread > 0 && (
                  <span className="absolute end-1 top-1 size-2 rounded-full bg-brand-pink" />
                )}
              </Link>
            </div>
          </header>
        )}

        <main>
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-black pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="grid h-16 grid-cols-5" dir={dir}>
          <NavLink to="/foryou" end className={tabClass}>
            <House className="size-[21px]" />
            <span className="text-[10px] font-medium">{t("nav.home")}</span>
          </NavLink>
          <NavLink to="/search" className={tabClass}>
            <Compass className="size-[21px]" />
            <span className="text-[10px] font-medium">{t("nav.explore")}</span>
          </NavLink>
          <NavLink to="/upload" aria-label="إنشاء فيديو" className="flex flex-col items-center justify-center">
            <span className="flex h-[29px] w-[43px] items-center justify-center rounded-[9px] border-x-[4px] border-x-[#25f4ee] bg-white shadow-[3px_0_0_#fe2c55]">
              <Plus className="size-5 text-black" strokeWidth={3} />
            </span>
          </NavLink>
          <NavLink to="/notifications" className={`${tabClass} relative`}>
            <Bell className="size-[21px]" />
            <span className="text-[10px] font-medium">{t("nav.notifications")}</span>
            {unread > 0 && <span className="absolute end-5 top-1 size-2 rounded-full bg-[#fe2c55]" />}
          </NavLink>
          <NavLink to={user && profile ? `/profile/${profile.username}` : '/login'} className={tabClass}>
            {user && profile ? <Avatar src={profile.avatar_url} name={profile.display_name} size={22} className="ring-0" /> : <UserRound className="size-[21px]" />}
            <span className="text-[10px] font-medium">{t("nav.profile")}</span>
          </NavLink>
        </div>
      </nav>

      <div className="h-[calc(64px+env(safe-area-inset-bottom))] lg:hidden" />
    </div>
  );
}

const tabClass =
  'flex flex-col items-center justify-center gap-0.5 text-zinc-500 transition aria-[current=page]:text-white';
