import api from './axios';

export const aiApi = {
  /** → { question, answer, aiUsed, fallbackReason, message, sources: [{ ref, docId, docTitle, heading, body }] } */
  ask: (projectId, question) => api.post(`/projects/${projectId}/ask`, { question }),
};
