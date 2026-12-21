import api from './axios';

export const docsApi = {
  listForProject: (projectId) => api.get(`/projects/${projectId}/docs`).then((data) => data.docs),
  /** → { doc, sections } */
  get: (docId) => api.get(`/docs/${docId}`),
  /** → { doc, sectionCount } */
  create: (projectId, body) => api.post(`/projects/${projectId}/docs`, body),
  update: (docId, body) => api.patch(`/docs/${docId}`, body),
  remove: (docId) => api.delete(`/docs/${docId}`),
  search: (projectId, q) =>
    api.get(`/projects/${projectId}/docs/search`, { params: { q } }).then((data) => data.results),
};
