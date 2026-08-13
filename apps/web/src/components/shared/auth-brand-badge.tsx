import Link from 'next/link';

/** Logo-in-card header shown at the top of every auth form — same badge
 * everywhere (icon + wordmark) so the brand mark stays one consistent thing
 * across login/register/forgot/reset instead of changing color per page. */
export function AuthBrandBadge() {
  return (
    <div className="mb-6 flex justify-center md:mb-8">
      <Link href="/" className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- small static brand mark, not worth next/image's overhead here */}
        <img src="/logo.png" alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover shadow-md" />
        <span className="text-2xl font-black tracking-tighter text-ink">
          Speed<span className="text-muted">Up</span>
        </span>
      </Link>
    </div>
  );
}
