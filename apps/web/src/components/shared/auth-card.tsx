import { cn } from '@/lib/utils';

/** Dark-observatory frosted glass shell for auth pages (/login, /register, /forgot-password, /verify-email). */
export function AuthCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'landing-enter relative z-10 w-full max-w-[450px] overflow-hidden rounded-3xl border border-white/[0.1] bg-[#060c1b]/85 p-7 text-white shadow-[0_32px_90px_-32px_rgba(14,165,233,0.26)] backdrop-blur-2xl sm:p-9',
        className,
      )}
    >
      {/* Subtle luminous top specular catch matching the landing page instruments */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-400/55 to-transparent"
      />
      {children}
    </div>
  );
}
