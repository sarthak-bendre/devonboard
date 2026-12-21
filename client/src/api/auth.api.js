import api from './axios';

// skipAuthRedirect: a 401 here means "wrong email or password", not "session expired".
export const authApi = {
  login: (credentials) => api.post('/auth/login', credentials, { skipAuthRedirect: true }),
  register: (data) => api.post('/auth/register', data, { skipAuthRedirect: true }),
  me: () => api.get('/auth/me'),
};
