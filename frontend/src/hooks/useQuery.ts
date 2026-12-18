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
    data: T | null;
    loading: boolean;
    error: string | null;
  }>({ data: null, loading: enabled, error: null });
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    if (!enabled) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    let controller: AbortController | undefined;
    let cancelled = false;
    const load = async (initial: boolean) => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      if (initial) setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const data = await loaderRef.current(current.signal);
        if (!cancelled && !current.signal.aborted)
          setState({ data, loading: false, error: null });
      } catch (e) {
        if (!cancelled && !current.signal.aborted)
          setState((s) => ({ ...s, loading: false, error: errorMessage(e) }));
      }
    };
    setState({ data: null, loading: true, error: null });
    void load(true);
    const timer = pollMs
      ? window.setInterval(() => void load(false), pollMs)
      : undefined;
    return () => {
      cancelled = true;
      controller?.abort();
      if (timer) window.clearInterval(timer);
    };
  }, [key, revision, enabled, pollMs]);
  return { ...state, refresh };
}
