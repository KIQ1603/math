import { cn } from '@/lib/utils';

type LoaderSize = 'sm' | 'md' | 'lg';

const SIZE: Record<LoaderSize, { box: string; logo: string; text: string }> = {
  sm: { box: 'h-8 w-8', logo: 'h-5 w-5', text: 'text-xs' },
  md: { box: 'h-14 w-14', logo: 'h-9 w-9', text: 'text-sm' },
  lg: { box: 'h-20 w-20', logo: 'h-14 w-14', text: 'text-sm' },
};

/** Brand loading animation: the SpeedUp logo breathing inside an orbiting ring.
 * `fullscreen` centres it over the viewport; otherwise it is a centred block
 * sized to fit inside a card/section. */
export function Loader({
  size = 'md',
  label = 'Đang tải',
  fullscreen = false,
  className,
}: {
  size?: LoaderSize;
  label?: string | null;
  fullscreen?: boolean;
  className?: string;
}) {
  const s = SIZE[size];
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center gap-3',
        fullscreen ? 'min-h-screen' : size === 'sm' ? 'py-3' : 'py-10',
        className,
      )}
    >
      <div className={cn('sv-loader relative', s.box)}>
        <span className="sv-loader-glow absolute inset-0 rounded-full" />
        <span className="sv-loader-ring absolute inset-0 rounded-full" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.png"
          alt=""
          className={cn('sv-loader-logo absolute left-1/2 top-1/2 rounded-full object-cover', s.logo)}
        />
      </div>
      {label && (
        <p className={cn('font-medium text-muted', s.text)}>
          {label}
          <span className="sv-dots" aria-hidden="true">
            <i>.</i>
            <i>.</i>
            <i>.</i>
          </span>
        </p>
      )}
      <span className="sr-only">{label ?? 'Đang tải'}</span>
    </div>
  );
}
