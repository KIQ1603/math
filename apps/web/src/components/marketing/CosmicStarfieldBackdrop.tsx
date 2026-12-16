'use client';

import { useEffect, useRef } from 'react';

interface StarNode {
  x: number;
  y: number;
  r: number;
  depth: number; // 0.08..0.32 parallax factor
  phase: number;
  speed: number;
  color: string;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
}

/**
 * Continuous real-time 60fps parallax Deep-Space Starfield, Celestial Astrolabe Rings
 * & Shooting Comets powering the seamless cosmic canvas below the Hero Launch stage.
 */
export function CosmicStarfieldBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = window.innerWidth;
    let h = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const palette = ['#ffffff', '#e0f2fe', '#bae6fd', '#c7d2fe', '#fef3c7'];
    const stars: StarNode[] = Array.from({ length: 420 }, (_, i) => {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const s3 = Math.sin(i * 39.425) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const r2 = s2 - Math.floor(s2);
      const r3 = s3 - Math.floor(s3);
      return {
        x: r1,
        y: r2,
        r: 0.45 + r3 * r3 * 1.45,
        depth: 0.05 + r3 * 0.24,
        phase: r1 * Math.PI * 2,
        speed: 0.8 + r2 * 2.2,
        color: palette[i % palette.length],
      };
    });

    const meteors: ShootingStar[] = [];
    let meteorCooldown = 2.2;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;

    const spawnMeteor = () => {
      const startX = w * (0.2 + Math.random() * 0.75);
      const startY = h * (0.04 + Math.random() * 0.35);
      const speed = 520 + Math.random() * 340;
      const angle = (138 + Math.random() * 24) * (Math.PI / 180);
      meteors.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: 75 + Math.random() * 90,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.55,
      });
    };

    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // Pause drawing while user is still inside the sticky Hero launchpad viewport
      const scrollY = window.scrollY;
      if (scrollY < h * 3.1) {
        return;
      }

      if (!reducedMotion) {
        elapsed += dt;
      }

      ctx.clearRect(0, 0, w, h);

      // Subtle slowly rotating celestial mathematical astrolabe arcs
      ctx.save();
      const cx = w * 0.5;
      const cy = h * 0.5;
      ctx.translate(cx, cy);
      ctx.rotate(elapsed * 0.014);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
      ctx.lineWidth = 1;
      for (const rad of [Math.min(w, h) * 0.42, Math.min(w, h) * 0.68]) {
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Multi-depth parallax twinkling starfield
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const px = st.x * w;
        const rawY = (st.y * h - scrollY * st.depth) % h;
        const py = rawY < 0 ? rawY + h : rawY;
        const twinkle = 0.45 + 0.55 * Math.sin(elapsed * st.speed + st.phase);
        ctx.globalAlpha = twinkle * (0.35 + st.depth * 2.1);
        ctx.fillStyle = st.color;
        ctx.beginPath();
        ctx.arc(px, py, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Occasional luminous streaking meteors
      if (!reducedMotion) {
        meteorCooldown -= dt;
        if (meteorCooldown <= 0) {
          spawnMeteor();
          meteorCooldown = 3.2 + Math.random() * 4.5;
        }
      }

      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          meteors.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const k = m.life / m.maxLife;
        const alpha = Math.sin(k * Math.PI) * 0.85;
        const mag = Math.hypot(m.vx, m.vy) || 1;
        const tx = m.x - (m.vx / mag) * m.len;
        const ty = m.y - (m.vy / mag) * m.len;

        const g = ctx.createLinearGradient(m.x, m.y, tx, ty);
        g.addColorStop(0, `rgba(224, 242, 254, ${alpha})`);
        g.addColorStop(0.35, `rgba(56, 189, 248, ${alpha * 0.5})`);
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
