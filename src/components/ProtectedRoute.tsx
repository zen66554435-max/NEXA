import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Spinner from './Spinner';

type Props = {
  children: React.ReactNode;
  allowUnprofiled?: boolean;
};

export default function ProtectedRoute({ children, allowUnprofiled = false }: Props) {
  const { user, profile, loading, needsProfile } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size={28} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (needsProfile && !allowUnprofiled) {
    return <Navigate to="/welcome" replace />;
  }

  if (profile && !profile.age_verified_at && location.pathname !== '/age-check') {
    return <Navigate to="/age-check" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
