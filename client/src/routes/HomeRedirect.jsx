// "/" sends each role to its own start page.
import { Navigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { HOME_BY_ROLE } from '../utils/roles';

export default function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={HOME_BY_ROLE[user.role]} replace />;
}
