import { GoogleOAuthProvider } from '@react-oauth/google';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const body = (
    <div className="theme-app bg-grid-app relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-bg px-6 py-12">
      <span className="pointer-events-none absolute left-[8%] top-[15%] hidden -rotate-6 text-4xl font-bold text-accent/10 sm:block">
        ∫ƒ(x)dx
      </span>
      <span className="pointer-events-none absolute right-[10%] top-[22%] hidden rotate-3 text-4xl font-bold text-accent2/10 sm:block">
        Σ
      </span>
      <span className="pointer-events-none absolute bottom-[18%] left-[12%] hidden rotate-6 text-3xl font-bold text-accent/10 sm:block">
        π ≈ 3.14
      </span>
      <span className="pointer-events-none absolute bottom-[12%] right-[8%] hidden -rotate-3 text-3xl font-bold text-accent2/10 sm:block">
        x² + y²
      </span>

      {children}
    </div>
  );

  // Google's SDK script only loads when this wraps the tree, so skip it
  // entirely (no unconfigured-network-request/console-noise) when there's no
  // client ID — GoogleAuthButton already hides itself in that case too.
  return GOOGLE_CLIENT_ID ? (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{body}</GoogleOAuthProvider>
  ) : (
    body
  );
}
