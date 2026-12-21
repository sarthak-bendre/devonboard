import api from './axios';

export const analyticsApi = {
  /** → { summary, developers, bottlenecks, recentQuestions } */
  project: (projectId) => api.get(`/analytics/projects/${projectId}`),
};
