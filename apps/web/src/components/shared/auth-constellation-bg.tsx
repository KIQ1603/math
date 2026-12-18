'use client';

import { useEffect, useRef } from 'react';

interface ConstellationNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  radius: number;
  rgb: readonly [number, number, number];
  alpha: number;
  ringed: boolean;
  phase: number;
}

const NODE_PALETTE: ReadonlyArray<readonly [number, number, number]> = [
  [37, 99, 235], // cobalt-600
  [14, 165, 233], // sky-500
  [79, 70, 229], // indigo-600
  [59, 130, 246], // blue-500
  [100, 116, 139], // slate-500
];

const LINK_DIST = 148;
const LINK_DIST_SQ = LINK_DIST * LINK_DIST;
const MOUSE_PULL_RADIUS = 235;
const MOUSE_PULL_RADIUS_SQ = MOUSE_PULL_RADIUS * MOUSE_PULL_RADIUS;
const MOUSE_LINK_RADIUS = 195;
const MOUSE_LINK_RADIUS_SQ = MOUSE_LINK_RADIUS * MOUSE_LINK_RADIUS;
const ORBIT_CUSHION = 34;

/**
 * Interactive geometric constellation canvas for the bright Auth pages.
 * Floating nodes drift smoothly, connect via crisp line segments, and
 * magnetically gravitate toward the pointer to form live geometric webs.
 */
