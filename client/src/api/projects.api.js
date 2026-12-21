import api from './axios';

export const projectsApi = {
  list: () => api.get('/projects').then((data) => data.projects),
  get: (id) => api.get(`/projects/${id}`).then((data) => data.project),
  create: (body) => api.post('/projects', body).then((data) => data.project),
  update: (id, body) => api.patch(`/projects/${id}`, body).then((data) => data.project),
  remove: (id) => api.delete(`/projects/${id}`),
  regenerateInvite: (id) =>
    api.post(`/projects/${id}/invite/regenerate`).then((data) => data.project),
};
