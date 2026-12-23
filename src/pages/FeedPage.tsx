import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as Tabs from '@radix-ui/react-tabs';
import useEmblaCarousel from 'embla-carousel-react';
import { motion, useReducedMotion } from 'motion/react';
import { Search, Radio, Users, Sparkles } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { api } from '../lib/api';
import type { CreatorSuggestion } from '../lib/types';
import VideoFeed from '../components/VideoFeed';
import Avatar from '../components/Avatar';
import FollowButton from '../components/FollowButton';

type Props = { mode: 'foryou' | 'following' | 'suggested' | 'new' };

const FEED_MODES = ['suggested', 'following', 'foryou'] as const;
type FeedMode = (typeof FEED_MODES)[number];

const PATH_BY_MODE: Record<FeedMode, string> = {
  suggested: '/suggested',
  following: '/following',
  foryou: '/foryou',
};

function normalizeMode(mode: Props['mode']): FeedMode {
  return mode === 'new' ? 'foryou' : mode;
}

export default function FeedPage({ mode }: Props) {
  const { t, dir } = useI18n();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const activeMode = normalizeMode(mode);
  const activeIndex = FEED_MODES.indexOf(activeMode);
  const [suggested, setSuggested] = useState<CreatorSuggestion[]>([]);
  const [emblaRef, emblaApi] = useEmblaCarousel({
    axis: 'x',
    direction: 'rtl',
    align: 'start',
    containScroll: false,
    duration: reduceMotion ? 0 : 24,
  });

  useEffect(() => {
    if (mode !== 'following') return;
    api<{ creators: CreatorSuggestion[] }>('/recommendations')
      .then((d) => setSuggested(d.creators || []))
      .catch(() => undefined);
  }, [mode]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.scrollTo(activeIndex, reduceMotion ? true : false);
  }, [emblaApi, activeIndex, reduceMotion]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => {
      const nextMode = FEED_MODES[emblaApi.selectedScrollSnap()];
      if (nextMode && nextMode !== activeMode) navigate(PATH_BY_MODE[nextMode]);
    };
    emblaApi.on('select', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi, activeMode, navigate]);

  const emptyState =
    mode === 'following' ? (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 py-10 text-center">
        <div className="flex size-14 items-center justify-center rounded-full border border-white/10 bg-white/[0.04]">
          <Users className="size-6 text-white" />
        </div>
        <h2 className="mt-2 text-lg font-bold">{t('feed.followingEmpty')}</h2>
        <p className="max-w-xs text-sm leading-relaxed text-zinc-400">{t('feed.followingEmptyDesc')}</p>
        <Link to="/search" className="mt-2 rounded-full bg-white px-5 py-2 text-sm font-bold text-black">
          {t('feed.explore')}
        </Link>
        {suggested.length > 0 && (
          <div className="mt-6 w-full max-w-sm space-y-2">
            {suggested.slice(0, 3).map((s) => (
              <div key={s.profile.id} className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-2.5">
                <Link to={`/profile/${s.profile.username}`}>
                  <Avatar src={s.profile.avatar_url} name={s.profile.display_name} size={38} />
                </Link>
                <div className="min-w-0 flex-1 text-start">
                  <p className="truncate text-sm font-semibold">{s.profile.display_name}</p>
                  <p className="truncate text-xs text-zinc-400">@{s.profile.username}</p>
                </div>
                <FollowButton userId={s.profile.id} size="sm" />
              </div>
            ))}
          </div>
        )}
      </div>
    ) : (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
        <Sparkles className="size-8 text-white" />
        <h2 className="text-lg font-bold">{t('feed.noVideos')}</h2>
        <p className="max-w-xs text-sm text-zinc-400">{t('feed.noVideosDesc')}</p>
        <Link to="/upload" className="mt-2 rounded-full bg-white px-5 py-2 text-sm font-bold text-black">
          {t('nav.upload')}
        </Link>
      </div>
    );

  const onTabChange = (value: string) => {
    if (value === 'suggested' || value === 'following' || value === 'foryou') {
      navigate(PATH_BY_MODE[value]);
    }
  };

  return (
    <div className="relative h-[calc(100dvh-64px-env(safe-area-inset-bottom))] overflow-hidden overscroll-none bg-black lg:h-dvh">
      <div className="absolute inset-0" ref={emblaRef}>
        <div className="flex h-full touch-pan-y">
          {FEED_MODES.map((feedMode, index) => (
            <section key={feedMode} className="h-full min-w-0 flex-[0_0_100%]" aria-label={feedMode}>
              {index === activeIndex ? (
                <VideoFeed mode={feedMode} emptyState={emptyState} className="h-full" />
              ) : (
                <div className="h-full w-full bg-black" aria-hidden="true" />
              )}
            </section>
          ))}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 bg-gradient-to-b from-black/65 via-black/20 to-transparent pt-[calc(env(safe-area-inset-top)+8px)]">
        <div className="relative flex h-12 items-center justify-center px-14">
          <Link to="/search" aria-label={t('nav.search')} className="pointer-events-auto absolute left-3 top-1/2 -translate-y-1/2 rounded-full p-2 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,.9)]">
            <Search className="size-6" />
          </Link>
          <Tabs.Root value={activeMode} onValueChange={onTabChange} dir={dir} className="pointer-events-auto h-full">
            <Tabs.List aria-label="اختيار موجز الفيديو" className="flex h-full items-stretch gap-5">
              <Tabs.Trigger value="suggested" className="relative flex h-full items-center text-sm font-semibold text-white/70 outline-none data-[state=active]:font-bold data-[state=active]:text-white">
                {t('feed.community')}
                {activeMode === 'suggested' && (
                  <motion.span layoutId="nexa-feed-tab-indicator" className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-white" transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 38 }} />
                )}
              </Tabs.Trigger>
              <Tabs.Trigger value="following" className="relative flex h-full items-center text-sm font-semibold text-white/70 outline-none data-[state=active]:font-bold data-[state=active]:text-white">
                {t('feed.following')}
                {activeMode === 'following' && (
                  <motion.span layoutId="nexa-feed-tab-indicator" className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-white" transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 38 }} />
                )}
              </Tabs.Trigger>
              <Tabs.Trigger value="foryou" className="relative flex h-full items-center text-sm font-semibold text-white/70 outline-none data-[state=active]:font-bold data-[state=active]:text-white">
                {t('feed.title')}
                {activeMode === 'foryou' && (
                  <motion.span layoutId="nexa-feed-tab-indicator" className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-white" transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 38 }} />
                )}
              </Tabs.Trigger>
            </Tabs.List>
          </Tabs.Root>
          <Link to="/studio" aria-label="LIVE" className="pointer-events-auto absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded-md px-1.5 py-1 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,.9)]">
            <Radio className="size-5" />
            <span className="text-[10px] font-extrabold tracking-wide">LIVE</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
