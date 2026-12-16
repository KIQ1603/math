export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint16Array;
}

export function createSphereMesh(latBands = 56, lonBands = 56, radius = 1): MeshData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let lat = 0; lat <= latBands; lat++) {
    const theta = (lat * Math.PI) / latBands;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let lon = 0; lon <= lonBands; lon++) {
      const phi = (lon * 2 * Math.PI) / lonBands;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const nx = cosP * sinT;
      const ny = cosT;
      const nz = sinP * sinT;

      normals.push(nx, ny, nz);
      uvs.push(lon / lonBands, lat / latBands);
      positions.push(radius * nx, radius * ny, radius * nz);
    }
  }

  for (let lat = 0; lat < latBands; lat++) {
    for (let lon = 0; lon < lonBands; lon++) {
      const first = lat * (lonBands + 1) + lon;
      const second = first + lonBands + 1;
      indices.push(first, second, first + 1);
      indices.push(second, second + 1, first + 1);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

export function createRingMesh(innerR: number, outerR: number, segments = 112): MeshData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    positions.push(innerR * ca, 0, innerR * sa);
    normals.push(0, 1, 0);
    uvs.push(0, i / segments);

    positions.push(outerR * ca, 0, outerR * sa);
    normals.push(0, 1, 0);
    uvs.push(1, i / segments);
  }

  for (let i = 0; i < segments; i++) {
    const k = i * 2;
    indices.push(k, k + 1, k + 2);
    indices.push(k + 1, k + 3, k + 2);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

function mergeMeshes(list: MeshData[]): MeshData {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const m of list) {
    totalVerts += m.positions.length / 3;
    totalIdx += m.indices.length;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint16Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const m of list) {
    positions.set(m.positions, vOff * 3);
    normals.set(m.normals, vOff * 3);
    uvs.set(m.uvs, vOff * 2);
    for (let i = 0; i < m.indices.length; i++) {
      indices[iOff + i] = m.indices[i] + vOff;
    }
    vOff += m.positions.length / 3;
    iOff += m.indices.length;
  }
  return { positions, normals, uvs, indices };
}

function createLatheSegment(
  profile: [number, number][],
  radialSegs = 36,
  offsetX = 0,
  offsetZ = 0,
): MeshData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < profile.length; i++) {
    const [r, y] = profile[i];
    const prev = profile[Math.max(0, i - 1)];
    const next = profile[Math.min(profile.length - 1, i + 1)];
    const dr = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const nLen = Math.hypot(dy, dr) || 1;
    const nr = Math.abs(dy) / nLen;
    const ny = -dr / nLen;

    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      positions.push(r * ca + offsetX, y, r * sa + offsetZ);
      normals.push(nr * ca, ny, nr * sa);
      uvs.push(j / radialSegs, i / Math.max(1, profile.length - 1));
    }
  }

  for (let i = 0; i < profile.length - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = a + radialSegs + 1;
      indices.push(a, b, a + 1);
      indices.push(b, b + 1, a + 1);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

function createBoxMesh(
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hy: number,
  hz: number,
): MeshData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const faces: { n: [number, number, number]; corners: [number, number, number][] }[] = [
    { n: [0, 0, 1], corners: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], corners: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
    { n: [1, 0, 0], corners: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    { n: [-1, 0, 0], corners: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
    { n: [0, 1, 0], corners: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    { n: [0, -1, 0], corners: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
  ];

  let vOff = 0;
  for (const f of faces) {
    for (let i = 0; i < 4; i++) {
      positions.push(cx + f.corners[i][0], cy + f.corners[i][1], cz + f.corners[i][2]);
      normals.push(f.n[0], f.n[1], f.n[2]);
      uvs.push(i & 1, i >> 1);
    }
    indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
    vOff += 4;
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

function createRocketFinsMesh(): MeshData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  function addQuad(
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
  ) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    const pts = [a, b, c, d];
    for (let i = 0; i < 4; i++) {
      positions.push(pts[i][0], pts[i][1], pts[i][2]);
      normals.push(nx, ny, nz);
      uvs.push(i & 1, i >> 1);
    }
    indices.push(vOffset, vOffset + 1, vOffset + 2, vOffset, vOffset + 2, vOffset + 3);
    vOffset += 4;
  }

  // 2 rear stabilizer fins along Z axis (perpendicular to side boosters on X axis!)
  for (const dir of [-1, 1]) {
    const tx = 0.022;
    const p0: [number, number, number] = [0, -0.58, dir * 0.34];
    const p1: [number, number, number] = [0, -1.22, dir * 0.88];
    const p2: [number, number, number] = [0, -1.52, dir * 0.82];
    const p3: [number, number, number] = [0, -1.32, dir * 0.32];

    const a0: [number, number, number] = [p0[0] + tx, p0[1], p0[2]];
    const a1: [number, number, number] = [p1[0] + tx, p1[1], p1[2]];
    const a2: [number, number, number] = [p2[0] + tx, p2[1], p2[2]];
    const a3: [number, number, number] = [p3[0] + tx, p3[1], p3[2]];

    const b0: [number, number, number] = [p0[0] - tx, p0[1], p0[2]];
    const b1: [number, number, number] = [p1[0] - tx, p1[1], p1[2]];
    const b2: [number, number, number] = [p2[0] - tx, p2[1], p2[2]];
    const b3: [number, number, number] = [p3[0] - tx, p3[1], p3[2]];

    addQuad(a0, a1, a2, a3);
    addQuad(b3, b2, b1, b0);
    addQuad(b0, b1, a1, a0);
    addQuad(b1, b2, a2, a1);
    addQuad(b2, b3, a3, a2);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

export interface RocketMeshes {
  hull: MeshData;
  accent: MeshData;
  darkTrim: MeshData;
  nozzle: MeshData;
  cockpit: MeshData;
  plume: MeshData;
}

/**
 * Photorealistic Triple-Core Aerospace Rocket MK-IV (Falcon Heavy / Saturn V proportions):
 * Local +Y is the exact nose/thrust axis (y = -1.78 nozzle bottom to y = +2.25 nose tip).
 * Physical horizontal struts connect both side boosters solidly to the central core.
 */
export function createRocketMeshes(): RocketMeshes {
  // Lower + upper ceramic white central core
  const coreLower = createLatheSegment([
    [0.32, -1.34],
    [0.36, -1.15],
    [0.36, 0.22],
    [0.36, 0.36],
  ], 36, 0, 0);

  const coreUpper = createLatheSegment([
    [0.36, 0.56],
    [0.38, 0.85],
    [0.38, 1.24],
    [0.35, 1.48],
  ], 36, 0, 0);

  // Twin side boosters at x = ±0.58 (solidly attached via upper & lower cross-struts)
  const boosterBodyProfile: [number, number][] = [
    [0.19, -1.36],
    [0.22, -1.18],
    [0.22, 0.28],
    [0.2, 0.44],
  ];
  const leftBooster = createLatheSegment(boosterBodyProfile, 26, -0.58, 0);
  const rightBooster = createLatheSegment(boosterBodyProfile, 26, 0.58, 0);

  // Aerodynamic Ogive Fairing + Side Booster Nose Cones (Cobalt Metallic)
  const mainFairing = createLatheSegment([
    [0.35, 1.48],
    [0.3, 1.72],
    [0.2, 1.98],
    [0.08, 2.15],
    [0.0, 2.26],
  ], 36, 0, 0);

  const boosterNoseProfile: [number, number][] = [
    [0.2, 0.44],
    [0.15, 0.64],
    [0.07, 0.8],
    [0.0, 0.89],
  ];
  const leftNose = createLatheSegment(boosterNoseProfile, 24, -0.58, 0);
  const rightNose = createLatheSegment(boosterNoseProfile, 24, 0.58, 0);

  // Dark Carbon-Fiber Interstage Ring + Structural Booster Cross-Struts + Grid Fins
  const interstage = createLatheSegment([
    [0.362, 0.36],
    [0.362, 0.56],
  ], 36, 0, 0);
  const strutTop = createBoxMesh(0, 0.22, 0, 0.54, 0.045, 0.055);
  const strutBot = createBoxMesh(0, -1.04, 0, 0.54, 0.05, 0.065);
  const gridFin1 = createBoxMesh(0.42, 0.48, 0, 0.11, 0.08, 0.015);
  const gridFin2 = createBoxMesh(-0.42, 0.48, 0, 0.11, 0.08, 0.015);
  const gridFin3 = createBoxMesh(0, 0.48, 0.42, 0.015, 0.08, 0.11);
  const gridFin4 = createBoxMesh(0, 0.48, -0.42, 0.015, 0.08, 0.11);

  // 3 Brushed Titanium Engine Bells
  const mainNozzle = createLatheSegment([
    [0.25, -1.78],
    [0.29, -1.68],
    [0.19, -1.44],
    [0.32, -1.34],
  ], 30, 0, 0);
  const sideNozzleProfile: [number, number][] = [
    [0.15, -1.66],
    [0.17, -1.58],
    [0.11, -1.44],
    [0.19, -1.36],
  ];
  const leftNozzle = createLatheSegment(sideNozzleProfile, 20, -0.58, 0);
  const rightNozzle = createLatheSegment(sideNozzleProfile, 20, 0.58, 0);

  // 3 Synchronized Volumetric Mach-Diamond Plasma Exhaust Cones
  const mainPlume = createLatheSegment([
    [0.01, -3.55],
    [0.13, -2.55],
    [0.22, -1.96],
    [0.24, -1.76],
  ], 22, 0, 0);
  const sidePlumeProfile: [number, number][] = [
    [0.01, -2.85],
    [0.08, -2.18],
    [0.13, -1.78],
    [0.14, -1.64],
  ];
  const leftPlume = createLatheSegment(sidePlumeProfile, 18, -0.58, 0);
  const rightPlume = createLatheSegment(sidePlumeProfile, 18, 0.58, 0);

  // Luminous Cyan Cockpit Porthole
  const cockpit = createSphereMesh(20, 20, 0.14);
  for (let i = 0; i < cockpit.positions.length; i += 3) {
    cockpit.positions[i + 1] += 1.05;
    cockpit.positions[i + 2] += 0.31;
  }

  return {
    hull: mergeMeshes([coreLower, coreUpper, leftBooster, rightBooster]),
    accent: mergeMeshes([mainFairing, leftNose, rightNose, createRocketFinsMesh()]),
    darkTrim: mergeMeshes([interstage, strutTop, strutBot, gridFin1, gridFin2, gridFin3, gridFin4]),
    nozzle: mergeMeshes([mainNozzle, leftNozzle, rightNozzle]),
    cockpit,
    plume: mergeMeshes([mainPlume, leftPlume, rightPlume]),
  };
}

export function createEllipseOrbitLine(
  a: number,
  b: number,
  tiltX: number,
  tiltZ: number,
  segments = 160,
): Float32Array {
  const pts: number[] = [];
  const cx = Math.cos(tiltX);
  const sx = Math.sin(tiltX);
  const cz = Math.cos(tiltZ);
  const sz = Math.sin(tiltZ);

  for (let i = 0; i <= segments; i++) {
    const th = (i / segments) * Math.PI * 2;
    const x0 = a * Math.cos(th);
    const z0 = b * Math.sin(th);
    const y1 = -z0 * sx;
    const z1 = z0 * cx;
    const x2 = x0 * cz - y1 * sz;
    const y2 = x0 * sz + y1 * cz;
    pts.push(x2, y2, z1);
  }
  return new Float32Array(pts);
}

export function createIcosahedronLines(radius = 1): Float32Array {
  const PHI = (1 + Math.sqrt(5)) / 2;
  const norm = Math.hypot(1, PHI);
  const s = radius / norm;
  const v: [number, number, number][] = [
    [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
    [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
    [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
  ].map(([x, y, z]) => [x * s, y * s, z * s]);

  const edges: [number, number][] = [
    [0, 1], [0, 5], [0, 7], [0, 10], [0, 11], [1, 5], [1, 7], [1, 8], [1, 9],
    [2, 3], [2, 4], [2, 6], [2, 10], [2, 11], [3, 4], [3, 6], [3, 8], [3, 9],
    [4, 5], [4, 9], [4, 11], [5, 9], [5, 11], [6, 7], [6, 8], [6, 10], [7, 8], [7, 10], [8, 9], [10, 11],
  ];

  const out: number[] = [];
  for (const [a, b] of edges) {
    out.push(v[a][0], v[a][1], v[a][2], v[b][0], v[b][1], v[b][2]);
  }
  return new Float32Array(out);
}
