import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import EmptyState from '../components/EmptyState';

export default function NotFoundPage() {
  const { t } = useI18n();
  return (
    <EmptyState
      icon={Compass}
      title="404"
      desc={t('errors.notFound')}
      action={
        <Link to="/foryou" className="btn btn-primary">
          {t('nav.forYou')}
        </Link>
      }
      className="min-h-[60vh]"
    />
  );
}
