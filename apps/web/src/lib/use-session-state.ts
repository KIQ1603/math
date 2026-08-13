'use client';

import { useEffect, useState } from 'react';

/**
 * Like useState, but the value survives a full unmount/remount — e.g. navigating
 * to a lesson-part detail page and hitting back. Persisted to sessionStorage
 * (cleared when the tab closes) rather than localStorage, since this is meant
 * to smooth navigation within one browsing session, not remember forever.
 *
 * Starts at `initial` on every render (including the client's first paint) to
 * avoid a hydration mismatch, then syncs from sessionStorage in an effect —
 * so restored state applies one tick after mount rather than in the initial HTML.
 */
export function useSessionState<T>(
  key: string,
  initial: T,
): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = useState<T>(initial);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw !== null) setState(JSON.parse(raw) as T);
    } catch {
      // sessionStorage unavailable (e.g. private mode) — just keep `initial`.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function setAndPersist(value: T | ((prev: T) => T)) {
    setState((prev) => {
      const next = value instanceof Function ? value(prev) : value;
      try {
        sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        // ignore — persistence is a nice-to-have, not required for correctness.
      }
      return next;
    });
  }

  return [state, setAndPersist];
}
