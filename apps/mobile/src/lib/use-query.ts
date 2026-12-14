// A tiny data-loading hook: runs `load` whenever `deps` change, tracks loading and errors,
// keeps showing the previous data while reloading, and lets screens reload on demand.
// (When the app grows, TanStack Query is the usual upgrade.)
import { useCallback, useEffect, useState } from 'react';

import { errorMessage } from './supabase';

type State<T> = { data: T | null; error: string | null; key: string | null };

export function useQuery<T>(load: () => Promise<T>, deps: readonly unknown[]) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<State<T>>({ data: null, error: null, key: null });
  const requestKey = `${JSON.stringify(deps)}#${version}`;

  useEffect(() => {
    let current = true;
    load().then(
      (data) => current && setState({ data, error: null, key: requestKey }),
      (e) => current && setState((s) => ({ data: s.data, error: errorMessage(e), key: requestKey })),
    );
    return () => {
      current = false;
    };
    // `load` is a new function every render; `requestKey` captures what it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return { data: state.data, error: state.error, loading: state.key !== requestKey, reload };
}

/** Unwraps a Supabase result, throwing its error so useQuery can show it. */
export function unwrap<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw result.error;
  return result.data as T;
}
