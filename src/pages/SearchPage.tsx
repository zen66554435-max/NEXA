import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Hash, Search as SearchIcon, Sparkles } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import type { CreatorSuggestion, FeedVideo, Profile } from '../lib/types';
import { formatCount } from '../lib/format';
import Avatar from '../components/Avatar';
import Spinner from '../components/Spinner';
import VideoGrid from '../components/VideoGrid';
import FollowButton from '../components/FollowButton';

type Results = {
  query: string;
  users: (Profile & { is_following: boolean; is_self: boolean })[];
  videos: FeedVideo[];
  tags: string[];
};

type Recs = {
  creators: CreatorSuggestion[];
  hashtags: { tag: string; count: number }[];
  videos: FeedVideo[];
};

export default function SearchPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const [recs, setRecs] = useState<Recs | null>(null);
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const loading = loadedQuery !== q;

  useEffect(() => {
    let active = true;
    const finish = () => { if (active) setLoadedQuery(q); };
    if (!q) {
      api<Recs>('/recommendations')
        .then((data) => { if (active) setRecs(data); })
        .catch(() => { if (active) setRecs(null); })
        .finally(finish);
    } else {
      api<Results>(`/search?q=${encodeURIComponent(q)}`)
        .then((data) => { if (active) setResults(data); })
        .catch(() => { if (active) setResults(null); })
        .finally(finish);
    }
    return () => { active = false; };
  }, [q]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const term = (inputRef.current?.value || '').trim().replace(/^#/, '');
    setParams(term ? { q: term } : {});
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-5 lg:pb-10">
      <h1 className="text-xl font-bold sm:text-2xl">{t('search.title')}</h1>

      <form onSubmit={submit} className="relative mt-4">
        <SearchIcon className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
        <input
          className="field py-3 ps-10"
          key={q}
          ref={inputRef}
          defaultValue={q}
          placeholder={t('search.placeholder')}
        />
      </form>

      {loading ? (
        <Spinner className="py-16" />
      ) : !q ? (
        <>
          {recs?.hashtags?.length ? (
            <div className="mt-6">
              <h2 className="text-sm font-bold">{t('search.trendingTags')}</h2>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {recs.hashtags.map((h) => (
                  <Link
                    key={h.tag}
                    to={`/search?q=${encodeURIComponent(h.tag)}`}
                    className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-gold-200 transition hover:border-gold-400/40"
                  >
                    <Hash className="size-3" />
                    {h.tag}
                    <span className="text-zinc-500">{formatCount(h.count)}</span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-8">
            <h2 className="text-sm font-bold">{t('search.creators')}</h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {(recs?.creators || []).map((c) => (
                <div key={c.profile.id} className="card flex items-center gap-3 p-3">
                  <Link to={`/profile/${c.profile.username}`}>
                    <Avatar src={c.profile.avatar_url} name={c.profile.display_name} size={44} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link to={`/profile/${c.profile.username}`} className="block truncate text-sm font-semibold hover:underline">
                      {c.profile.display_name}
                    </Link>
                    <p className="truncate text-xs text-zinc-500">
                      @{c.profile.username} · {formatCount(c.profile.follower_count)} {t('common.followers')}
                    </p>
                  </div>
                  <FollowButton userId={c.profile.id} size="sm" />
                </div>
              ))}
              {!recs?.creators?.length && (
                <p className="text-sm text-zinc-500">{t('common.empty')}</p>
              )}
            </div>
          </div>

          <div className="mt-8">
            <h2 className="text-sm font-bold">{t('common.trending')}</h2>
            <div className="mt-3">
              <VideoGrid videos={recs?.videos || []} onOpen={(v) => (window.location.href = `/v/${v.id}`)} columns={3} emptyTitle={t('common.empty')} />
            </div>
          </div>
        </>
      ) : (
        <>
          <h2 className="mt-6 text-sm font-bold">{t('search.results', { q })}</h2>

          {results?.users?.length ? (
            <div className="mt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{t('search.users')}</h3>
              <div className="mt-2 space-y-2">
                {results.users.map((p) => (
                  <Link key={p.id} to={`/profile/${p.username}`} className="card flex items-center gap-3 p-2.5">
                    <Avatar src={p.avatar_url} name={p.display_name} size={38} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{p.display_name}</p>
                      <p className="truncate text-xs text-zinc-500">
                        @{p.username} · {formatCount(p.follower_count)} {t('common.followers')}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {results?.tags?.length ? (
            <div className="mt-6">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{t('search.tags')}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {results.tags.map((tag) => (
                  <Link
                    key={tag}
                    to={`/search?q=${encodeURIComponent(tag)}`}
                    className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-gold-200"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-6">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{t('search.videos')}</h3>
            <div className="mt-2">
              <VideoGrid
                videos={results?.videos || []}
                onOpen={(v) => (window.location.href = `/v/${v.id}`)}
                columns={3}
                emptyTitle={t('search.noResults')}
                emptyDesc={t('search.noResultsDesc')}
              />
            </div>
          </div>
        </>
      )}

      {!user && (
        <div className="card mt-8 flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2 text-sm text-zinc-300">
            <Sparkles className="size-4 text-gold-300" />
            {t('feed.signInToInteract')}
          </div>
          <Link to="/login" className="btn btn-primary px-4 py-2 text-xs">
            {t('auth.goSignIn')}
          </Link>
        </div>
      )}
    </div>
  );
}
