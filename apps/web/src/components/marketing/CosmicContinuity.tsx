'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

export function RevealSection({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -60px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`transition-all duration-[850ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        shown ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-8 scale-[0.985] opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Animated curved planetary horizon with luminous Rayleigh atmospheric glow
 * and rising orbital sunrise flare behind the closing CTA.
 */
export function OrbitalHorizonCanvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = wrap.clientWidth;
    let h = wrap.clientHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = wrap.clientWidth;
      h = wrap.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let visible = true;
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 },
    );
    io.observe(wrap);

    let raf = 0;
    let last = performance.now();
    let t = 0;

    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      if (!visible) {
        last = now;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!reducedMotion) t += dt;

      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const radius = Math.max(w * 1.15, 960);
      const cy = h + radius - Math.min(135, h * 0.24);
      const limbTopY = cy - radius;

      // Outer Rayleigh atmospheric halo blooming above the planetary curve
      const halo = ctx.createRadialGradient(cx, cy, radius - 14, cx, cy, radius + 165);
      halo.addColorStop(0, 'rgba(2, 6, 18, 0.98)');
      halo.addColorStop(0.11, 'rgba(29, 78, 216, 0.55)');
      halo.addColorStop(0.22, 'rgba(56, 189, 248, 0.42)');
      halo.addColorStop(0.45, 'rgba(14, 165, 233, 0.14)');
      halo.addColorStop(1, 'rgba(2, 5, 13, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Dark curved Earth body silhouette
      ctx.fillStyle = '#030816';
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Blazing thin atmospheric horizon arc
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, Math.PI * 1.32, Math.PI * 1.68);
      ctx.stroke();
      ctx.restore();

      // Slowly breathing orbital sunrise solar flare grazing the apex of the curve
      const pulse = 0.86 + 0.14 * Math.sin(t * 1.35);
      const flareX = cx + Math.sin(t * 0.28) * Math.min(140, w * 0.12);
      const flareY = limbTopY + 4;

      const sun = ctx.createRadialGradient(flareX, flareY, 2, flareX, flareY, 150 * pulse);
      sun.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      sun.addColorStop(0.16, 'rgba(186, 230, 253, 0.65)');
      sun.addColorStop(0.45, 'rgba(56, 189, 248, 0.22)');
      sun.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(flareX, flareY, 150 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Anamorphic horizontal light streak across the sunrise point
      const streak = ctx.createLinearGradient(flareX - 240, flareY, flareX + 240, flareY);
      streak.addColorStop(0, 'rgba(125, 211, 252, 0)');
      streak.addColorStop(0.5, `rgba(224, 242, 254, ${0.55 * pulse})`);
      streak.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = streak;
      ctx.fillRect(flareX - 240, flareY - 1.5, 480, 3);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <div ref={wrapRef} aria-hidden="true" className="pointer-events-none absolute inset-0">
      <canvas ref={canvasRef} className="h-full w-full" />
    </div>
  );
}
