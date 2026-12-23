import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import AppShell from './components/AppShell';
import ProtectedRoute from './components/ProtectedRoute';

const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Welcome = lazy(() => import('./pages/Welcome'));
const FeedPage = lazy(() => import('./pages/FeedPage'));
const UploadPage = lazy(() => import('./pages/UploadPage'));
const StudioPage = lazy(() => import('./pages/StudioPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const MessagesPage = lazy(() => import('./pages/MessagesPage'));
const LivePage = lazy(() => import('./pages/LivePage'));
const AgeCheckPage = lazy(() => import('./pages/AgeCheckPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const ModerationPage = lazy(() => import('./pages/ModerationPage'));
const VideoDetailPage = lazy(() => import('./pages/VideoDetailPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center bg-[#07060a] text-sm text-zinc-400" role="status">Loading NEXA…</div>}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route
          path="/welcome"
          element={
            <ProtectedRoute allowUnprofiled>
              <Welcome />
            </ProtectedRoute>
          }
        />
        <Route element={<AppShell />}>
          <Route path="/foryou" element={<FeedPage mode="foryou" />} />
          <Route path="/following" element={<FeedPage mode="following" />} />
          <Route path="/suggested" element={<FeedPage mode="suggested" />} />
          <Route path="/new" element={<FeedPage mode="new" />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/v/:id" element={<VideoDetailPage />} />
          <Route path="/profile/:username" element={<ProfilePage />} />
          <Route
            path="/upload"
            element={
              <ProtectedRoute>
                <UploadPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/studio"
            element={
              <ProtectedRoute>
                <StudioPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/messages"
            element={
              <ProtectedRoute>
                <MessagesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/age-check"
            element={
              <ProtectedRoute>
                <AgeCheckPage />
              </ProtectedRoute>
            }
          />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route
            path="/live"
            element={
              <ProtectedRoute>
                <LivePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/live/:id"
            element={
              <ProtectedRoute>
                <LivePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/moderation"
            element={
              <ProtectedRoute>
                <ModerationPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
