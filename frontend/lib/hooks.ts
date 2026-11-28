"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Loaded<T> = { data: T | undefined; error: string | undefined; loading: boolean; reload: () => void };

/** Load something, and keep it fresh while the tab is visible. The first load
 *  always happens, even in a background tab. */
export function useAsync<T>(load: () => Promise<T>, key: string, pollMs = 0, enabled = true): Loaded<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(enabled);
  const [nonce, setNonce] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const first = useRef(true);

  useEffect(() => {
    if (!enabled) return;
    let dead = false;
    first.current = true;
    const run = async () => {
      if (!first.current && typeof document !== "undefined" && document.hidden) return;
      try {
        const value = await loadRef.current();
        if (!dead) { setData(value); setError(undefined); }
      } catch (err) {
        if (!dead) setError(String((err as Error)?.message ?? err).slice(0, 300));
      } finally {
        first.current = false;
        if (!dead) setLoading(false);
      }
    };
    void run();
    const timer = pollMs > 0 ? setInterval(run, pollMs) : undefined;
    return () => { dead = true; if (timer) clearInterval(timer); };
  }, [key, pollMs, nonce, enabled]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, loading, reload };
}

/** A clock for countdowns. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
