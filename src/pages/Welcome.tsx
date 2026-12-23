import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import Logo from '../components/Logo';

export default function Welcome() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { user, refresh } = useAuth();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api('/auth', {
        method: 'POST',
        body: { username, display_name: displayName, preferred_lang: lang },
      });
      await refresh();
      navigate('/foryou', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('errors.generic'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="card gold-hairline p-6 sm:p-8">
          <h1 className="text-xl font-bold">{t('auth.welcomeTitle')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">{t('auth.welcomeSubtitle')}</p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t('auth.username')} <span className="text-rose-400">*</span>
              </label>
              <input
                className="field"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                placeholder="nexa_creator"
                maxLength={24}
                required
              />
              <p className="mt-1 text-[11px] text-zinc-600">{t('auth.usernameHint')}</p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t('auth.displayName')} <span className="text-rose-400">*</span>
              </label>
              <input
                className="field"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={user?.email?.split('@')[0]}
                maxLength={40}
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t('auth.preferredLang')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['ar', 'en'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                      lang === l
                        ? 'border-brand-pink/60 bg-brand-pink/10 text-white'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {l === 'ar' ? t('common.arabic') : t('common.english')}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
                {error}
              </p>
            )}

            <button type="submit" className="btn btn-primary w-full py-3" disabled={busy}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {busy ? t('auth.creating') : t('auth.letsGo')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
