import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clapperboard,
  Languages,
  Play,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Users,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import type { FeedVideo, Profile } from '../lib/types';
import { formatCount } from '../lib/format';
import Logo from '../components/Logo';
import LanguageSwitch from '../components/LanguageSwitch';

type PublicData = {
  stats: { creators: number; videos: number; views: number; likes: number; comments: number };
  videos: FeedVideo[];
  creators: Profile[];
};

const FEATURES = [
  { icon: Sparkles, title: 'landing.featureFeedTitle', desc: 'landing.featureFeedDesc' },
  { icon: UploadCloud, title: 'landing.featureUploadTitle', desc: 'landing.featureUploadDesc' },
  { icon: Users, title: 'landing.featureSocialTitle', desc: 'landing.featureSocialDesc' },
  { icon: Languages, title: 'landing.featureLangTitle', desc: 'landing.featureLangDesc' },
  { icon: ShieldCheck, title: 'landing.featureSafeTitle', desc: 'landing.featureSafeDesc' },
  { icon: Clapperboard, title: 'landing.featureSecureTitle', desc: 'landing.featureSecureDesc' },
];

const STEPS = [
  { title: 'landing.how1Title', desc: 'landing.how1Desc' },
  { title: 'landing.how2Title', desc: 'landing.how2Desc' },
  { title: 'landing.how3Title', desc: 'landing.how3Desc' },
];

export default function Landing() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [data, setData] = useState<PublicData | null>(null);

  useEffect(() => {
    api<PublicData>('/public')
      .then(setData)
      .catch(() => setData(null));
  }, []);

  const stats = [
    { label: t('landing.statCreators'), value: data?.stats.creators },
    { label: t('landing.statVideos'), value: data?.stats.videos },
    { label: t('landing.statLikes'), value: data?.stats.likes },
    { label: t('landing.statViews'), value: data?.stats.views },
  ];

  return (
    <div className="relative overflow-hidden bg-ink-950">
      <div className="pointer-events-none absolute -top-40 start-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-brand-violet/20 blur-[140px]" />
      <div className="pointer-events-none absolute top-40 end-[-120px] h-[380px] w-[380px] rounded-full bg-brand-pink/15 blur-[120px]" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link to="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitch compact />
          {user ? (
            <Link to="/foryou" className="btn btn-primary">
              {t('nav.openApp')}
            </Link>
          ) : (
            <Link to="/login" className="btn btn-primary">
              {t('auth.goSignIn')}
            </Link>
          )}
        </div>
      </header>

      <section className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-8 lg:grid-cols-2 lg:pb-28">
        <div className="animate-fade-up">
          <span className="gold-hairline inline-flex items-center gap-2 rounded-full bg-gold-400/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-200">
            <span className="size-1.5 rounded-full bg-brand-pink" />
            {t('landing.kicker')}
          </span>

          <h1 className="mt-5 text-4xl font-bold leading-[1.12] tracking-tight sm:text-5xl lg:text-[56px]">
            {t('landing.title')} <span className="text-gradient">{t('landing.titleAccent')}</span>
          </h1>

          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-zinc-400">{t('landing.subtitle')}</p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={user ? '/upload' : '/login'} className="btn btn-primary px-6 py-3 text-sm">
              {t('landing.ctaStart')}
            </Link>
            <Link to="/foryou" className="btn btn-ghost px-6 py-3 text-sm">
              <Play className="size-4 fill-current" />
              {t('landing.ctaWatch')}
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label}>
                <p className="text-2xl font-bold text-white">{s.value === undefined ? '—' : formatCount(s.value)}</p>
                <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">{s.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-zinc-600">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
            {t('landing.live')}
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-md animate-fade-up">
          <div className="absolute inset-6 rounded-[40px] bg-gradient-to-br from-brand-pink/25 via-brand-violet/25 to-brand-amber/20 blur-2xl" />
          <div className="gold-hairline relative overflow-hidden rounded-[28px] bg-ink-900 p-3 shadow-2xl">
            <img src="/logo.jpg" alt="NEXA" className="w-full rounded-[20px]" />
          </div>

          {data?.videos?.[0] && (
            <Link
              to={`/v/${data.videos[0].id}`}
              className="glass absolute -bottom-6 start-[-14px] hidden w-44 overflow-hidden rounded-2xl p-2 animate-float sm:block"
            >
              <img
                src={data.videos[0].poster_url || ''}
                alt=""
                className="h-24 w-full rounded-xl object-cover"
              />
              <p className="mt-1.5 truncate text-[11px] font-medium text-zinc-200">
                {data.videos[0].caption || `@${data.videos[0].owner?.username}`}
              </p>
            </Link>
          )}
        </div>
      </section>

      <section className="relative z-10 border-y border-white/5 bg-white/[0.02] py-16">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold">{t('landing.previewTitle')}</h2>
              <p className="mt-1.5 text-sm text-zinc-400">{t('landing.previewDesc')}</p>
            </div>
            <Link to="/search" className="hidden text-sm font-semibold text-gold-300 hover:text-gold-200 sm:block">
              {t('common.seeAll')} →
            </Link>
          </div>

          {data?.videos?.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {data.videos.map((v) => (
                <Link key={v.id} to={`/v/${v.id}`} className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-ink-800">
                  <img
                    src={v.poster_url || ''}
                    alt=""
                    className="size-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-2.5">
                    <p className="line-clamp-2 text-[11px] font-medium text-white">{v.caption}</p>
                    <p className="mt-1 text-[10px] text-zinc-400">@{v.owner?.username}</p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-white/5" />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-center text-2xl font-bold sm:text-3xl">NEXA, end to end</h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm text-zinc-400">{t('landing.footerTag')}</p>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-6 transition hover:border-gold-400/30">
              <div className="gold-hairline mb-4 flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-white/[0.06] to-transparent">
                <f.icon className="size-5 text-gold-300" />
              </div>
              <h3 className="text-base font-semibold">{t(f.title as Parameters<typeof t>[0])}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{t(f.desc as Parameters<typeof t>[0])}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="relative z-10 border-t border-white/5 bg-white/[0.02] py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center text-2xl font-bold">{t('landing.howTitle')}</h2>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="relative text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-gradient-to-br from-brand-pink via-brand-violet to-brand-amber text-lg font-bold text-white shadow-lg">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-base font-semibold">{t(s.title as Parameters<typeof t>[0])}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{t(s.desc as Parameters<typeof t>[0])}</p>
              </div>
            ))}
          </div>
          <div className="mt-14 text-center">
            <Link to={user ? '/upload' : '/login'} className="btn btn-primary px-8 py-3">
              {t('landing.ctaStart')}
            </Link>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/5 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 sm:flex-row">
          <Logo compact />
          <p className="text-xs text-zinc-500">{t('landing.footerRights')}</p>
          <LanguageSwitch compact />
        </div>
      </footer>
    </div>
  );
}
