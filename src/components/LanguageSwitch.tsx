import { Languages } from 'lucide-react';
import { useI18n } from '../lib/i18n';

type Props = { compact?: boolean; className?: string };

export default function LanguageSwitch({ compact = false, className = '' }: Props) {
  const { lang, toggle } = useI18n();
  return (
    <button
      type="button"
      onClick={toggle}
      className={`btn-ghost btn ${compact ? 'gap-1.5 px-2.5 py-1.5 text-xs' : ''} ${className}`}
      title={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
    >
      <Languages className={compact ? 'size-3.5' : 'size-4'} />
      <span className="font-semibold">{lang === 'ar' ? 'EN' : 'ع'}</span>
    </button>
  );
}
