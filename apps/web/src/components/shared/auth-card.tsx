import { cn } from '@/lib/utils';

/** Minimal, spacious white card shell centered on auth pages. */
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
        'relative z-10 w-full max-w-[510px] rounded-2xl border border-slate-200/80 bg-white/90 p-8 text-slate-900 shadow-[0_20px_60px_-24px_rgba(15,23,42,0.12)] backdrop-blur-md sm:p-11',
        className,
      )}
    >
      {children}
    </div>
  );
}
