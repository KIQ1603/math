'use client';

import { useEffect, useRef } from 'react';

/**
 * Ported as-is from landing.html's "Endless Smooth Morphing Polyhedron" demo:
 * 5 wireframe shapes (icosahedron, gridded sphere, 10-gon pyramid, 22-gon
 * bipyramid, torus), each decomposed into the same fixed number of line
 * segments so they can morph 1:1 into one another in an endless cycle (4s
 * per shape, staggered per-segment delay for a "flowing" transition instead
 * of a uniform snap), plain 2D canvas + manual perspective projection (no
 * WebGL). Auto-rotates continuously; drag to rotate manually. Only real
 * change from the original: fits its `.dome-wrap` container instead of the
 * full viewport, and drops the "Shape A ➔ Shape B" caption underneath.
 */

type Vec3 = [number, number, number];
type Edge = [number, number];
type LineSeg = [Vec3, Vec3];

interface MorphShape {
  lines: LineSeg[];
  color: [number, number, number];
  name: string;
}

const TOTAL_SEGMENTS = 2500;
const TRANSITION_DURATION_MS = 4000;

function lerp(start: number, end: number, t: number) {
  return start + (end - start) * t;
}
function easeInOutQuint(x: number) {
  return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2;
}

function createShapeSegments(vertices: Vec3[], edges: Edge[], color: [number, number, number], name: string): MorphShape {
  const lines: LineSeg[] = [];
  const numBaseEdges = edges.length;
  const segmentsPerEdge = Math.floor(TOTAL_SEGMENTS / numBaseEdges);
  const remainder = TOTAL_SEGMENTS % numBaseEdges;

  for (let i = 0; i < numBaseEdges; i++) {
    const p1 = vertices[edges[i][0]];
    const p2 = vertices[edges[i][1]];
    const subs = segmentsPerEdge + (i < remainder ? 1 : 0);
    for (let j = 0; j < subs; j++) {
      const startRatio = j / subs;
      const endRatio = (j + 1) / subs;
      lines.push([
        [
          p1[0] + (p2[0] - p1[0]) * startRatio,
          p1[1] + (p2[1] - p1[1]) * startRatio,
          p1[2] + (p2[2] - p1[2]) * startRatio,
        ],
        [
          p1[0] + (p2[0] - p1[0]) * endRatio,
          p1[1] + (p2[1] - p1[1]) * endRatio,
          p1[2] + (p2[2] - p1[2]) * endRatio,
        ],
      ]);
    }
  }
  return { lines, color, name };
}

