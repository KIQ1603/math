'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';

/** Next.js's route-level error boundary — catches any render crash within
 * the normal layout (header/nav stay mounted) instead of leaving the user
 * on a blank white screen with no way back. */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-red-600">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <div>
        <h1 className="text-xl font-black text-ink">Đã có lỗi xảy ra</h1>
        <p className="mt-1 max-w-md text-sm text-muted">
          Trang này gặp sự cố khi hiển thị. Bạn có thể thử lại, hoặc quay về trang chủ nếu vẫn còn
          lỗi.
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={() => reset()}
          className="flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-accent-ink"
        >
          <RotateCcw className="h-4 w-4" /> Thử lại
        </button>
        <Link
          href="/"
          className="rounded-xl border border-line px-5 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-bg2"
        >
          Về trang chủ
        </Link>
      </div>
    </div>
  );
}
