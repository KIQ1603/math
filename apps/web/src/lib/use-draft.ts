'use client';

import { useEffect, useRef, useState } from 'react';

/** State mirrored to localStorage so an unfinished attempt survives a reload or
 * a closed tab. Only for components mounted after user interaction (it reads
 * storage during the first render). */
export function useDraft<T>(key: string, initial: () => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) return JSON.parse(raw) as T;
    } catch {
      // storage unavailable or corrupt — start fresh
    }
    return initial();
  });

  const [savedAt, setSavedAt] = useState<number | null>(null);
  const first = useRef(true);

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      // Skip the mount write so "saved" only appears after a real change.
      if (first.current) first.current = false;
      else setSavedAt(Date.now());
    } catch {
      // persistence is best-effort
    }
  }, [key, value]);

  return [value, setValue, savedAt] as const;
}

export function clearDraft(...keys: string[]) {
  keys.forEach((key) => localStorage.removeItem(key));
}

/** Seconds left until `deadline`; calls `onExpire` once when it reaches zero. */
export function useDeadline(deadline: number | string | null, onExpire: () => void) {
  const [seconds, setSeconds] = useState<number | null>(null);
  const expired = useRef(false);
  const callback = useRef(onExpire);
  callback.current = onExpire;

  useEffect(() => {
    if (deadline === null) return;
    const end = new Date(deadline).getTime();
    const tick = () => {
      const left = Math.max(0, Math.floor((end - Date.now()) / 1000));
      setSeconds(left);
      if (left === 0 && !expired.current) {
        expired.current = true;
        callback.current();
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [deadline]);

  const label = seconds === null ? null : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return { seconds, label };
}
