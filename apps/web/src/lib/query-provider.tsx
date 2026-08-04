'use client';

import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { ApiError } from './api-client';

// Module augmentation so every `useMutation({ meta: {...} })` call site gets
// typed autocomplete for the two fields the global MutationCache below reads.
declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: {
      /** Shown via a success toast when the mutation resolves. Omit for
       * mutations that already give their own feedback (e.g. navigating away,
       * closing a modal) — a toast isn't forced on every single mutation. */
      successMessage?: string;
      /** Overrides the toast text on failure — otherwise falls back to the
       * backend's own ApiError message (usually specific enough on its own),
       * then a generic string. */
      errorMessage?: string;
      /** Opts a mutation out of the automatic error toast entirely, for the
       * rare case a call site already renders its own dedicated inline error
       * and a toast on top would be redundant/noisy. */
      silentError?: boolean;
    };
  }
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1 },
        },
        // Global feedback for every mutation in the app — success toasts are
        // opt-in (via `meta.successMessage`, since not every action deserves
        // a popup), failure toasts fire automatically for ALL mutations
        // (surfacing the backend's own error message) unless explicitly
        // silenced, so nothing needs updating call-by-call to get baseline
        // "action failed" feedback everywhere.
        mutationCache: new MutationCache({
          onSuccess: (_data, _variables, _context, mutation) => {
            if (mutation.meta?.successMessage) {
              toast.success(mutation.meta.successMessage);
            }
          },
          onError: (error, _variables, _context, mutation) => {
            if (mutation.meta?.silentError) return;
            const message =
              mutation.meta?.errorMessage ??
              (error instanceof ApiError ? error.message : 'Đã xảy ra lỗi, vui lòng thử lại.');
            toast.error(message);
          },
        }),
      }),
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
