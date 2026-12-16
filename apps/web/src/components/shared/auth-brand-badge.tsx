import Link from 'next/link';

/** Consistent SpeedUp brand mark displayed inside auth forms. */
export function AuthBrandBadge() {
  return (
    <div className="flex justify-center">
      <Link href="/" className="group inline-flex items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- small static brand mark */}
        <img
          src="/logo.png"
          alt=""
          className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-white/20 shadow-[0_0_24px_rgba(56,189,248,0.25)] transition-transform duration-300 group-hover:scale-105"
        />
        <span className="text-xl font-semibold tracking-[-0.03em] text-white">
          Speed<span className="text-sky-400">Up</span>
        </span>
      </Link>
    </div>
  );
}
