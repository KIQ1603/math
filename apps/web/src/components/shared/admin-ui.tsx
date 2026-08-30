import * as React from 'react';
import { cn } from '@/lib/utils';

/** Admin-portal form controls — raw Tailwind + `dark:` variants, matching the
 * slate/indigo palette used throughout the admin shell instead of the shared
 * ui/ primitives' --accent/--bg2 CSS-var theme. */

export const AdminInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400',
        className,
      )}
      {...props}
    />
  ),
);
AdminInput.displayName = 'AdminInput';

export const AdminTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400',
      className,
    )}
    {...props}
  />
));
AdminTextarea.displayName = 'AdminTextarea';

export const AdminSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
AdminSelect.displayName = 'AdminSelect';

const adminButtonVariants = {
  primary:
    'bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 disabled:pointer-events-none',
  outline:
    'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800 disabled:opacity-50 disabled:pointer-events-none',
  destructive: 'bg-red-500 text-white hover:bg-red-600 disabled:opacity-50 disabled:pointer-events-none',
  ghost: 'text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10',
};

export const AdminButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: keyof typeof adminButtonVariants;
    size?: 'default' | 'sm';
  }
>(({ className, variant = 'primary', size = 'default', ...props }, ref) => {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-bold transition-colors',
        size === 'sm' ? 'h-8 px-3 text-xs' : 'h-10 px-4',
        adminButtonVariants[variant],
        className,
      )}
      {...props}
    />
  );
});
AdminButton.displayName = 'AdminButton';

export function AdminCard({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-slate-700 dark:bg-[#1e293b]',
        className,
      )}
      {...props}
    />
  );
}

const adminBadgeVariants = {
  success: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  warning: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-500',
  destructive: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400',
  muted: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
  indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400',
};

/** Tri-state premium override control shared by every level of the
 * premium-gating chain (lesson/part/practice set/chapter/topic/textbook
 * set/topic group). This is NOT bottom-up inheritance (a child can no longer
 * "override" its parent) — it's a top-down cascade: null = "không đặt ở cấp
 * này", true = khoá (Premium) cấp này VÀ toàn bộ những gì bên dưới nó, false =
 * miễn phí cấp này VÀ toàn bộ bên dưới. Nếu một cấp cao hơn (chương trình,
 * chương...) đã chốt true/false thì lựa chọn ở cấp thấp hơn bị cấp cao hơn đè,
 * không có tác dụng — xem resolvePremium() ở backend. */
export function PremiumTriToggle({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: boolean | null | undefined;
  onChange: (value: boolean | null) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
        {label}
      </label>
      <AdminSelect
        value={value === true ? 'premium' : value === false ? 'free' : 'inherit'}
        onChange={(e) => {
          const v = e.target.value;
          onChange(v === 'inherit' ? null : v === 'premium');
        }}
      >
        <option value="inherit">Không đặt riêng (mặc định)</option>
        <option value="premium">Khoá Premium — áp dụng cho cả bên dưới</option>
        <option value="free">Miễn phí — áp dụng cho cả bên dưới</option>
      </AdminSelect>
    </div>
  );
}

/** Read-only glance at a resolved isPremiumDefault/isPremium value — the
 * counterpart to PremiumTriToggle's editor. `null`/`undefined` means this
 * level doesn't force anything itself; the real answer cascades down from
 * whatever's above it in the chain (or, if nothing above set it either, up
 * from this level's own children isn't possible — it falls through to the
 * global default), so it's labeled "Không đặt riêng" rather than guessed at. */
export function PremiumBadge({
  value,
  className,
}: {
  value: boolean | null | undefined;
  className?: string;
}) {
  if (value === true) {
    return (
      <AdminBadge variant="warning" className={className}>
        Premium
      </AdminBadge>
    );
  }
  if (value === false) {
    return (
      <AdminBadge variant="success" className={className}>
        Miễn phí
      </AdminBadge>
    );
  }
  return (
    <AdminBadge variant="muted" className={className}>
      Không đặt riêng
    </AdminBadge>
  );
}

export function AdminBadge({
  className,
  variant = 'muted',
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof adminBadgeVariants }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide',
        adminBadgeVariants[variant],
        className,
      )}
      {...props}
    />
  );
}
