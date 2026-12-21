import { useContext } from 'react';
import { AuthContext } from '../context/auth-context';

/** { user, status, login, register, logout } from AuthProvider. */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
