import api from './axios';

const stepUrl = (assignmentId, stepId, action) =>
  `/assignments/${assignmentId}/steps/${stepId}/${action}`;

export const assignmentsApi = {
  mine: () => api.get('/assignments/me').then((data) => data.assignments),
  get: (id) => api.get(`/assignments/${id}`).then((data) => data.assignment),
  complete: (id, stepId) =>
    api.patch(stepUrl(id, stepId, 'complete')).then((data) => data.assignment),
  block: (id, stepId, note) =>
    api.patch(stepUrl(id, stepId, 'block'), { note }).then((data) => data.assignment),
  /** Lead only. */
  unblock: (id, stepId) =>
    api.patch(stepUrl(id, stepId, 'unblock')).then((data) => data.assignment),
};
