import { GoogleOAuthProvider } from '@react-oauth/google';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import { AuthConstellationBg } from '@/components/shared/auth-constellation-bg';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const body = (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-clip bg-[#f8fafc] text-slate-900 selection:bg-blue-500/15">
      {/* Soft luminous sky-cobalt ambient wash */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-36 left-1/2 h-[540px] w-[960px] -translate-x-1/2 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.16) 0%, rgba(37, 99, 235, 0.07) 52%, transparent 76%)',
          }}
        />
        <div
          className="absolute -bottom-40 right-[-10%] h-[420px] w-[620px] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(99, 102, 241, 0.09) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* Interactive magnetic geometric constellation network */}
      <AuthConstellationBg />

      {/* Minimal Top Bar */}
      <header className="relative z-10 mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-6 sm:px-10">
        <Link href="/" className="group flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- local brand asset */}
          <img
            src="/logo.png"
            alt=""
            className="h-8 w-8 rounded-lg object-cover ring-1 ring-slate-200 transition-transform duration-200 group-hover:scale-105"
          />
          <span className="text-lg font-bold tracking-[-0.03em] text-slate-950">
            Speed<span className="text-blue-600">Up</span>
          </span>
        </Link>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-xs font-medium text-slate-600 backdrop-blur transition hover:border-slate-300 hover:text-slate-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Trang chủ
        </Link>
      </header>

      {/* Clean Centered Wider Form Stage */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-5 pb-16 pt-2 sm:px-8">
        {children}
      </main>
    </div>
  );

  return GOOGLE_CLIENT_ID ? (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{body}</GoogleOAuthProvider>
  ) : (
    body
  );
}
