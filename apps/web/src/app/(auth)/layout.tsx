import { GoogleOAuthProvider } from '@react-oauth/google';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { AuthCosmicStage } from '@/components/shared/auth-cosmic-stage';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const body = (
    <div className="relative grid min-h-screen w-full overflow-x-clip bg-[#02050d] text-white selection:bg-sky-500/30 lg:grid-cols-[1.06fr_0.94fr]">
      {/* Left Desktop Column: Interactive 3D Cosmic Observatory Stage */}
      <AuthCosmicStage />

      {/* Right Column: Seamless Deep-Space Form Canvas */}
      <div className="relative flex min-h-screen flex-col items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        {/* Subtle atmospheric coordinate dots & radial cobalt backlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className="absolute inset-0 opacity-[0.16]"
            style={{
              backgroundImage:
                'radial-gradient(rgba(148, 163, 184, 0.35) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />
          <div
            className="absolute left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(29,78,216,0.16) 0%, rgba(14,165,233,0.06) 45%, transparent 72%)',
            }}
          />
        </div>

        {/* Mobile top navigation back to landing */}
        <div className="relative z-10 mb-6 flex w-full max-w-[460px] items-center justify-between lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- local brand asset */}
            <img src="/logo.png" alt="" className="h-8 w-8 rounded-lg object-cover ring-1 ring-white/20" />
            <span className="text-base font-semibold tracking-[-0.03em] text-white">
              Speed<span className="text-sky-400">Up</span>
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Trang chủ
          </Link>
        </div>

        <div className="relative z-10 flex w-full items-center justify-center">{children}</div>
      </div>
    </div>
  );

  // Google's SDK script only loads when this wraps the tree, so skip it
  // entirely when there's no client ID — GoogleAuthButton already hides itself too.
  return GOOGLE_CLIENT_ID ? (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{body}</GoogleOAuthProvider>
  ) : (
    body
  );
}
