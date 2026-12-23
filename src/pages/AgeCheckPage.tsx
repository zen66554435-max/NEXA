import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, Loader2, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../lib/i18n';

export default function AgeCheckPage() {
  const { refresh, signOut } = useAuth();
  const { lang, dir } = useI18n();
  const navigate = useNavigate();
  const ar = lang === 'ar';
  const [minimumAge, setMinimumAge] = useState(13);
  const [birthDate, setBirthDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api<{ minimumAge: number; verified: boolean }>('/age-check')
      .then((result) => {
        if (active) {
          setMinimumAge(result.minimumAge);
          if (result.verified) navigate('/foryou', { replace: true });
        }
      })
      .catch(() => { if (active) setError(ar ? 'تعذر تحميل متطلبات العمر.' : 'Could not load age requirements.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [ar, navigate]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!birthDate || saving) return;
    setSaving(true);
    setError('');
    try {
      await api('/age-check', { method: 'POST', body: { birthDate } });
      await refresh();
      navigate('/foryou', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : (ar ? 'تعذر التحقق من العمر.' : 'Could not verify age.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex min-h-[65vh] items-center justify-center"><Loader2 className="size-7 animate-spin text-brand-pink" /></div>;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-lg items-center px-4 pb-24 pt-6">
      <div className="card gold-hairline w-full space-y-5 p-6" dir={dir}>
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand-pink/10 text-brand-pink">
          <ShieldCheck className="size-7" />
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-bold">{ar ? 'تأكيد الأهلية العمرية' : 'Age eligibility check'}</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            {ar ? `يجب أن يكون عمرك ${minimumAge} عاماً على الأقل لاستخدام NEXA.` : `You must be at least ${minimumAge} years old to use NEXA.`}
          </p>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-xs font-semibold text-zinc-300">{ar ? 'تاريخ الميلاد' : 'Date of birth'}</label>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="date"
              required
              max={new Date().toISOString().slice(0, 10)}
              value={birthDate}
              onChange={(event) => setBirthDate(event.target.value)}
              className="field ps-10"
            />
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-500">
            {ar ? 'نستخدم التاريخ للتحقق من الحد الأدنى للعمر فقط، ولا نحفظ تاريخ ميلادك. نحفظ وقت إتمام التحقق.' : 'We use this date only to check the minimum age and do not store your date of birth. We store only the verification timestamp.'}
          </p>
          {error && <p role="alert" className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>}
          <button type="submit" disabled={!birthDate || saving} className="btn btn-primary w-full py-3">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            {ar ? 'تأكيد العمر والمتابعة' : 'Confirm age and continue'}
          </button>
        </form>
        <button type="button" onClick={() => void signOut()} className="w-full text-xs text-zinc-500 hover:text-white">
          {ar ? 'تسجيل الخروج' : 'Sign out'}
        </button>
      </div>
    </div>
  );
}
