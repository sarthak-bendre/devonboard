import api from './axios';

export const assignmentsApi = {
  mine: () => api.get('/assignments/me').then((data) => data.assignments),
};
