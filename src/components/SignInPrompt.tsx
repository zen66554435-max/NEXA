import { X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../lib/i18n';

type Props = { onClose: () => void };

export default function SignInPrompt({ onClose }: Props) {
  const { t } = useI18n();
  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-sm p-6 text-center animate-pop">
        <button type="button" onClick={onClose} className="float-end text-zinc-400 hover:text-white">
          <X className="size-5" />
        </button>
        <h3 className="text-lg font-bold">{t('auth.requiredTitle')}</h3>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">{t('auth.requiredDesc')}</p>
        <div className="mt-5 flex flex-col gap-2">
          <Link to="/login" className="btn btn-primary w-full">
            {t('auth.goSignIn')}
          </Link>
          <button type="button" className="btn btn-ghost w-full" onClick={onClose}>
            {t('auth.continueWatching')}
          </button>
        </div>
      </div>
    </div>
  );
}
