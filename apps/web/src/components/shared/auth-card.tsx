import { cn } from '@/lib/utils';

/** Card shell for auth pages — width is per-page (login/reset ~460px,
 * register wider at ~600px to fit its extra copy). */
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
        'relative z-10 w-full max-w-[460px] rounded-3xl border border-line bg-card p-6 shadow-2xl shadow-accent/5 md:p-10',
        className,
      )}
    >
      {children}
    </div>
  );
}
