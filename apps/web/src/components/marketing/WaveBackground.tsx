'use client';

import { useEffect, useRef } from 'react';

/**
 * Ported as-is from landing.html's hero canvas script (flowing wave rows +
 * faint scrolling grid). Reads --accent/--accent2/--grid straight off
 * :root so it reacts to the theme toggle without any React state.
 */
export function WaveBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const root = document.documentElement;

    function hexRgb(hex: string): [number, number, number] {
      const h = hex.trim().replace('#', '');
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    function cssVar(name: string) {
      return getComputedStyle(root).getPropertyValue(name);
    }

    function fit() {
      if (!canvas) return;
      const r = canvas.getBoundingClientRect();
      canvas.width = r.width * devicePixelRatio;
      canvas.height = r.height * devicePixelRatio;
    }
    fit();
    const resizeObserver = new ResizeObserver(fit);
    resizeObserver.observe(canvas);

    let t = 0;
    let rafId = 0;

    function draw() {
      if (!canvas || !ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      const dpr = devicePixelRatio;
      const dark = root.getAttribute('data-theme') === 'dark';
      t += 0.008;

      ctx.clearRect(0, 0, w, h);

      const acc = hexRgb(cssVar('--accent'));
      const acc2 = hexRgb(cssVar('--accent2'));
      const baseA = dark ? 1 : 0.85;

      const rows = 7;
      for (let r = 0; r < rows; r++) {
        const yBase = h * (0.32 + 0.072 * r);
        const mix = r / (rows - 1);
        const col = acc.map((c, k) => Math.round(c + (acc2[k] - c) * mix));
        ctx.beginPath();
        for (let x = 0; x <= w; x += 6 * dpr) {
          const nx = x / w;
          const y =
            yBase +
            Math.sin(nx * 6 + t * 2 + r * 0.7) * h * 0.032 +
            Math.sin(nx * 13 - t * 1.3 + r) * h * 0.013;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${(0.1 + 0.05 * Math.sin(t + r)) * baseA + 0.05})`;
        ctx.lineWidth = 1.2 * dpr;
        ctx.stroke();
      }

      ctx.strokeStyle = cssVar('--grid');
      ctx.lineWidth = 1;
      const gap = 80 * dpr;
      const off = (t * 20 * dpr) % gap;
      for (let gx = -off; gx < w; gx += gap) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(draw);
    }
    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, []);

  return <canvas id="bg" ref={canvasRef} aria-hidden="true" />;
}
