// One configured Axios instance used by every *.api.js file.
//  - adds "Authorization: Bearer <token>" to every request
//  - returns response.data.data, so callers get the payload directly
//  - turns every failure into an ApiError with a readable message
//  - on 401 (expired/invalid session) calls the handler AuthContext registered → logout
import axios from 'axios';
import { tokenStorage } from './tokenStorage';

export class ApiError extends Error {
  /**
   * @param {string} message      readable message to show the user
   * @param {number} status       HTTP status (0 = no response: network/timeout)
   * @param {Array<{field: string, message: string}>} fieldErrors validation errors from the API
   */
  constructor(message, status, fieldErrors = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 30000, // "Ask the docs" can take a while; the server gives up on the AI at 15s
});

let onUnauthorized = null;
/** AuthContext registers what to do when the session is no longer valid. */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

api.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response.data.data,
  (error) => {
    if (!error.response) {
      const message =
        error.code === 'ECONNABORTED'
          ? 'The server took too long to respond. Please try again.'
          : 'Cannot reach the server. Check that the API is running and try again.';
      return Promise.reject(new ApiError(message, 0));
    }

    const { status, data } = error.response;
    // A 401 on login/register means wrong credentials, not an expired session.
    if (status === 401 && !error.config.skipAuthRedirect && onUnauthorized) {
      onUnauthorized();
    }

    const message = data?.message || `Request failed (${status})`;
    return Promise.reject(new ApiError(message, status, data?.errors || []));
  }
);

export default api;
