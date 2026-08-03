'use client';

import { Suspense, useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { getAccessToken } from '@/lib/token-storage';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

function detectDeviceType(): 'desktop' | 'mobile' | 'tablet' {
  const width = window.innerWidth;
  if (width < 768) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

function PageviewBeacon() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const hasSentReferrer = useRef(false);

  useEffect(() => {
    const query = searchParams.toString();
    const path = query ? `${pathname}?${query}` : pathname;
    const token = getAccessToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    // Fire-and-forget: analytics must never block or break navigation.
    fetch(`${API_URL}/analytics/pageview`, {
      method: 'POST',
      headers,
      keepalive: true,
      body: JSON.stringify({
        path,
        referrer: hasSentReferrer.current ? undefined : document.referrer || undefined,
        deviceType: detectDeviceType(),
      }),
    }).catch(() => {});
    hasSentReferrer.current = true;
  }, [pathname, searchParams]);

  return null;
}

/** Mounted once in the root layout — tracks every route change, app-wide, for `page_views`. */
export function RouteTracker() {
  return (
    <Suspense fallback={null}>
      <PageviewBeacon />
    </Suspense>
  );
}
