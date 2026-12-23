import { useState } from 'react';
import { useI18n } from '../lib/i18n';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from './Toast';

type Props = {
  userId: string;
  initialFollowing?: boolean;
  onChange?: (following: boolean) => void;
  size?: 'sm' | 'md';
  className?: string;
};

export default function FollowButton({ userId, initialFollowing = false, onChange, size = 'md', className = '' }: Props) {
  const { t } = useI18n();
  const { user } = useAuth();
  const { push } = useToast();
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);

  if (user?.id === userId) return null;

  const toggle = async () => {
    setBusy(true);
    try {
      const next = await api<{ following: boolean; followerCount: number }>('/follow', {
        method: 'POST',
        body: { userId },
      });
      setFollowing(next.following);
      onChange?.(next.following);
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      className={`${following ? 'btn-ghost' : 'btn-primary'} btn ${size === 'sm' ? 'px-3 py-1.5 text-xs' : ''} ${className}`}
    >
      {following ? t('common.following') : t('common.follow')}
    </button>
  );
}
