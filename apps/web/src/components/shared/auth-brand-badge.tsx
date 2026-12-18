import Link from 'next/link';

/** Clean SpeedUp brand mark displayed at the top of centered bright glass auth cards. */
export function AuthBrandBadge() {
  return (
    <div className="flex justify-center">
      <Link href="/" className="group inline-flex items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- small static brand mark */}
        <img
          src="/logo.png"
          alt=""
          className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-md ring-1 ring-slate-200 transition-transform duration-300 group-hover:scale-105"
        />
        <span className="text-xl font-bold tracking-[-0.03em] text-slate-950">
          Speed<span className="text-blue-600">Up</span>
        </span>
      </Link>
    </div>
  );
}
