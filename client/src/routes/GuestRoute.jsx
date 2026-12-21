// Login and register pages: a user who is already logged in goes straight to the app.
import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { FullPageSpinner } from '../components/Spinner';

export default function GuestRoute() {
  const { user, status } = useAuth();

  if (status === 'checking') return <FullPageSpinner label="Restoring your session…" />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}
