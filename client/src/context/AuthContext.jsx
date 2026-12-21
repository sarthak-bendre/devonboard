// Holds who is logged in, and exposes login / register / logout to the whole app.
//
// status:
//   'checking' → a token exists and we are asking the API who it belongs to (/auth/me)
//   'ready'    → we know: user is either an object or null
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { authApi } from '../api/auth.api';
import { setUnauthorizedHandler } from '../api/axios';
import { tokenStorage } from '../api/tokenStorage';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  // Only need to check if there is a token to check.
  const [status, setStatus] = useState(() => (tokenStorage.get() ? 'checking' : 'ready'));

  // On first load: turn a stored token back into a user (or drop it if expired).
  useEffect(() => {
    if (!tokenStorage.get()) return;
    authApi
      .me()
      .then((data) => setUser(data.user))
      .catch(() => tokenStorage.clear())
      .finally(() => setStatus('ready'));
  }, []);

  const startSession = useCallback(({ user: loggedInUser, token }) => {
    tokenStorage.set(token);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const login = useCallback(
    async (credentials) => startSession(await authApi.login(credentials)),
    [startSession]
  );

  const register = useCallback(
    async (data) => startSession(await authApi.register(data)),
    [startSession]
  );

  const logout = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  // Any API call that comes back 401 means the session is over (expired token,
  // deleted user...): log out and explain why on the login page.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      tokenStorage.clear();
      setUser(null);
      navigate('/login', {
        replace: true,
        state: { message: 'Your session has expired. Please log in again.' },
      });
    });
    return () => setUnauthorizedHandler(null);
  }, [navigate]);

  const value = useMemo(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
