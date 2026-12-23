import { startTransition, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, LogOut, ShieldBan, Camera } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import type { Lang, Profile } from '../lib/types';
import { MAX_IMAGE_BYTES } from '../lib/videoMeta';
import { signUpload, uploadSigned } from '../lib/uploader';
import { useToast } from '../components/Toast';
import Avatar from '../components/Avatar';
import Spinner from '../components/Spinner';

type Form = {
  display_name: string;
  username: string;
  bio: string;
  website: string;
  preferred_lang: Lang;
};

export default function SettingsPage() {
  const { t, lang } = useI18n();
  const { profile, signOut, refresh } = useAuth();
  const { push } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState<Form>({
    display_name: '',
    username: '',
    bio: '',
    website: '',
    preferred_lang: 'ar',
  });
  const [blocked, setBlocked] = useState<Profile[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loadingBlocked, setLoadingBlocked] = useState(true);

  useEffect(() => {
    if (profile) {
      startTransition(() => setForm({
        display_name: profile.display_name || '',
        username: profile.username || '',
        bio: profile.bio || '',
        website: profile.website || '',
        preferred_lang: (profile.preferred_lang as Lang) || 'ar',
      }));
    }
  }, [profile]);

  useEffect(() => {
    api<{ items: Profile[] }>('/profiles?blocked=1')
      .then((d) => setBlocked(d.items || []))
      .catch(() => undefined)
      .finally(() => setLoadingBlocked(false));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/profiles', { method: 'PATCH', body: form });
      await refresh();
      push(t('settings.saved'), 'success');
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const changeAvatar = async (file: File) => {
    if (file.size > MAX_IMAGE_BYTES) {
      push(t('upload.fileTooLarge'), 'error');
      return;
    }
    setUploading(true);
    try {
      const sign = await signUpload('image', file);
      await uploadSigned(sign, file, file.type);
      const url = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/media/${sign.path}`;
      await api('/profiles', { method: 'PATCH', body: { avatar_url: url } });
      await refresh();
      push(t('settings.saved'), 'success');
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    } finally {
      setUploading(false);
    }
  };

  const unblock = async (id: string) => {
    try {
      await api('/blocks', { method: 'POST', body: { userId: id } });
      setBlocked((prev) => prev.filter((p) => p.id !== id));
      push(t('feed.unblocked'), 'success');
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-5 lg:pb-10">
      <h1 className="text-xl font-bold sm:text-2xl">{t('settings.title')}</h1>
      <p className="mt-1.5 text-sm text-zinc-400">{t('settings.subtitle')}</p>

      <div className="mt-6 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="card h-fit p-5 text-center">
          <Avatar src={profile?.avatar_url} name={profile?.display_name} size={104} className="mx-auto" />
          <h3 className="mt-3 text-sm font-semibold">{profile?.display_name}</h3>
          <p className="text-xs text-zinc-500">@{profile?.username}</p>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn btn-gold mt-4 w-full"
            disabled={uploading}
          >
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
            {uploading ? t('settings.uploading') : t('settings.changeAvatar')}
          </button>
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-600">{t('settings.avatarHint')}</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) changeAvatar(f);
              e.target.value = '';
            }}
          />

          <div className="mt-6 border-t border-white/5 pt-4">
            <button
              type="button"
              onClick={async () => {
                await signOut();
                window.location.href = '/';
              }}
              className="btn btn-danger w-full"
            >
              <LogOut className="size-4" />
              {t('nav.signOut')}
            </button>
          </div>
        </div>

        <div className="space-y-5">
          <form onSubmit={save} className="card space-y-4 p-5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t('settings.displayName')}
              </label>
              <input
                className="field"
                value={form.display_name}
                onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                maxLength={40}
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t('settings.username')}
              </label>
              <input
                className="field"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                maxLength={24}
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t('settings.bio')}
              </label>
              <textarea
                className="field min-h-[88px] resize-none"
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                maxLength={200}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t('settings.website')}
              </label>
              <input
                className="field"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t('settings.preferredLang')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['ar', 'en'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setForm({ ...form, preferred_lang: l })}
                    className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                      form.preferred_lang === l
                        ? 'border-brand-pink/60 bg-brand-pink/10 text-white'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400'
                    }`}
                  >
                    {l === 'ar' ? t('common.arabic') : t('common.english')}
                  </button>
                ))}
              </div>
            </div>
            <button type="submit" className="btn btn-primary w-full py-3" disabled={saving}>
              {saving && <Loader2 className="size-4 animate-spin" />}
              {saving ? t('settings.saving') : t('settings.saveChanges')}
            </button>
          </form>

          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <ShieldBan className="size-4 text-gold-300" />
              <h2 className="text-sm font-bold">{t('settings.blockedAccounts')}</h2>
            </div>
            {loadingBlocked ? (
              <Spinner className="py-4" />
            ) : blocked.length === 0 ? (
              <p className="py-3 text-sm text-zinc-500">{t('settings.noBlocked')}</p>
            ) : (
              <div className="space-y-2">
                {blocked.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] p-2.5">
                    <Avatar src={p.avatar_url} name={p.display_name} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.display_name}</p>
                      <p className="truncate text-xs text-zinc-500">@{p.username}</p>
                    </div>
                    <button type="button" onClick={() => unblock(p.id)} className="btn btn-ghost px-3 py-1.5 text-xs">
                      {t('common.unblock')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="mt-6 flex justify-center gap-5 text-xs text-zinc-500">
        <Link to="/terms" className="hover:text-white">{lang === 'ar' ? 'شروط الاستخدام' : 'Terms of Service'}</Link>
        <Link to="/privacy" className="hover:text-white">{lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}</Link>
      </div>
    </div>
  );
}
