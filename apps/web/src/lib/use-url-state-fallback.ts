'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';

/**
 * Pairs with pages that keep their filter/selection state in the URL query
 * string (so browser back/forward restores it) but that are also reachable
 * from a static sidebar nav link with no query string — e.g. clicking "Bài
 * học theo chương" in the sidebar always lands on the bare `/admin/lessons`,
 * dropping whatever grade/program was picked before navigating away. Plain
 * URL-param persistence only survives the browser's own Back button; it does
 * nothing for "click away to another page, then click back in via the nav
 * menu" — the exact case reported.
 *
 * This hook backstops that: it mirrors the current (non-empty) query string
 * into sessionStorage as it changes, and — once, on mount — if the page was
 * just entered with NO query string at all, replaces the URL with the last
 * remembered one for this page. A URL that already carries params (a deep
 * link, a shared link, or genuine browser back/forward) is always left
 * alone, so this never fights the user's current navigation.
 */
export function useUrlStateFallback(storageKey: string) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const triedRestore = useRef(false);

  useEffect(() => {
    if (triedRestore.current) return;
    triedRestore.current = true;
    if (searchParams.toString() !== '') return;
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) router.replace(`${pathname}?${saved}`, { scroll: false });
    } catch {
      // sessionStorage unavailable (e.g. private mode) — just stay on the bare URL.
    }
    // Runs once per mount only — deliberately not reacting to searchParams
    // changes after that, or every param clear would immediately re-trigger it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const query = searchParams.toString();
    // Don't overwrite a remembered selection with "nothing picked yet" — an
    // explicit clear is treated as a transient UI state, not a saved preference.
    if (query === '') return;
    try {
      sessionStorage.setItem(storageKey, query);
    } catch {
      // ignore — persistence is a nice-to-have, not required for correctness.
    }
  }, [searchParams, storageKey]);
}
