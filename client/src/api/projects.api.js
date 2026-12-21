import api from './axios';

export const projectsApi = {
  list: () => api.get('/projects').then((data) => data.projects),
  get: (id) => api.get(`/projects/${id}`).then((data) => data.project),
};
