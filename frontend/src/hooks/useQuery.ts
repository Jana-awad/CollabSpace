import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "../api/http";
/** A small cancellable GET hook; key changes or refresh invalidate the current request. */
export function useQuery<T>(
  key: string,
  loader: (signal: AbortSignal) => Promise<T>,
  enabled = true,
  pollMs = 0,
) {
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const [state, setState] = useState<{
    key: string;
    data: T | null;
    loading: boolean;
    error: string | null;
  }>({ key, data: null, loading: enabled, error: null });
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    if (!enabled) {
      setState({ key, data: null, loading: false, error: null });
      return;
    }
    let controller: AbortController | undefined;
    let cancelled = false;
    const load = async () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;

      try {
        const data = await loaderRef.current(current.signal);
        if (!cancelled && !current.signal.aborted)
          setState({ key, data, loading: false, error: null });
      } catch (e) {
        if (!cancelled && !current.signal.aborted)
          setState((s) => ({ ...s, loading: false, error: errorMessage(e) }));
      }
    };
    // Preserve the active conversation and unsent draft during a same-key refresh.
    setState((s) =>
      pollMs && s.key === key && s.data !== null
        ? { ...s, error: null }
        : { key, data: null, loading: true, error: null },
    );
    void load();
    const timer = pollMs
      ? window.setInterval(() => void load(), pollMs)
      : undefined;
    return () => {
      cancelled = true;
      controller?.abort();
      if (timer) window.clearInterval(timer);
    };
  }, [key, revision, enabled, pollMs]);
  // Never render data for a previous role, record or search during a key change.
  if (!enabled || state.key !== key)
    return { data: null, loading: enabled, error: null, refresh };
  return { ...state, refresh };
}