export function AuthConstellationBg() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let nodes: ConstellationNode[] = [];
    let rafId = 0;

    const pointer = {
      x: -9999,
      y: -9999,
      active: false,
      smoothX: -9999,
      smoothY: -9999,
      strength: 0,
    };

    const createNodes = (w: number, h: number): ConstellationNode[] => {
      const count = Math.min(92, Math.max(46, Math.round((w * h) / 16500)));
      const list: ConstellationNode[] = [];
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.16 + Math.random() * 0.28;
        const baseVx = Math.cos(angle) * speed;
        const baseVy = Math.sin(angle) * speed;
        const rgb = NODE_PALETTE[i % NODE_PALETTE.length];
        list.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: baseVx,
          vy: baseVy,
          baseVx,
          baseVy,
          radius: 1.7 + Math.random() * 1.9,
          rgb,
          alpha: 0.42 + Math.random() * 0.36,
          ringed: i % 6 === 0,
          phase: Math.random() * Math.PI * 2,
        });
      }
      return list;
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (nodes.length === 0) {
        nodes = createNodes(width, height);
      } else {
        const targetCount = Math.min(92, Math.max(46, Math.round((width * height) / 16500)));
        if (Math.abs(nodes.length - targetCount) > 12) {
          nodes = createNodes(width, height);
        } else {
          for (const node of nodes) {
            node.x = Math.min(Math.max(node.x, 0), width);
            node.y = Math.min(Math.max(node.y, 0), height);
          }
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!pointer.active) {
        pointer.smoothX = e.clientX;
        pointer.smoothY = e.clientY;
      }
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handlePointerDown = (e: PointerEvent) => {
      // Gentle magnetic pulse when clicking outside form inputs
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, button, a, label, select, textarea')) return;

      const px = e.clientX;
      const py = e.clientY;
      for (const node of nodes) {
        const dx = node.x - px;
        const dy = node.y - py;
        const distSq = dx * dx + dy * dy;
        if (distSq > 1 && distSq < MOUSE_PULL_RADIUS_SQ) {
          const dist = Math.sqrt(distSq);
          const push = (1 - dist / MOUSE_PULL_RADIUS) * 2.2;
          node.vx += (dx / dist) * push;
          node.vy += (dy / dist) * push;
        }
      }
    };

    const drawFrame = (timeMs: number, stepPhysics: boolean) => {
      ctx.clearRect(0, 0, width, height);

      if (stepPhysics) {
        // Smooth pointer interpolation & fade-in/out strength
        if (pointer.active) {
          pointer.smoothX += (pointer.x - pointer.smoothX) * 0.16;
          pointer.smoothY += (pointer.y - pointer.smoothY) * 0.16;
          pointer.strength = Math.min(1, pointer.strength + 0.08);
        } else {
          pointer.strength = Math.max(0, pointer.strength - 0.04);
        }

        // Update node positions with soft magnetic attraction toward pointer
        for (const node of nodes) {
          if (pointer.strength > 0.01) {
            const dx = pointer.smoothX - node.x;
            const dy = pointer.smoothY - node.y;
            const distSq = dx * dx + dy * dy;

            if (distSq < MOUSE_PULL_RADIUS_SQ && distSq > 0.01) {
              const dist = Math.sqrt(distSq);
              const t = 1 - dist / MOUSE_PULL_RADIUS;

              if (dist > ORBIT_CUSHION) {
                // Smooth magnetic pull inward
                const pull = t * t * 0.145 * pointer.strength;
                node.vx += (dx / dist) * pull;
                node.vy += (dy / dist) * pull;
              } else {
                // Soft inner cushion so nodes orbit & weave rather than collapsing to one pixel
                const repel = (1 - dist / ORBIT_CUSHION) * 0.085 * pointer.strength;
                node.vx -= (dx / dist) * repel;
                node.vy -= (dy / dist) * repel;
              }
            }
          }

          // Gently relax velocity back toward organic base drift
          node.vx += (node.baseVx - node.vx) * 0.032;
          node.vy += (node.baseVy - node.vy) * 0.032;

          // Clamp max velocity for buttery feel
          const speedSq = node.vx * node.vx + node.vy * node.vy;
          const maxSpeed = 2.6;
          if (speedSq > maxSpeed * maxSpeed) {
            const s = maxSpeed / Math.sqrt(speedSq);
            node.vx *= s;
            node.vy *= s;
          }

          node.x += node.vx;
          node.y += node.vy;

          // Seamless edge wrap with padding
          const pad = 24;
          if (node.x < -pad) node.x = width + pad;
          else if (node.x > width + pad) node.x = -pad;
          if (node.y < -pad) node.y = height + pad;
          else if (node.y > height + pad) node.y = -pad;
        }
      }

      // Soft ambient glow halo around cursor
      if (pointer.strength > 0.02) {
        const aura = ctx.createRadialGradient(
          pointer.smoothX,
          pointer.smoothY,
          0,
          pointer.smoothX,
          pointer.smoothY,
          MOUSE_LINK_RADIUS * 1.05,
        );
        aura.addColorStop(0, `rgba(56, 189, 248, ${(0.085 * pointer.strength).toFixed(3)})`);
        aura.addColorStop(0.5, `rgba(37, 99, 235, ${(0.032 * pointer.strength).toFixed(3)})`);
        aura.addColorStop(1, 'rgba(37, 99, 235, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(pointer.smoothX, pointer.smoothY, MOUSE_LINK_RADIUS * 1.05, 0, Math.PI * 2);
        ctx.fill();
      }

      // Track nodes close to the pointer for luminous web & subtle triangle facets
      const nearPointer: number[] = [];

      // 1. Node-to-node connecting line segments
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];

        if (pointer.strength > 0.02) {
          const mdx = a.x - pointer.smoothX;
          const mdy = a.y - pointer.smoothY;
          if (mdx * mdx + mdy * mdy < MOUSE_LINK_RADIUS_SQ) {
            nearPointer.push(i);
          }
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq >= LINK_DIST_SQ) continue;

          const dist = Math.sqrt(distSq);
          const proximity = 1 - dist / LINK_DIST;

          // Boost line vibrancy gently when segment is close to the cursor
          let boost = 0;
          if (pointer.strength > 0.02) {
            const mx = (a.x + b.x) * 0.5 - pointer.smoothX;
            const my = (a.y + b.y) * 0.5 - pointer.smoothY;
            const mDistSq = mx * mx + my * my;
            if (mDistSq < MOUSE_PULL_RADIUS_SQ) {
              boost = (1 - Math.sqrt(mDistSq) / MOUSE_PULL_RADIUS) * pointer.strength;
            }
          }

          const lineAlpha = Math.min(0.48, proximity * proximity * 0.28 + boost * proximity * 0.24);
          ctx.strokeStyle =
            boost > 0.2
              ? `rgba(37, 99, 235, ${lineAlpha.toFixed(3)})`
              : `rgba(71, 85, 105, ${(lineAlpha * 0.85).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // 2. Subtle geometric triangle mesh tint between tightly clustered nodes near cursor
      if (pointer.strength > 0.05 && nearPointer.length >= 2) {
        const limit = Math.min(nearPointer.length, 14);
        for (let i = 0; i < limit; i++) {
          const a = nodes[nearPointer[i]];
          for (let j = i + 1; j < limit; j++) {
            const b = nodes[nearPointer[j]];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            if (dx * dx + dy * dy < LINK_DIST_SQ * 0.85) {
              const triAlpha = 0.042 * pointer.strength;
              ctx.fillStyle = `rgba(56, 189, 248, ${triAlpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(pointer.smoothX, pointer.smoothY);
              ctx.lineTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.closePath();
              ctx.fill();
            }
          }
        }

        // 3. Direct magnetic tether lines from pointer to nearby nodes
        ctx.lineWidth = 1.15;
        for (const idx of nearPointer) {
          const n = nodes[idx];
          const dx = n.x - pointer.smoothX;
          const dy = n.y - pointer.smoothY;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const proximity = 1 - dist / MOUSE_LINK_RADIUS;
          const alpha = proximity * 0.38 * pointer.strength;
          ctx.strokeStyle = `rgba(14, 165, 233, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(pointer.smoothX, pointer.smoothY);
          ctx.lineTo(n.x, n.y);
          ctx.stroke();
        }
      }

      // 4. Draw crisp geometric nodes
      const t = timeMs * 0.0018;
      for (const node of nodes) {
        let energy = 0;
        if (pointer.strength > 0.02) {
          const dx = node.x - pointer.smoothX;
          const dy = node.y - pointer.smoothY;
          const distSq = dx * dx + dy * dy;
          if (distSq < MOUSE_PULL_RADIUS_SQ) {
            energy = (1 - Math.sqrt(distSq) / MOUSE_PULL_RADIUS) * pointer.strength;
          }
        }

        const pulse = 0.88 + 0.12 * Math.sin(t + node.phase);
        const r = node.radius + energy * 1.15;
        const alpha = Math.min(0.95, node.alpha * pulse + energy * 0.35);
        const [cr, cg, cb] = node.rgb;

        if (node.ringed || energy > 0.45) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, r + 3.2, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${(alpha * 0.28).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // Subtle central pointer pin when active
      if (pointer.strength > 0.05) {
        ctx.beginPath();
        ctx.arc(pointer.smoothX, pointer.smoothY, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(37, 99, 235, ${(0.55 * pointer.strength).toFixed(3)})`;
        ctx.fill();
      }
    };

    resize();

    if (prefersReducedMotion) {
      drawFrame(0, false);
      window.addEventListener('resize', resize);
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    const animate = (now: number) => {
      drawFrame(now, true);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('blur', handlePointerLeave);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('blur', handlePointerLeave);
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
