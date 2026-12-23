import { useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { api } from '../lib/api';
import { useToast } from './Toast';

type Props = {
  targetType: 'video' | 'comment' | 'user';
  targetId: string;
  onClose: () => void;
};

const REASONS = ['spam', 'harassment', 'hate', 'nudity', 'violence', 'misinfo', 'other'];

export default function ReportModal({ targetType, targetId, onClose }: Props) {
  const { t } = useI18n();
  const { push } = useToast();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) return;
    setBusy(true);
    try {
      await api('/reports', { method: 'POST', body: { targetType, targetId, reason, details } });
      push(t('report.sent'), 'success');
      onClose();
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <form
        onSubmit={submit}
        className="card w-full max-w-md rounded-b-none p-5 animate-pop sm:rounded-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold">
            {targetType === 'video' ? t('report.video') : targetType === 'comment' ? t('report.comment') : t('report.user')}
          </h3>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white">
            <X className="size-5" />
          </button>
        </div>

        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
          {t('report.reason')}
        </label>
        <select className="field mb-3" value={reason} onChange={(e) => setReason(e.target.value)} required>
          <option value="">{t('report.reasonPlaceholder')}</option>
          {REASONS.map((r) => (
            <option key={r} value={r}>
              {t(`report.reason${r.charAt(0).toUpperCase()}${r.slice(1)}` as Parameters<typeof t>[0])}
            </option>
          ))}
        </select>

        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
          {t('report.details')} <span className="text-zinc-600">({t('common.optional')})</span>
        </label>
        <textarea
          className="field mb-4 min-h-[88px] resize-none"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder={t('report.detailsHint')}
          maxLength={500}
        />

        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost flex-1" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn btn-primary flex-1" disabled={busy || !reason}>
            {busy ? t('report.submitting') : t('report.submit')}
          </button>
        </div>
      </form>
    </div>
  );
}
