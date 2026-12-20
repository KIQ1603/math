import type { Metadata } from 'next';
import { Be_Vietnam_Pro, IBM_Plex_Mono } from 'next/font/google';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/lib/auth-context';
import { QueryProvider } from '@/lib/query-provider';
import { NavProgress } from '@/components/shared/nav-progress';
import { RouteTracker } from '@/components/shared/route-tracker';
import './globals.css';
import './academy.css';
import 'katex/dist/katex.min.css';

// Space Grotesk (used previously) only ships a `latin` subset — Vietnamese
// diacritics silently fall back to the system font, breaking any text mixing
// plain ASCII and accented words. Be Vietnam Pro covers `vietnamese` natively.
const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-ibm-plex-mono',
});

export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' } as const;

export const metadata: Metadata = {
  title: 'SpeedUp — Học & luyện thi Toán',
  description:
    'Lớp học, ngân hàng câu hỏi, bài luyện tập và đề thi Toán — học sinh và giáo viên cùng một nền tảng.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${beVietnamPro.variable} ${ibmPlexMono.variable}`} suppressHydrationWarning>
      <body className="font-sans">
        <ThemeProvider attribute="data-theme" defaultTheme="light" enableSystem={false} storageKey="speedup-theme">
          <QueryProvider>
            <NavProgress />
            <AuthProvider>{children}</AuthProvider>
          </QueryProvider>
          <RouteTracker />
          <Toaster richColors position="top-right" closeButton />
        </ThemeProvider>
      </body>
    </html>

  );
}
