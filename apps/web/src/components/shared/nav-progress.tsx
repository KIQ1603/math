'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useIsFetching } from '@tanstack/react-query';

/** Thin top bar that runs while the user navigates to another page (a click on
 * an internal link) or while any React Query request is in flight, so every
 * tab switch / data load gives visible feedback. */
function Bar() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const fetching = useIsFetching();
  const [navigating, setNavigating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const busy = navigating || fetching > 0;

  // Start on internal link clicks; the route change below ends it.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      setNavigating(true);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  useEffect(() => {
    setNavigating(false);
  }, [pathname, search]);

  // Safety net: never leave the bar stuck if navigation is cancelled.
  useEffect(() => {
    if (!navigating) return;
    const t = setTimeout(() => setNavigating(false), 15000);
    return () => clearTimeout(t);
  }, [navigating]);

  useEffect(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (busy) {
      // Delay slightly so instant cache hits do not flash the bar.
      const show = setTimeout(() => {
        setVisible(true);
        setProgress((p) => (p > 0 && p < 100 ? p : 12));
      }, 120);
      const trickle = setInterval(() => {
        setProgress((p) => (p < 90 ? p + (90 - p) * 0.12 : p));
      }, 250);
      timers.current.push(show, trickle as unknown as ReturnType<typeof setTimeout>);
      return () => {
        clearTimeout(show);
        clearInterval(trickle);
      };
    }
    setProgress((p) => {
      if (p === 0) return 0;
      timers.current.push(
        setTimeout(() => setVisible(false), 260),
        setTimeout(() => setProgress(0), 520),
      );
      return 100;
    });
  }, [busy]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] transition-opacity duration-300"
      style={{ opacity: visible ? 1 : 0 }}
    >
      <div
        className="sv-navbar h-full rounded-r-full"
        style={{ width: `${progress}%`, transition: progress === 0 ? 'none' : 'width 250ms ease-out' }}
      />
    </div>
  );
}

export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
