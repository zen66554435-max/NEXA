import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import supabase from '../lib/supabase';
import { signInWithGoogle } from '../lib/googleAuth';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import Logo from '../components/Logo';
import LanguageSwitch from '../components/LanguageSwitch';

export default function Login() {
  const { t } = useI18n();
  const { user, loading, needsProfile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const from = (location.state as { from?: string } | null)?.from || '/foryou';
  const isArabic = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';

  if (!loading && user) {
    return <Navigate to={needsProfile ? '/welcome' : from} replace />;
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizedEmail)) return setError(t('auth.errEmail'));
    if (password.length < 8) return setError(t('auth.errPassword'));
    if (mode === 'signup' && password !== confirm) return setError(t('auth.errMismatch'));

    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
        if (error) throw error;
        const result = await api<{ profile: { username?: string | null } | null }>('/auth');
        navigate(result.profile?.username ? from : '/welcome', { replace: true });
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: { display_name: displayName.trim() || normalizedEmail.split('@')[0] },
            // Always return email confirmations to this deployed web app,
            // instead of relying on a possibly incorrect Supabase Site URL.
            emailRedirectTo: new URL('/login', window.location.origin).toString(),
          },
        });
        if (error) throw error;

        if (!data.session) {
          setNotice(
            isArabic
              ? 'تم إنشاء طلب الحساب. افتح رسالة التأكيد التي أرسلناها إلى بريدك الإلكتروني، ثم ارجع وسجّل الدخول.'
              : 'Your account request was created. Check your email for the confirmation link, then return here to sign in.',
          );
          setMode('signin');
          setPassword('');
          setConfirm('');
          return;
        }

        const result = await api<{ profile: { username?: string | null } | null }>('/auth');
        navigate(result.profile?.username ? from : '/welcome', { replace: true });
      }
    } catch (err: unknown) {
      const message = String(err instanceof Error ? err.message : '');
      if (/invalid login credentials/i.test(message)) {
        setError(isArabic ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' : 'Email or password is incorrect.');
      } else if (/email not confirmed/i.test(message)) {
        setError(isArabic ? 'أكد بريدك الإلكتروني أولاً من الرسالة المرسلة إليك.' : 'Please confirm your email before signing in.');
      } else {
        setError(message || t('auth.errGeneric'));
      }
    } finally {
      setBusy(false);
    }
  };

  const googleLogin = async () => {
    setError(null);
    setNotice(null);
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const message = String(err instanceof Error ? err.message : '');
      if (/provider.*(not enabled|disabled)|unsupported provider/i.test(message)) {
        setError(
          isArabic
            ? 'تسجيل Google لم يُفعّل بعد في إعدادات Supabase Auth. يلزم ربط Google OAuth من لوحة Supabase.'
            : 'Google sign-in is not enabled in Supabase Auth yet. Configure the Google OAuth provider in the Supabase dashboard.',
        );
      } else {
        setError(message || t('auth.errGeneric'));
      }
      setGoogleBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh bg-ink-950 lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <img src="/logo.jpg" alt="NEXA" className="absolute inset-0 size-full object-cover opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/40 to-ink-950/30" />
        <div className="absolute inset-x-0 bottom-0 p-10">
          <p className="max-w-sm text-sm leading-relaxed text-zinc-300">{t('landing.subtitle')}</p>
          <div className="mt-6 flex items-center gap-2 text-xs text-zinc-400">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
            {t('landing.live')}
          </div>
        </div>
      </div>

      <div className="flex min-h-dvh flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between">
            <Link to="/"><Logo compact /></Link>
            <LanguageSwitch compact />
          </div>

          <h1 className="text-2xl font-bold sm:text-3xl">
            {mode === 'signin' ? t('auth.signInTitle') : t('auth.signUpTitle')}
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            {mode === 'signin' ? t('auth.signInSubtitle') : t('auth.signUpSubtitle')}
          </p>

          <div className="mt-6 grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.03] p-1">
            <button type="button" onClick={() => { setMode('signin'); setError(null); setNotice(null); }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${mode === 'signin' ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'}`}>
              {t('auth.signIn')}
            </button>
            <button type="button" onClick={() => { setMode('signup'); setError(null); setNotice(null); }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${mode === 'signup' ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'}`}>
              {t('auth.signUp')}
            </button>
          </div>

          <form onSubmit={submit} className="mt-5 space-y-3">
            {mode === 'signup' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">{t('auth.displayName')}</label>
                <input className="field" value={displayName} onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={t('auth.displayNamePlaceholder')} maxLength={40} autoComplete="name" />
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">{t('auth.email')}</label>
              <input className="field" type="email" autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">{t('auth.password')}</label>
              <input className="field" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
            </div>
            {mode === 'signup' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">{t('auth.confirmPassword')}</label>
                <input className="field" type="password" autoComplete="new-password" value={confirm}
                  onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" required />
              </div>
            )}

            {error && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">{error}</p>}
            {notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200">{notice}</p>}

            <button type="submit" className="btn btn-primary w-full py-3" disabled={busy || googleBusy}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {mode === 'signin' ? t('auth.submitSignIn') : t('auth.submitSignUp')}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-zinc-600">
            <span className="h-px flex-1 bg-white/10" />{t('auth.or')}<span className="h-px flex-1 bg-white/10" />
          </div>

          <button type="button" className="btn btn-ghost w-full py-3" onClick={googleLogin} disabled={googleBusy || busy}>
            {googleBusy ? <Loader2 className="size-4 animate-spin" /> : (
              <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.77.43 3.45 1.18 4.93l3.66-2.84z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            {t('auth.google')}
          </button>
        </div>
      </div>
      <div className="mt-5 flex justify-center gap-5 text-[11px] text-zinc-500">
        <Link to="/terms" className="hover:text-white">{t('legal.terms')}</Link>
        <Link to="/privacy" className="hover:text-white">{t('legal.privacy')}</Link>
      </div>
    </div>
  );
}
