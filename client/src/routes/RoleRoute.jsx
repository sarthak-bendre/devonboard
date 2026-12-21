// Only users with one of the given roles get past this route; others go to their home.
// This only hides pages for a better experience: the API checks roles on every request,
// which is the real security.
import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../hooks/useAuth';

export default function RoleRoute({ roles }) {
  const { user } = useAuth();
  if (!roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}
