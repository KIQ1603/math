'use client';

import { useEffect, useRef, useState } from 'react';

type GraphTopic = 'tangent' | 'integral' | 'asymptote' | 'euler';

interface TopicConfig {
  id: GraphTopic;
  code: string;
  title: string;
  formula: string;
  hint: string;
}

const TOPICS: TopicConfig[] = [
  {
    id: 'tangent',
    code: '01',
    title: 'Đạo hàm & Tiếp tuyến động',
    formula: "y = x³ − 3x   ·   y' = 3x² − 3",
    hint: 'Rê chuột ngang trên đồ thị để trượt tiếp tuyến qua 2 điểm cực trị',
  },
  {
    id: 'integral',
    code: '02',
    title: 'Tích phân & Diện tích Riemann',
    formula: 'I = ∫₀^π sin(x) dx = 2',
    hint: 'Rê chuột ngang để chia mịn các dải hình chữ nhật hội tụ về diện tích thực',
  },
  {
    id: 'asymptote',
    code: '03',
    title: 'Tiệm cận & Đồ thị phân thức',
    formula: 'y = (2x + 1) / (x − 1)',
    hint: 'Rê chuột để quan sát điểm chạy tiến sát tiệm cận đứng x = 1 và ngang y = 2',
  },
  {
    id: 'euler',
    code: '04',
    title: 'Vòng tròn Euler & Sóng điều hòa',
    formula: 'e^(iθ) = cos(θ) + i·sin(θ)',
    hint: 'Rê chuột ngang để điều khiển góc pha θ trên vòng tròn lượng giác phát sóng sin(θ)',
  },
];

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function InteractiveMathCanvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [topic, setTopic] = useState<GraphTopic>('tangent');

  const topicRef = useRef<GraphTopic>('tangent');
  const pointerRef = useRef<{ active: boolean; normX: number }>({
    active: false,
    normX: 0.5,
  });

  useEffect(() => {
    topicRef.current = topic;
  }, [topic]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = wrap.clientWidth;
    let height = wrap.clientHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = wrap.clientWidth;
      height = wrap.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    io.observe(wrap);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const nx = Math.max(0.04, Math.min(0.96, (e.clientX - rect.left) / Math.max(1, rect.width)));
      pointerRef.current.active = true;
      pointerRef.current.normX = nx;
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

    let raf = 0;
    let lastNow = performance.now();
    let elapsed = 0;
    let smoothNormX = 0.38;

    const drawGrid = (
      ox: number,
      oy: number,
      scaleX: number,
      scaleY: number,
      xMin: number,
      xMax: number,
      yMin: number,
      yMax: number,
    ) => {
      ctx.save();

      // Subtle dark observatory radial depth glow
      const bgGlow = ctx.createRadialGradient(ox, oy, 10, ox, oy, Math.max(width, height) * 0.65);
      bgGlow.addColorStop(0, 'rgba(29, 78, 216, 0.12)');
      bgGlow.addColorStop(0.55, 'rgba(14, 165, 233, 0.04)');
      bgGlow.addColorStop(1, 'rgba(2, 5, 13, 0)');
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);

      // Precision coordinate lattice lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = Math.ceil(xMin); gx <= Math.floor(xMax); gx++) {
        const px = ox + gx * scaleX;
        ctx.beginPath();
        ctx.moveTo(px, 16);
        ctx.lineTo(px, height - 16);
        ctx.stroke();
      }
      for (let gy = Math.ceil(yMin); gy <= Math.floor(yMax); gy++) {
        const py = oy - gy * scaleY;
        ctx.beginPath();
        ctx.moveTo(16, py);
        ctx.lineTo(width - 16, py);
        ctx.stroke();
      }

      // Luminous Cartesian Axes Ox, Oy
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(16, oy);
      ctx.lineTo(width - 16, oy);
      ctx.moveTo(ox, 16);
      ctx.lineTo(ox, height - 16);
      ctx.stroke();

      // Tiny glowing axis ticks & labels
      ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.fillText('x', width - 26, oy - 9);
      ctx.fillText('y', ox + 10, 28);
      ctx.fillText('O', ox - 15, oy + 15);
      ctx.restore();
    };

    const strokeGlowCurve = (
      drawPath: () => void,
      coreStyle: string | CanvasGradient,
      glowColor: string,
      coreWidth = 2.8,
    ) => {
      // Soft atmospheric bloom pass
      ctx.save();
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = coreWidth + 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      drawPath();
      ctx.stroke();
      ctx.restore();

      // Razor-crisp incandescent core pass
      ctx.save();
      ctx.strokeStyle = coreStyle;
      ctx.lineWidth = coreWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      drawPath();
      ctx.stroke();
      ctx.restore();
    };

    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      if (!isVisible) {
        lastNow = now;
        return;
      }

      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      if (!reducedMotion) {
        elapsed += dt;
      }

      const autoNormX = 0.5 + Math.sin(elapsed * 0.62) * 0.34;
      const targetNormX = pointerRef.current.active ? pointerRef.current.normX : autoNormX;
      smoothNormX += (targetNormX - smoothNormX) * Math.min(1, dt * 8.5);

      ctx.clearRect(0, 0, width, height);

      // Deep observatory slate-obsidian backdrop matching the seamless cosmic page
      ctx.fillStyle = '#040917';
      ctx.fillRect(0, 0, width, height);

      const mode = topicRef.current;

      // =====================================================================
      // MODE 1: LUMINOUS TANGENT & DERIVATIVE (y = x³ - 3x)
      // =====================================================================
      if (mode === 'tangent') {
        const ox = width * 0.5;
        const oy = height * 0.52;
        const scaleX = Math.min(width / 5.4, 118);
        const scaleY = Math.min(height / 7.2, 62);
        const toX = (x: number) => ox + x * scaleX;
        const toY = (y: number) => oy - y * scaleY;

        drawGrid(ox, oy, scaleX, scaleY, -3, 3, -4, 4);

        const f = (x: number) => x * x * x - 3 * x;
        const df = (x: number) => 3 * x * x - 3;

        // Subtle glowing dashed derivative parabola y' = 3x² - 3
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
        ctx.setLineDash([5, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const x = lerp(-2.35, 2.35, i / 140);
          const px = toX(x);
          const py = toY(df(x) * 0.48);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();

        // Luminous cubic curve y = x³ - 3x
        const grad = ctx.createLinearGradient(toX(-2.2), 0, toX(2.2), 0);
        grad.addColorStop(0, '#38bdf8');
        grad.addColorStop(0.5, '#60a5fa');
        grad.addColorStop(1, '#a78bfa');

        strokeGlowCurve(
          () => {
            for (let i = 0; i <= 180; i++) {
              const x = lerp(-2.25, 2.25, i / 180);
              const px = toX(x);
              const py = toY(f(x));
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
          },
          grad,
          '#38bdf8',
          2.8,
        );

        // Glowing emerald local extrema markers
        for (const [ex, ey, lbl] of [
          [-1, 2, 'CĐ (−1; 2)'],
          [1, -2, 'CT (1; −2)'],
        ] as [number, number, string][]) {
          const px = toX(ex);
          const py = toY(ey);
          ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
          ctx.beginPath();
          ctx.arc(px, py, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#34d399';
          ctx.beginPath();
          ctx.arc(px, py, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#a7f3d0';
          ctx.font = '500 11px "IBM Plex Mono", monospace';
          ctx.fillText(lbl, px + 11, py + (ey > 0 ? -9 : 17));
        }

        // Gliding golden tangent line & slope triangle
        const x0 = lerp(-1.85, 1.85, smoothNormX);
        const y0 = f(x0);
        const slope = df(x0);

        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
        ctx.setLineDash([3, 4]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(toX(x0), toY(y0));
        ctx.lineTo(toX(x0), oy);
        ctx.stroke();
        ctx.restore();

        const dx = 0.55;
        const dy = slope * dx;
        ctx.save();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
        ctx.beginPath();
        ctx.moveTo(toX(x0), toY(y0));
        ctx.lineTo(toX(x0 + dx), toY(y0));
        ctx.lineTo(toX(x0 + dx), toY(y0 + dy));
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        strokeGlowCurve(
          () => {
            ctx.moveTo(toX(x0 - 0.98), toY(y0 - slope * 0.98));
            ctx.lineTo(toX(x0 + 0.98), toY(y0 + slope * 0.98));
          },
          '#fbbf24',
          '#f59e0b',
          2.2,
        );

        // Glowing golden contact beacon
        const ptx = toX(x0);
        const pty = toY(y0);
        const aura = ctx.createRadialGradient(ptx, pty, 2, ptx, pty, 22);
        aura.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
        aura.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(ptx, pty, 22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#040917';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(ptx, pty, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
        ctx.font = '500 12px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`x₀ = ${x0.toFixed(2)}   ·   k = y'(x₀) = ${slope.toFixed(2)}`, width - 24, 34);
        ctx.textAlign = 'left';
      }

      // =====================================================================
      // MODE 2: LUMINOUS RIEMANN INTEGRAL ∫₀^π sin(x) dx = 2
      // =====================================================================
      if (mode === 'integral') {
        const padL = 56;
        const padR = 44;
        const oy = height * 0.76;
        const spanW = width - padL - padR;
        const scaleX = spanW / (Math.PI * 1.12);
        const scaleY = height * 0.52;
        const toX = (x: number) => padL + x * scaleX;
        const toY = (y: number) => oy - y * scaleY;

        drawGrid(padL, oy, scaleX, scaleY * 0.5, 0, 3.5, -0.5, 2.5);

        const n = Math.round(lerp(5, 56, smoothNormX));
        const dx = Math.PI / n;
        let sum = 0;

        for (let k = 0; k < n; k++) {
          const midX = (k + 0.5) * dx;
          const hVal = Math.sin(midX);
          sum += hVal * dx;

          const rx = toX(k * dx);
          const rw = Math.max(1.5, dx * scaleX - (n > 32 ? 0.5 : 1.5));
          const ry = toY(hVal);
          const rh = oy - ry;

          const rectGrad = ctx.createLinearGradient(0, ry, 0, oy);
          rectGrad.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
          rectGrad.addColorStop(0.55, 'rgba(37, 99, 235, 0.18)');
          rectGrad.addColorStop(1, 'rgba(37, 99, 235, 0.03)');
          ctx.fillStyle = rectGrad;
          ctx.fillRect(rx, ry, rw, rh);

          ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
          ctx.lineWidth = n > 34 ? 0.65 : 1.1;
          ctx.strokeRect(rx, ry, rw, rh);
        }

        const sineGrad = ctx.createLinearGradient(toX(0), 0, toX(Math.PI), 0);
        sineGrad.addColorStop(0, '#38bdf8');
        sineGrad.addColorStop(0.5, '#7dd3fc');
        sineGrad.addColorStop(1, '#818cf8');

        strokeGlowCurve(
          () => {
            for (let i = 0; i <= 180; i++) {
              const x = (i / 180) * Math.PI;
              const px = toX(x);
              const py = toY(Math.sin(x));
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
          },
          sineGrad,
          '#38bdf8',
          2.8,
        );

        ctx.fillStyle = 'rgba(203, 213, 225, 0.9)';
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.fillText('0', toX(0) - 4, oy + 18);
        ctx.fillText('π', toX(Math.PI) - 4, oy + 18);

        ctx.textAlign = 'right';
        ctx.font = '500 12px "IBM Plex Mono", monospace';
        ctx.fillText(`n = ${n} dải   ·   Sₙ = ${sum.toFixed(4)} → 2.0000`, width - 24, 34);
        ctx.textAlign = 'left';
      }

      // =====================================================================
      // MODE 3: LUMINOUS RATIONAL HYPERBOLA & ASYMPTOTES
      // =====================================================================
      if (mode === 'asymptote') {
        const ox = width * 0.44;
        const oy = height * 0.62;
        const scaleX = Math.min(width / 9.2, 66);
        const scaleY = Math.min(height / 8.5, 52);
        const toX = (x: number) => ox + x * scaleX;
        const toY = (y: number) => oy - y * scaleY;

        drawGrid(ox, oy, scaleX, scaleY, -4, 6, -4, 6);

        // Glowing rose-coral dashed asymptotes
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.68)';
        ctx.setLineDash([7, 6]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(toX(1), 16);
        ctx.lineTo(toX(1), height - 16);
        ctx.moveTo(16, toY(2));
        ctx.lineTo(width - 16, toY(2));
        ctx.stroke();
        ctx.restore();

        // Symmetry center I(1; 2)
        ctx.fillStyle = 'rgba(251, 113, 133, 0.22)';
        ctx.beginPath();
        ctx.arc(toX(1), toY(2), 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(toX(1), toY(2), 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fda4af';
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.fillText('I(1; 2)', toX(1) + 10, toY(2) - 9);
        ctx.fillText('TCĐ: x = 1', toX(1) + 8, 32);
        ctx.fillText('TCN: y = 2', width - 92, toY(2) - 9);

        const g = (x: number) => (2 * x + 1) / (x - 1);

        const drawBranch = (xStart: number, xEnd: number) => {
          strokeGlowCurve(
            () => {
              let started = false;
              for (let i = 0; i <= 140; i++) {
                const x = lerp(xStart, xEnd, i / 140);
                const y = g(x);
                if (y < -6.5 || y > 8.5) continue;
                const px = toX(x);
                const py = toY(y);
                if (!started) {
                  ctx.moveTo(px, py);
                  started = true;
                } else {
                  ctx.lineTo(px, py);
                }
              }
            },
            '#38bdf8',
            '#38bdf8',
            2.8,
          );
        };

        drawBranch(-3.8, 0.56);
        drawBranch(1.44, 5.8);

        const pxVal = lerp(1.52, 5.2, smoothNormX);
        const pyVal = g(pxVal);
        const cx = toX(pxVal);
        const cy = toY(pyVal);

        // Glowing projection lasers to both asymptotes
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
        ctx.setLineDash([3, 4]);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(toX(1), cy);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, toY(2));
        ctx.stroke();
        ctx.restore();

        const pGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 20);
        pGlow.addColorStop(0, 'rgba(56, 189, 248, 0.7)');
        pGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = pGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#040917';
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
        ctx.font = '500 12px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(
          `M(${pxVal.toFixed(2)}; ${pyVal.toFixed(2)})  ·  d(M, TCĐ)·d(M, TCN) = 3`,
          width - 24,
          34,
        );
        ctx.textAlign = 'left';
      }

      // =====================================================================
      // MODE 4: LUMINOUS EULER UNIT CIRCLE & LIVE HARMONIC WAVE GENERATOR
      // =====================================================================
      if (mode === 'euler') {
        const radius = Math.min(width * 0.19, height * 0.31);
        const circleCx = Math.max(radius + 36, width * 0.25);
        const circleCy = height * 0.52;
        const waveStartX = circleCx + radius + 36;
        const waveWidth = Math.max(120, width - waveStartX - 28);

        drawGrid(circleCx, circleCy, radius, radius, -2, 6, -2, 2);

        const theta = pointerRef.current.active
          ? smoothNormX * Math.PI * 4
          : elapsed * 1.45;
        const px = circleCx + Math.cos(theta) * radius;
        const py = circleCy - Math.sin(theta) * radius;

        // Luminous Unit Circle
        strokeGlowCurve(
          () => {
            ctx.arc(circleCx, circleCy, radius, 0, Math.PI * 2);
          },
          'rgba(148, 163, 184, 0.55)',
          '#38bdf8',
          1.6,
        );

        // Filled subtle phase sector arc
        ctx.save();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
        ctx.beginPath();
        ctx.moveTo(circleCx, circleCy);
        ctx.arc(circleCx, circleCy, radius * 0.34, 0, -(theta % (Math.PI * 2)), true);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Cosine horizontal leg (emerald) & Sine vertical leg (sky-cyan)
        ctx.save();
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(circleCx, circleCy);
        ctx.lineTo(px, circleCy);
        ctx.stroke();

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, circleCy);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.restore();

        // Rotating Golden Phasor Radius Vector
        strokeGlowCurve(
          () => {
            ctx.moveTo(circleCx, circleCy);
            ctx.lineTo(px, py);
          },
          '#fde047',
          '#f59e0b',
          2.4,
        );

        // Horizontal laser beam projecting unit-circle height -> live sine wave crest
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(waveStartX, py);
        ctx.stroke();
        ctx.restore();

        // Flowing luminous sine wave y = sin(θ - u)
        const waveGrad = ctx.createLinearGradient(waveStartX, 0, waveStartX + waveWidth, 0);
        waveGrad.addColorStop(0, '#38bdf8');
        waveGrad.addColorStop(0.55, '#60a5fa');
        waveGrad.addColorStop(1, 'rgba(129, 140, 248, 0.12)');

        strokeGlowCurve(
          () => {
            for (let i = 0; i <= 180; i++) {
              const frac = i / 180;
              const wx = waveStartX + frac * waveWidth;
              const wy = circleCy - Math.sin(theta - frac * Math.PI * 3.2) * radius;
              if (i === 0) ctx.moveTo(wx, wy);
              else ctx.lineTo(wx, wy);
            }
          },
          waveGrad,
          '#38bdf8',
          2.8,
        );

        // Glowing beacons on circle tip & wave emitter point
        for (const [bx, by, col] of [
          [px, py, '#fde047'],
          [waveStartX, py, '#38bdf8'],
        ] as [number, number, string][]) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(bx, by, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        const deg = Math.round(((theta * 180) / Math.PI) % 360);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
        ctx.font = '500 12px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(
          `θ = ${deg}°  ·  cos θ = ${Math.cos(theta).toFixed(2)}  ·  sin θ = ${Math.sin(theta).toFixed(2)}`,
          width - 24,
          34,
        );
        ctx.textAlign = 'left';
      }
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  const activeTopic = TOPICS.find((t) => t.id === topic) ?? TOPICS[0];

  return (
    <section id="calculus" className="relative py-28 text-white sm:py-40">
      <div className="mx-auto max-w-7xl px-6 sm:px-10">
        <div className="grid items-center gap-14 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20">
          {/* Left: Unified Cosmic Observatory Header + 3 Minimal Interactive Rows */}
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.24em] text-sky-400">
              01 · Trực quan hóa Toán học
            </p>
            <h2 className="mt-4 text-[clamp(2rem,3.6vw,3.25rem)] font-semibold leading-[1.12] tracking-[-0.03em] text-white">
              Nhìn thấy bản chất công thức chuyển động.
            </h2>

            <div className="mt-10 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {TOPICS.map((item) => {
                const active = item.id === topic;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTopic(item.id)}
                    className={`group flex w-full items-start gap-4 py-5 text-left transition ${
                      active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className={`mt-0.5 font-mono text-xs transition ${
                        active ? 'text-sky-400' : 'text-slate-500'
                      }`}
                    >
                      {item.code}
                    </span>
                    <div className="flex-1">
                      <p className="text-[15px] font-medium tracking-tight">{item.title}</p>
                      <p
                        className={`mt-1.5 font-mono text-xs transition ${
                          active ? 'text-sky-300' : 'text-slate-500'
                        }`}
                      >
                        {item.formula}
                      </p>
                    </div>
                    <span
                      className={`mt-2 h-1.5 w-1.5 rounded-full transition ${
                        active
                          ? 'scale-100 bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.9)]'
                          : 'scale-0 bg-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <p className="mt-5 text-xs leading-6 text-slate-400">{activeTopic.hint}</p>
          </div>

          {/* Right: Sleek Dark-Observatory HiDPI Instrument Canvas */}
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#040917]/90 shadow-[0_32px_90px_-32px_rgba(14,165,233,0.22)]">
            {/* Subtle luminous top specular catch */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-sky-400/50 to-transparent"
            />
            <div ref={wrapRef} className="relative h-[360px] w-full sm:h-[470px]">
              <canvas
                ref={canvasRef}
                className="h-full w-full cursor-crosshair touch-none"
                aria-label={activeTopic.title}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