function buildShapes(): MorphShape[] {
  const shapes: MorphShape[] = [];

  // 1. Khối 20 mặt đều (icosahedron)
  const PHI = (1 + Math.sqrt(5)) / 2;
  const icoV: Vec3[] = [
    [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
    [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
    [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
  ];
  const icoE: Edge[] = [
    [0, 1], [0, 5], [0, 7], [0, 10], [0, 11], [1, 5], [1, 7], [1, 8], [1, 9],
    [2, 3], [2, 4], [2, 6], [2, 10], [2, 11], [3, 4], [3, 6], [3, 8], [3, 9],
    [4, 5], [4, 9], [4, 11], [5, 9], [5, 11], [6, 7], [6, 8], [6, 10], [7, 8], [7, 10], [8, 9], [10, 11],
  ];
  shapes.push(createShapeSegments(icoV, icoE, [0, 255, 204], 'Khối 20 Mặt'));

  // 2. Hình cầu lưới
  const sphereV: Vec3[] = [];
  const sphereE: Edge[] = [];
  const sR = 1.4;
  const lats = 12;
  const lons = 24;
  for (let i = 0; i <= lats; i++) {
    const lat = (Math.PI * i) / lats - Math.PI / 2;
    for (let j = 0; j < lons; j++) {
      const lon = (2 * Math.PI * j) / lons;
      sphereV.push([sR * Math.cos(lat) * Math.cos(lon), sR * Math.cos(lat) * Math.sin(lon), sR * Math.sin(lat)]);
    }
  }
  for (let i = 0; i < lats; i++) {
    for (let j = 0; j < lons; j++) {
      const c = i * lons + j;
      const n = i * lons + ((j + 1) % lons);
      const b = (i + 1) * lons + j;
      sphereE.push([c, n], [c, b]);
    }
  }
  shapes.push(createShapeSegments(sphereV, sphereE, [0, 150, 255], 'Hình Cầu Lưới'));

  // 3. Chóp đáy 10 cạnh
  const pyrV: Vec3[] = [[0, -1.6, 0]];
  const pyrE: Edge[] = [];
  const pR = 1.4;
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    pyrV.push([pR * Math.cos(angle), 1.2, pR * Math.sin(angle)]);
  }
  for (let i = 0; i < 10; i++) {
    pyrE.push([0, i + 1]);
    pyrE.push([i + 1, ((i + 1) % 10) + 1]);
  }
  shapes.push(createShapeSegments(pyrV, pyrE, [255, 50, 100], 'Chóp (Đáy 10 cạnh)'));

  // 4. Chóp kép đáy 22 cạnh
  const bpV: Vec3[] = [[0, -1.8, 0], [0, 1.8, 0]];
  const bpE: Edge[] = [];
  const bpR = 1.5;
  for (let i = 0; i < 22; i++) {
    const angle = (i / 22) * Math.PI * 2;
    bpV.push([bpR * Math.cos(angle), 0, bpR * Math.sin(angle)]);
  }
  for (let i = 0; i < 22; i++) {
    bpE.push([0, i + 2]);
    bpE.push([1, i + 2]);
    bpE.push([i + 2, ((i + 1) % 22) + 2]);
  }
  shapes.push(createShapeSegments(bpV, bpE, [255, 180, 0], 'Chóp Kép (Đáy 22 cạnh)'));

  // 5. Hình xuyến lưới (torus)
  const torV: Vec3[] = [];
  const torE: Edge[] = [];
  const T_R = 1.1;
  const T_r = 0.4;
  const R_seg = 20;
  const r_seg = 10;
  for (let i = 0; i < R_seg; i++) {
    const theta = (i / R_seg) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    for (let j = 0; j < r_seg; j++) {
      const phi = (j / r_seg) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const x = (T_R + T_r * cosP) * cosT;
      const z = (T_R + T_r * cosP) * sinT;
      const y = T_r * sinP;
      torV.push([x, y, z]);
    }
  }
  for (let i = 0; i < R_seg; i++) {
    for (let j = 0; j < r_seg; j++) {
      const curr = i * r_seg + j;
      const nextR = ((i + 1) % R_seg) * r_seg + j;
      const nextr = i * r_seg + ((j + 1) % r_seg);
      torE.push([curr, nextR]);
      torE.push([curr, nextr]);
    }
  }
  shapes.push(createShapeSegments(torV, torE, [180, 0, 255], 'Hình Xuyến (Torus)'));

  return shapes;
}

export function MorphingPolyhedron() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const shapes = buildShapes();

    function fit() {
      if (!canvas || !wrap) return;
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = r.width * dpr;
      canvas.height = r.height * dpr;
    }
    fit();
    const resizeObserver = new ResizeObserver(fit);
    resizeObserver.observe(wrap);

    let angleX = 0.5;
    let angleY = 0.5;
    let isDragging = false;
    let prevPointer = { x: 0, y: 0 };

    function onPointerDown(e: PointerEvent) {
      isDragging = true;
      prevPointer = { x: e.clientX, y: e.clientY };
    }
    function onPointerMove(e: PointerEvent) {
      if (!isDragging) return;
      angleY += (e.clientX - prevPointer.x) * 0.008;
      angleX += (e.clientY - prevPointer.y) * 0.008;
      prevPointer = { x: e.clientX, y: e.clientY };
    }
    function onPointerUp() {
      isDragging = false;
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.style.touchAction = 'none';

    let rafId = 0;
    let startTime: number | null = null;

    function render(time: number) {
      if (!canvas || !ctx) return;
      if (startTime === null) startTime = time;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (!isDragging) {
        angleX += 0.002;
        angleY += 0.004;
      }

      let elapsed = time - startTime;
      if (elapsed < 0) elapsed = 0;

      // One continuous timeline, no pause between shapes — every 4s the
      // current shape finishes morphing into the next and immediately keeps
      // flowing into the one after that.
      const cycle = Math.floor(elapsed / TRANSITION_DURATION_MS);
      const phase = elapsed % TRANSITION_DURATION_MS;
      const shape1 = shapes[cycle % shapes.length];
      const shape2 = shapes[(cycle + 1) % shapes.length];

      const globalP = phase / TRANSITION_DURATION_MS;
      const colorP = easeInOutQuint(globalP);
      const r = Math.round(lerp(shape1.color[0], shape2.color[0], colorP));
      const g = Math.round(lerp(shape1.color[1], shape2.color[1], colorP));
      const b = Math.round(lerp(shape1.color[2], shape2.color[2], colorP));

      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.shadowBlur = 12;
      ctx.shadowColor = `rgb(${r}, ${g}, ${b})`;
      ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;

      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const cosX = Math.cos(angleX);
      const sinX = Math.sin(angleX);
      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);
      const dim = Math.min(canvas.width, canvas.height);
      const baseSize = dim * 0.16;
      const distance = dim * 1.1;

      ctx.beginPath();
      for (let i = 0; i < TOTAL_SEGMENTS; i++) {
        // Small per-segment delay so the morph reads as a flow sweeping
        // across the shape rather than every line moving in lockstep.
        const delay = (i / TOTAL_SEGMENTS) * 0.15;
        let localP = 0;
        if (globalP > delay) {
          localP = (globalP - delay) / 0.85;
          if (localP > 1) localP = 1;
        }
        localP = easeInOutQuint(localP);

        const [s1, e1] = shape1.lines[i];
        const [s2, e2] = shape2.lines[i];

        const sx = lerp(s1[0], s2[0], localP) * baseSize;
        const sy = lerp(s1[1], s2[1], localP) * baseSize;
        const sz = lerp(s1[2], s2[2], localP) * baseSize;
        const ex = lerp(e1[0], e2[0], localP) * baseSize;
        const ey = lerp(e1[1], e2[1], localP) * baseSize;
        const ez = lerp(e1[2], e2[2], localP) * baseSize;

        const y1s = sy * cosX - sz * sinX;
        const z1s = sz * cosX + sy * sinX;
        const x2s = sx * cosY + z1s * sinY;
        const z2s = z1s * cosY - sx * sinY;
        const psx = x2s * (distance / (distance - z2s)) + centerX;
        const psy = y1s * (distance / (distance - z2s)) + centerY;

        const y1e = ey * cosX - ez * sinX;
        const z1e = ez * cosX + ey * sinX;
        const x2e = ex * cosY + z1e * sinY;
        const z2e = z1e * cosY - ex * sinY;
        const pex = x2e * (distance / (distance - z2e)) + centerX;
        const pey = y1e * (distance / (distance - z2e)) + centerY;

        ctx.moveTo(psx, psy);
        ctx.lineTo(pex, pey);
      }
      ctx.stroke();

      rafId = requestAnimationFrame(render);
    }
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return (
    <div className="dome-wrap" ref={wrapRef}>
      <canvas id="domeMenu" ref={canvasRef} />
    </div>
  );
}
