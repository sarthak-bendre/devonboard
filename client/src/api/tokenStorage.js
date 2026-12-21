// Where the JWT is kept between page reloads.
// localStorage is simple and works when the API and the client are on different domains.
// Trade-off (documented in the README): any injected script could read it; an
// httpOnly cookie would be safer.
const KEY = 'devonboard_token';

export const tokenStorage = {
  get: () => localStorage.getItem(KEY),
  set: (token) => localStorage.setItem(KEY, token),
  clear: () => localStorage.removeItem(KEY),
};
