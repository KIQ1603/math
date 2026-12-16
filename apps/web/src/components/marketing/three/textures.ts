import * as THREE from 'three';

/**
 * High-resolution procedural aerospace hull albedo + bump textures:
 * - Welded aluminum-lithium panel seams & rivets
 * - Iconic black/white aerospace roll-pattern telemetry band
 * - Cryogenic LOX frost shading, thermal soot near engines, crisp SPEEDUP stencil
 */
export function createRocketHullTextures(): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 2048;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bctx = bc.getContext('2d')!;

  // Base satin aerospace white + neutral mid-gray bump
  ctx.fillStyle = '#edf2f8';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Subtle vertical metallic panel sheen variation (aluminum-lithium sheets)
  for (let x = 0; x < w; x += 128) {
    ctx.fillStyle = x % 256 === 0 ? 'rgba(15, 23, 42, 0.032)' : 'rgba(255, 255, 255, 0.045)';
    ctx.fillRect(x, 0, 128, h);
  }

  // Horizontal circumferential weld rings & rivets (both albedo & bump)
  for (let y = 96; y < h; y += 160) {
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();

    bctx.strokeStyle = '#404040';
    bctx.lineWidth = 4;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(w, y);
    bctx.stroke();

    // Raised weld lip highlight
    bctx.strokeStyle = '#a8a8a8';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.moveTo(0, y + 3);
    bctx.lineTo(w, y + 3);
    bctx.stroke();

    // Fine rivets
    ctx.fillStyle = 'rgba(51, 65, 85, 0.34)';
    bctx.fillStyle = '#c8c8c8';
    for (let x = 16; x < w; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y - 10, 2.1, 0, Math.PI * 2);
      ctx.arc(x, y + 10, 2.1, 0, Math.PI * 2);
      ctx.fill();

      bctx.beginPath();
      bctx.arc(x, y - 10, 2.4, 0, Math.PI * 2);
      bctx.arc(x, y + 10, 2.4, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  // Vertical longitudinal stringer seams
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.16)';
  ctx.lineWidth = 2;
  bctx.strokeStyle = '#555555';
  bctx.lineWidth = 2;
  for (let x = 0; x < w; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.lineTo(x, h);
    bctx.stroke();
  }

  // Iconic NASA/Saturn/SpaceX black & white roll-pattern telemetry band
  const bandY = 340;
  const bandH = 66;
  const cells = 8;
  const cellW = w / cells;
  for (let i = 0; i < cells; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#f8fafc';
    ctx.fillRect(i * cellW, bandY, cellW, bandH);
  }

  // Crisp aerospace sapphire & cyan livery stripes
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 424, w, 46);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 480, w, 14);

  // Technical black access hatches / umbilical ports
  const hatches = [
    { x: 180, y: 760, hw: 64, hh: 92 },
    { x: 690, y: 760, hw: 64, hh: 92 },
    { x: 430, y: 1240, hw: 56, hh: 78 },
  ];
  for (const ht of hatches) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ht.x, ht.y, ht.hw, ht.hh);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.strokeRect(ht.x, ht.y, ht.hw, ht.hh);

    bctx.fillStyle = '#303030';
    bctx.fillRect(ht.x, ht.y, ht.hw, ht.hh);
  }

  // Vertical aerospace stencil typography on front (+Z) & back faces
  ctx.save();
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 44px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const letters = ['S', 'P', 'E', 'E', 'D', 'U', 'P'];
  for (const cx of [256, 768]) {
    letters.forEach((ch, idx) => {
      ctx.fillText(ch, cx, 680 + idx * 78);
    });
  }
  ctx.restore();

  // Cryogenic LOX frosty bluish tint in middle tank section
  const frost = ctx.createLinearGradient(0, 960, 0, 1520);
  frost.addColorStop(0, 'rgba(224, 242, 254, 0)');
  frost.addColorStop(0.5, 'rgba(224, 242, 254, 0.28)');
  frost.addColorStop(1, 'rgba(224, 242, 254, 0)');
  ctx.fillStyle = frost;
  ctx.fillRect(0, 960, w, 560);

  // Authentic reentry / engine-plume thermal soot near bottom skirt
  const soot = ctx.createLinearGradient(0, 1580, 0, h);
  soot.addColorStop(0, 'rgba(15, 23, 42, 0)');
  soot.addColorStop(0.6, 'rgba(15, 23, 42, 0.22)');
  soot.addColorStop(1, 'rgba(10, 14, 24, 0.56)');
  ctx.fillStyle = soot;
  ctx.fillRect(0, 1580, w, h - 1580);

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.ClampToEdgeWrapping;
  albedo.anisotropy = 8;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.ClampToEdgeWrapping;
  bump.anisotropy = 8;

  return { albedo, bump };
}

