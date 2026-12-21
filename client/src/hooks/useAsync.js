// Runs an async function (usually an API call) and tracks loading / data / error,
// so every page handles these three states the same way.
//
// Usage:
//   const loadProjects = useCallback(() => projectsApi.list(), []);
//   const { data, loading, error, reload } = useAsync(loadProjects);
//
// The function must be stable (wrap it in useCallback); when it changes (e.g. a
// different id in the URL) the data is loaded again.
import { useCallback, useEffect, useState } from 'react';

export function useAsync(asyncFn) {
  const [version, setVersion] = useState(0);
  // Remember WHICH call (function + version) the stored result belongs to.
  const [result, setResult] = useState({ fn: null, version: -1, data: null, error: null });

  useEffect(() => {
    let active = true; // ignore results that arrive after the page moved on
    asyncFn().then(
      (data) => active && setResult({ fn: asyncFn, version, data, error: null }),
      (error) => active && setResult({ fn: asyncFn, version, data: null, error })
    );
    return () => {
      active = false;
    };
  }, [asyncFn, version]);

  // Loading = the stored result is not for the current call yet. Derived, not stored,
  // so there is never a render where loading and data disagree.
  const loading = result.fn !== asyncFn || result.version !== version;

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  // Replace the data locally after a successful change, without refetching.
  const setData = useCallback(
    (updater) =>
      setResult((current) => ({
        ...current,
        data: typeof updater === 'function' ? updater(current.data) : updater,
      })),
    []
  );

  return { data: result.data, error: loading ? null : result.error, loading, reload, setData };
}
