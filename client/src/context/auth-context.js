// The context object on its own, so components (AuthProvider) and hooks (useAuth) can
// live in separate files (keeps React Fast Refresh working).
import { createContext } from 'react';

export const AuthContext = createContext(null);