/**
 * Realistic concrete launchpad deck texture with expansion joints, blast scorch & markings.
 */
export function createConcreteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#4a525e';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 54 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.32)`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 512; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  const scorch = ctx.createRadialGradient(256, 256, 16, 256, 256, 200);
  scorch.addColorStop(0, 'rgba(8, 11, 18, 0.82)');
  scorch.addColorStop(0.55, 'rgba(15, 23, 42, 0.34)');
  scorch.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = scorch;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle weathered safety perimeter line (not oversaturated neon)
  ctx.strokeStyle = 'rgba(202, 168, 56, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 472, 472);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Weathered aerospace industrial steel tank plating texture:
 * Welded steel sheets, rivets, subtle vertical weather streaks & slate band.
 * Prevents large tanks & water towers from looking like flat blown-out white cylinders.
 */
export function createIndustrialMetalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Matte weathered galvanized steel base (mid-light grey, never blown-out pure white)
  ctx.fillStyle = '#aeb9c7';
  ctx.fillRect(0, 0, 512, 512);

  // Vertical corrugated sheet panels & subtle weather streaks
  for (let x = 0; x < 512; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(x, 0, 32, 512);
  }
  for (let i = 0; i < 45; i++) {
    const sx = Math.random() * 512;
    const sh = 90 + Math.random() * 240;
    const g = ctx.createLinearGradient(0, 0, 0, sh);
    g.addColorStop(0, 'rgba(30, 41, 59, 0.14)');
    g.addColorStop(1, 'rgba(30, 41, 59, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 0, 3 + Math.random() * 5, sh);
  }

  // Horizontal structural ring weld seams & rivets
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.lineWidth = 3;
  for (let y = 64; y < 512; y += 96) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();

    ctx.fillStyle = 'rgba(30, 41, 59, 0.42)';
    for (let x = 10; x < 512; x += 20) {
      ctx.beginPath();
      ctx.arc(x, y - 6, 1.5, 0, Math.PI * 2);
      ctx.arc(x, y + 6, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp industrial slate-cobalt identification stripe around tank waist
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(0, 212, 512, 34);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 252, 512, 8);

  // Subtle grime gradient near lower edge
  const grime = ctx.createLinearGradient(0, 380, 0, 512);
  grime.addColorStop(0, 'rgba(15, 23, 42, 0)');
  grime.addColorStop(1, 'rgba(15, 23, 42, 0.28)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 380, 512, 132);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Architectural corrugated metal facade for Vehicle Assembly Building (VAB)
 * with massive vertical rocket hangar bays, aerospace stripe & lit observation windows.
 */
export function createVabFacadeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Corrugated steel cladding base
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(15, 23, 42, 0.09)' : 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x, 0, 3, 512);
  }

  // Dark vertical hangar high-bay door recesses
  const doorPositions = [88, 296];
  for (const dx of doorPositions) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(dx, 92, 128, 420);
    // Horizontal telescoping door leaf seams
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    for (let y = 132; y < 512; y += 44) {
      ctx.beginPath();
      ctx.moveTo(dx, y);
      ctx.lineTo(dx + 128, y);
      ctx.stroke();
    }
    // Warm interior hangar light spilling near ground door
    const spill = ctx.createLinearGradient(0, 440, 0, 512);
    spill.addColorStop(0, 'rgba(251, 191, 36, 0)');
    spill.addColorStop(1, 'rgba(251, 191, 36, 0.55)');
    ctx.fillStyle = spill;
    ctx.fillRect(dx + 6, 440, 116, 72);
  }

  // Crisp aerospace cobalt fascia band along upper roofline
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 26, 512, 26);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 56, 512, 6);

  // Illuminated control-room windows along side columns
  ctx.fillStyle = '#fef3c7';
  for (let row = 0; row < 5; row++) {
    const wy = 110 + row * 68;
    ctx.fillRect(24, wy, 40, 16);
    ctx.fillRect(236, wy, 40, 16);
    ctx.fillRect(448, wy, 40, 16);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Industrial yellow-and-black diagonal hazard stripe texture for blast deflectors & pad curbs.
 */
export function createHazardStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#c49b28';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#181e29';
  for (let x = -64; x < 320; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 20, 0);
    ctx.lineTo(x + 48, 64);
    ctx.lineTo(x + 28, 64);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

/**
 * Multi-lobe billowy volumetric cloud & steam alpha mask.
 * Pure white RGB with rich alpha depth so custom shaders can light top vs bottom in 3D!
 */
export function createCloudPuffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const lobes = [
    { x: 128, y: 124, r: 92, a: 0.54 },
    { x: 86, y: 126, r: 68, a: 0.44 },
    { x: 170, y: 128, r: 66, a: 0.44 },
    { x: 112, y: 88, r: 62, a: 0.48 },
    { x: 150, y: 92, r: 58, a: 0.44 },
    { x: 126, y: 154, r: 64, a: 0.36 },
    { x: 64, y: 144, r: 44, a: 0.28 },
    { x: 192, y: 146, r: 44, a: 0.28 },
  ];

  for (const lb of lobes) {
    const g = ctx.createRadialGradient(lb.x, lb.y - lb.r * 0.14, lb.r * 0.06, lb.x, lb.y, lb.r);
    g.addColorStop(0, `rgba(255, 255, 255, ${lb.a})`);
    g.addColorStop(0.5, `rgba(248, 250, 255, ${lb.a * 0.62})`);
    g.addColorStop(1, 'rgba(240, 246, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lb.x, lb.y, lb.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Radial optical lens flare / engine star-burst glow texture.
 */
export function createGlowFlareTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 124);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.14, 'rgba(255, 244, 214, 0.85)');
  g.addColorStop(0.38, 'rgba(255, 186, 108, 0.32)');
  g.addColorStop(0.7, 'rgba(56, 189, 248, 0.08)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal anamorphic cinema streak
  const streak = ctx.createLinearGradient(0, 128, 256, 128);
  streak.addColorStop(0, 'rgba(186, 230, 253, 0)');
  streak.addColorStop(0.5, 'rgba(255, 252, 240, 0.55)');
  streak.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = streak;
  ctx.fillRect(0, 125, 256, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * High-detail 2048x1024 procedural Earth textures:
 * - Day albedo (deep sapphire oceans, layered green/ochre continents, polar ice)
 * - Night city lights (warm amber metropolitan clusters visible on dark limb)
 * - Swirling atmospheric cloud deck with cyclones
 */
export function createEarthTextures(): {
  albedo: THREE.CanvasTexture;
  nightLights: THREE.CanvasTexture;
  clouds: THREE.CanvasTexture;
} {
  const w = 2048;
  const h = 1024;

  const ac = document.createElement('canvas');
  ac.width = w;
  ac.height = h;
  const actx = ac.getContext('2d')!;

  // Rich orbital ocean gradient
  const sea = actx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#eef6ff');
  sea.addColorStop(0.06, '#1e4fa3');
  sea.addColorStop(0.5, '#072258');
  sea.addColorStop(0.94, '#1e4fa3');
  sea.addColorStop(1, '#eef6ff');
  actx.fillStyle = sea;
  actx.fillRect(0, 0, w, h);

  // Night-side city lights canvas
  const nc = document.createElement('canvas');
  nc.width = w;
  nc.height = h;
  const nctx = nc.getContext('2d')!;
  nctx.fillStyle = '#000000';
  nctx.fillRect(0, 0, w, h);

  // Deterministic pseudo-random for rich coastlines & city clusters
  const rand = (seed: number) => {
    const s = Math.sin(seed * 91.7 + 17.3) * 43758.5453;
    return s - Math.floor(s);
  };

  // Multi-lobe organic continents with coastal shallows & mountain interiors
  const continents = [
    { x: 420, y: 340, rx: 220, ry: 135, col: '#1f6450', desert: '#8a7a52' },
    { x: 540, y: 610, rx: 125, ry: 175, col: '#226c4c', desert: '#786c48' },
    { x: 1040, y: 320, rx: 290, ry: 125, col: '#246652', desert: '#968058' },
    { x: 1080, y: 550, rx: 160, ry: 170, col: '#2c6848', desert: '#9e8454' },
    { x: 1520, y: 370, rx: 270, ry: 145, col: '#1e6354', desert: '#8c7850' },
    { x: 1660, y: 690, rx: 140, ry: 90, col: '#2c6a52', desert: '#a4794f' },
  ];

  continents.forEach((ct, idx) => {
    // Turquoise coastal shelf glow
    const shelf = actx.createRadialGradient(ct.x, ct.y, ct.rx * 0.3, ct.x, ct.y, ct.rx * 1.15);
    shelf.addColorStop(0, 'rgba(14, 116, 144, 0.55)');
    shelf.addColorStop(1, 'rgba(7, 34, 88, 0)');
    actx.fillStyle = shelf;
    actx.beginPath();
    actx.ellipse(ct.x, ct.y, ct.rx * 1.15, ct.ry * 1.12, 0.14, 0, Math.PI * 2);
    actx.fill();

    // Irregular archipelago & landmass sub-lobes
    for (let k = 0; k < 14; k++) {
      const ox = ct.x + (rand(idx * 31 + k * 3) - 0.5) * ct.rx * 1.25;
      const oy = ct.y + (rand(idx * 31 + k * 7) - 0.5) * ct.ry * 1.1;
      const r1 = ct.rx * (0.22 + rand(idx * 17 + k * 11) * 0.36);
      const r2 = ct.ry * (0.22 + rand(idx * 19 + k * 13) * 0.36);
      const g = actx.createRadialGradient(ox, oy, r1 * 0.1, ox, oy, r1);
      g.addColorStop(0, k % 3 === 0 ? ct.desert : ct.col);
      g.addColorStop(0.7, ct.col);
      g.addColorStop(1, 'rgba(14, 72, 92, 0)');
      actx.fillStyle = g;
      actx.beginPath();
      actx.ellipse(ox, oy, r1, r2, rand(k * 5) * 1.2, 0, Math.PI * 2);
      actx.fill();
    }

    // Warm golden city-light clusters on each continent
    for (let cIdx = 0; cIdx < 55; cIdx++) {
      const lx = ct.x + (rand(idx * 97 + cIdx * 5) - 0.5) * ct.rx * 1.1;
      const ly = ct.y + (rand(idx * 97 + cIdx * 9) - 0.5) * ct.ry * 0.95;
      const lr = 2 + rand(cIdx * 13 + idx) * 6;
      const lg = nctx.createRadialGradient(lx, ly, 0.5, lx, ly, lr * 2.2);
      lg.addColorStop(0, 'rgba(255, 224, 150, 0.95)');
      lg.addColorStop(0.5, 'rgba(255, 168, 76, 0.45)');
      lg.addColorStop(1, 'rgba(255, 140, 40, 0)');
      nctx.fillStyle = lg;
      nctx.beginPath();
      nctx.arc(lx, ly, lr * 2.2, 0, Math.PI * 2);
      nctx.fill();
    }
  });

  // Subtle mathematical orbital latitude/longitude meridian grid
  actx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  actx.lineWidth = 1.2;
  for (let x = 0; x < w; x += 128) {
    actx.beginPath();
    actx.moveTo(x, 0);
    actx.lineTo(x, h);
    actx.stroke();
  }
  for (let y = 0; y < h; y += 128) {
    actx.beginPath();
    actx.moveTo(0, y);
    actx.lineTo(w, y);
    actx.stroke();
  }

  // Atmospheric cloud bands & swirling cyclones
  const cc = document.createElement('canvas');
  cc.width = w;
  cc.height = h;
  const cctx = cc.getContext('2d')!;
  cctx.clearRect(0, 0, w, h);

  for (let i = 0; i < 320; i++) {
    const cx = rand(i * 4.3) * w;
    const cy = 70 + rand(i * 6.7) * (h - 140);
    const rx = 45 + rand(i * 8.1) * 165;
    const ry = 12 + rand(i * 9.5) * 42;
    const g = cctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
    g.addColorStop(0.55, 'rgba(240, 246, 255, 0.24)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cctx.fillStyle = g;
    cctx.beginPath();
    cctx.ellipse(cx, cy, rx, ry, (rand(i * 11.1) - 0.5) * 0.45, 0, Math.PI * 2);
    cctx.fill();
  }

  const albedo = new THREE.CanvasTexture(ac);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 8;

  const nightLights = new THREE.CanvasTexture(nc);
  nightLights.colorSpace = THREE.SRGBColorSpace;

  const clouds = new THREE.CanvasTexture(cc);
  clouds.colorSpace = THREE.SRGBColorSpace;

  return { albedo, nightLights, clouds };
}

/**
 * Generates a realistic Dawn-to-Sky IBL environment map via PMREMGenerator
 * so metallic surfaces on the rocket and launch tower reflect real sky & sunrise light.
 */
export function createDawnEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const skyGeo = new THREE.SphereGeometry(50, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      void main() {
        float h = vPos.y;
        vec3 zenith = vec3(0.09, 0.28, 0.68);
        vec3 horizon = vec3(0.62, 0.82, 0.96);
        vec3 ground = vec3(0.04, 0.16, 0.32);
        vec3 col = h >= 0.0
          ? mix(horizon, zenith, pow(h, 0.52))
          : mix(horizon * 0.65, ground, pow(-h, 0.5));
        float sun = pow(max(dot(vPos, normalize(vec3(0.62, 0.22, -0.75))), 0.0), 36.0);
        col += vec3(1.0, 0.92, 0.76) * sun * 3.2;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const envRT = pmrem.fromScene(envScene, 0.04);
  skyGeo.dispose();
  skyMat.dispose();
  pmrem.dispose();
  return envRT.texture;
}
