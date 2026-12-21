import api from './axios';

export const plansApi = {
  listForProject: (projectId) => api.get(`/projects/${projectId}/plans`).then((data) => data.plans),
  get: (planId) => api.get(`/plans/${planId}`).then((data) => data.plan),
  create: (projectId, body) =>
    api.post(`/projects/${projectId}/plans`, body).then((data) => data.plan),
  update: (planId, body) => api.patch(`/plans/${planId}`, body).then((data) => data.plan),
  remove: (planId) => api.delete(`/plans/${planId}`),
  assign: (planId, developerId) =>
    api.post(`/plans/${planId}/assign`, { developerId }).then((data) => data.assignment),
  listAssignments: (planId) =>
    api.get(`/plans/${planId}/assignments`).then((data) => data.assignments),
};
