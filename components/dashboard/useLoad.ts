"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAlerts } from "@/lib/AlertsProvider";

export interface LoadState<T> {
  data: T | null;
  loading: boolean;
  /** HTTP status of the last failure (0 = network), null when fine. */
  errorStatus: number | null;
  reload: () => void;
}

/**
 * Loads `fetcher` whenever `key` changes, and again when the live alert feed changes
 * (a new alert, or one reviewed anywhere), so dashboard numbers stay current.
 */
export function useLoad<T>(key: string | null, fetcher: () => Promise<T>): LoadState<T> {
  const { alerts } = useAlerts();
  const feed = useMemo(() => alerts.slice(0, 50).map((a) => `${a.id}:${a.status}`).join(","), [alerts]);
  const [state, setState] = useState<{ key: string | null; data: T | null; errorStatus: number | null; loading: boolean }>({
    key: null,
    data: null,
    errorStatus: null,
    loading: true,
  });
  const [tick, setTick] = useState(0);
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    fetcherRef.current().then(
      (data) => {
        if (!cancelled) setState({ key, data, errorStatus: null, loading: false });
      },
      (error: unknown) => {
        if (cancelled) return;
        const status = error instanceof ApiError ? error.status : 0;
        // Keep showing the last good data on a refresh failure for the same view.
        setState((current) =>
          current.key === key && current.data !== null
            ? current
            : { key, data: null, errorStatus: status, loading: false }
        );
      }
    );
    return () => {
      cancelled = true;
    };
  }, [key, feed, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const fresh = state.key === key;
  return {
    data: fresh ? state.data : null,
    loading: key !== null && (!fresh || state.loading),
    errorStatus: fresh ? state.errorStatus : null,
    reload,
  };
}
