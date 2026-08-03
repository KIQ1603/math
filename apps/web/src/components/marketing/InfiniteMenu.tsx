'use client';

import { mat4, quat, vec2, vec3 } from 'gl-matrix';
import { useEffect, useRef } from 'react';

/**
 * Ported as-is from landing.html's WebGL2 "infinite sphere menu": 42 discs sit
 * on the vertices of a subdivided icosahedron (uniform spacing over the whole
 * sphere), arcball drag with inertia, snap-to-front on release, active-item
 * label, tap to enlarge the SVG. This is a straight port of that IIFE into a
 * React effect — the math/shaders/render loop are untouched, only DOM access
 * moved from getElementById to refs and gl-matrix comes from the npm package
 * instead of the CDN script.
 */

const COLORS = { teal: '#0d8a7e', coral: '#e8663f', line: '#5f6b64' };

interface MenuItem {
  title: string;
  desc: string;
  svg: string;
}

const ITEMS: MenuItem[] = [
  {
    title: 'y = sin x',
    desc: 'Đồ thị hàm lượng giác',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="120" x2="220" y2="120" stroke="${COLORS.line}" stroke-width="2"/><line x1="120" y1="20" x2="120" y2="220" stroke="${COLORS.line}" stroke-width="2"/><path d="M20,120 C50,60 70,60 100,120 C130,180 150,180 180,120 C195,90 205,90 220,120" fill="none" stroke="${COLORS.teal}" stroke-width="5"/><text x="132" y="46" font-family="monospace" font-size="22" fill="${COLORS.coral}">sin x</text></svg>`,
  },
  {
    title: 'y = x²',
    desc: 'Parabol',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="200" x2="220" y2="200" stroke="${COLORS.line}" stroke-width="2"/><line x1="120" y1="20" x2="120" y2="220" stroke="${COLORS.line}" stroke-width="2"/><path d="M40,60 Q120,220 200,60" fill="none" stroke="${COLORS.coral}" stroke-width="5"/><text x="30" y="45" font-family="monospace" font-size="24" fill="${COLORS.teal}">y = x²</text></svg>`,
  },
  {
    title: 'x² + y² = r²',
    desc: 'Phương trình đường tròn',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><circle cx="120" cy="120" r="80" fill="none" stroke="${COLORS.teal}" stroke-width="5"/><line x1="120" y1="120" x2="200" y2="120" stroke="${COLORS.coral}" stroke-width="3"/><circle cx="120" cy="120" r="4" fill="${COLORS.line}"/><text x="34" y="220" font-family="monospace" font-size="20" fill="${COLORS.coral}">x²+y²=r²</text></svg>`,
  },
  {
    title: 'x = (−b ± √Δ) / 2a',
    desc: 'Công thức nghiệm bậc hai',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><text x="22" y="108" font-family="monospace" font-size="18" fill="${COLORS.teal}">-b &#177; &#8730;(b&#178;-4ac)</text><line x1="20" y1="122" x2="212" y2="122" stroke="${COLORS.coral}" stroke-width="3"/><text x="100" y="152" font-family="monospace" font-size="20" fill="${COLORS.coral}">2a</text></svg>`,
  },
  {
    title: 'a² + b² = c²',
    desc: 'Định lý Pythagore',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><polygon points="50,190 50,70 180,190" fill="none" stroke="${COLORS.teal}" stroke-width="5"/><text x="28" y="135" font-family="monospace" font-size="18" fill="${COLORS.coral}">a</text><text x="108" y="212" font-family="monospace" font-size="18" fill="${COLORS.coral}">b</text><text x="122" y="120" font-family="monospace" font-size="18" fill="${COLORS.coral}">c</text><text x="42" y="42" font-family="monospace" font-size="18" fill="${COLORS.teal}">a²+b²=c²</text></svg>`,
  },
  {
    title: 'Hình lập phương',
    desc: 'Khối đa diện đều',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><polygon points="60,85 160,85 160,185 60,185" fill="none" stroke="${COLORS.teal}" stroke-width="4"/><polygon points="90,55 190,55 190,155 90,155" fill="none" stroke="${COLORS.coral}" stroke-width="4"/><line x1="60" y1="85" x2="90" y2="55" stroke="${COLORS.line}" stroke-width="3"/><line x1="160" y1="85" x2="190" y2="55" stroke="${COLORS.line}" stroke-width="3"/><line x1="160" y1="185" x2="190" y2="155" stroke="${COLORS.line}" stroke-width="3"/><line x1="60" y1="185" x2="90" y2="155" stroke="${COLORS.line}" stroke-width="3"/></svg>`,
  },
  {
    title: 'Mặt cầu',
    desc: 'Hình học không gian',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><circle cx="120" cy="120" r="82" fill="none" stroke="${COLORS.teal}" stroke-width="4"/><ellipse cx="120" cy="120" rx="82" ry="26" fill="none" stroke="${COLORS.coral}" stroke-width="3"/><ellipse cx="120" cy="120" rx="26" ry="82" fill="none" stroke="${COLORS.coral}" stroke-width="3"/></svg>`,
  },
  {
    title: 'Hình chóp',
    desc: 'V = ⅓·B·h',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><polygon points="120,45 195,185 45,185" fill="none" stroke="${COLORS.teal}" stroke-width="4"/><line x1="120" y1="45" x2="120" y2="185" stroke="${COLORS.coral}" stroke-width="3" stroke-dasharray="6,5"/><line x1="120" y1="45" x2="155" y2="150" stroke="${COLORS.line}" stroke-width="3"/></svg>`,
  },
  {
    title: 'Đường tròn đơn vị',
    desc: 'Lượng giác',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="120" x2="220" y2="120" stroke="${COLORS.line}" stroke-width="2"/><line x1="120" y1="20" x2="120" y2="220" stroke="${COLORS.line}" stroke-width="2"/><circle cx="120" cy="120" r="72" fill="none" stroke="${COLORS.teal}" stroke-width="4"/><line x1="120" y1="120" x2="176" y2="68" stroke="${COLORS.coral}" stroke-width="4"/><path d="M146,120 A26,26 0 0 0 134,97" fill="none" stroke="${COLORS.coral}" stroke-width="3"/><text x="152" y="116" font-family="monospace" font-size="18" fill="${COLORS.coral}">&#952;</text></svg>`,
  },
  {
    title: 'dy/dx',
    desc: 'Đạo hàm và tiếp tuyến',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><path d="M30,190 C70,190 90,60 130,60 C170,60 190,140 210,140" fill="none" stroke="${COLORS.teal}" stroke-width="4"/><line x1="60" y1="180" x2="180" y2="70" stroke="${COLORS.coral}" stroke-width="4"/><text x="26" y="42" font-family="monospace" font-size="22" fill="${COLORS.coral}">dy/dx</text></svg>`,
  },
  {
    title: '∫ f(x) dx',
    desc: 'Tích phân và diện tích',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><path d="M40,180 C80,60 160,60 200,180 Z" fill="${COLORS.teal}" opacity="0.18"/><path d="M40,180 C80,60 160,60 200,180" fill="none" stroke="${COLORS.teal}" stroke-width="4"/><line x1="40" y1="180" x2="200" y2="180" stroke="${COLORS.line}" stroke-width="3"/><text x="66" y="55" font-family="monospace" font-size="24" fill="${COLORS.coral}">&#8747; f(x)dx</text></svg>`,
  },
  {
    title: 'Vectơ',
    desc: 'Hướng và độ lớn',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><line x1="30" y1="200" x2="220" y2="200" stroke="${COLORS.line}" stroke-width="2"/><line x1="30" y1="30" x2="30" y2="220" stroke="${COLORS.line}" stroke-width="2"/><line x1="30" y1="200" x2="175" y2="72" stroke="${COLORS.teal}" stroke-width="5"/><polygon points="180,66 158,76 170,92" fill="${COLORS.teal}"/><text x="188" y="66" font-family="monospace" font-size="22" fill="${COLORS.coral}">v</text></svg>`,
  },
  {
    title: 'Ma trận',
    desc: 'Bảng số chữ nhật',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><path d="M64,52 L48,52 L48,188 L64,188" fill="none" stroke="${COLORS.teal}" stroke-width="4"/><path d="M176,52 L192,52 L192,188 L176,188" fill="none" stroke="${COLORS.teal}" stroke-width="4"/><text x="82" y="105" font-family="monospace" font-size="26" fill="${COLORS.coral}">a b</text><text x="82" y="155" font-family="monospace" font-size="26" fill="${COLORS.coral}">c d</text></svg>`,
  },
  {
    title: 'Biểu đồ cột',
    desc: 'Thống kê và dữ liệu',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><line x1="30" y1="200" x2="220" y2="200" stroke="${COLORS.line}" stroke-width="3"/><rect x="50" y="140" width="28" height="60" fill="${COLORS.teal}"/><rect x="95" y="100" width="28" height="100" fill="${COLORS.coral}"/><rect x="140" y="60" width="28" height="140" fill="${COLORS.teal}"/><rect x="185" y="120" width="28" height="80" fill="${COLORS.coral}"/></svg>`,
  },
  {
    title: 'y = eˣ',
    desc: 'Hàm số mũ',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="200" x2="220" y2="200" stroke="${COLORS.line}" stroke-width="2"/><line x1="20" y1="20" x2="20" y2="220" stroke="${COLORS.line}" stroke-width="2"/><path d="M20,195 C60,195 90,180 120,140 C150,100 170,50 200,25" fill="none" stroke="${COLORS.teal}" stroke-width="5"/><text x="128" y="52" font-family="monospace" font-size="24" fill="${COLORS.coral}">e&#739;</text></svg>`,
  },
  {
    title: 'y = mx + b',
    desc: 'Hàm số bậc nhất',
    svg: `<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="120" x2="220" y2="120" stroke="${COLORS.line}" stroke-width="2"/><line x1="120" y1="20" x2="120" y2="220" stroke="${COLORS.line}" stroke-width="2"/><line x1="30" y1="190" x2="210" y2="40" stroke="${COLORS.coral}" stroke-width="5"/><circle cx="70" cy="157" r="6" fill="${COLORS.teal}"/><circle cx="120" cy="115" r="6" fill="${COLORS.teal}"/><circle cx="170" cy="73" r="6" fill="${COLORS.teal}"/><text x="128" y="42" font-family="monospace" font-size="20" fill="${COLORS.teal}">y=mx+b</text></svg>`,
  },
];

function svgToDataUrl(svg: string) {
  const withSize = svg.replace('<svg ', '<svg width="480" height="480" ');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(withSize);
}

const discVertShaderSource = `#version 300 es
uniform mat4 uWorldMatrix;
uniform mat4 uViewMatrix;
uniform mat4 uProjectionMatrix;
uniform vec4 uRotationAxisVelocity;
in vec3 aModelPosition;
in vec2 aModelUvs;
in mat4 aInstanceMatrix;
out vec2 vUvs;
out float vAlpha;
flat out int vInstanceId;
void main() {
  vec4 worldPosition = uWorldMatrix * aInstanceMatrix * vec4(aModelPosition, 1.);
  vec3 centerPos = (uWorldMatrix * aInstanceMatrix * vec4(0., 0., 0., 1.)).xyz;
  float radius = length(centerPos.xyz);
  if (gl_VertexID > 0) {
    vec3 rotationAxis = uRotationAxisVelocity.xyz;
    float rotationVelocity = min(.15, uRotationAxisVelocity.w * 15.);
    vec3 stretchDir = normalize(cross(centerPos, rotationAxis));
    vec3 relativeVertexPos = normalize(worldPosition.xyz - centerPos);
    float strength = dot(stretchDir, relativeVertexPos);
    float invAbsStrength = min(0., abs(strength) - 1.);
    strength = rotationVelocity * sign(strength) * abs(invAbsStrength * invAbsStrength * invAbsStrength + 1.);
    worldPosition.xyz += stretchDir * strength;
  }
  worldPosition.xyz = radius * normalize(worldPosition.xyz);
  gl_Position = uProjectionMatrix * uViewMatrix * worldPosition;
  vAlpha = smoothstep(0.5, 1., normalize(worldPosition.xyz).z) * .9 + .1;
  vUvs = aModelUvs;
  vInstanceId = gl_InstanceID;
}`;

const discFragShaderSource = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform int uItemCount;
uniform int uAtlasSize;
out vec4 outColor;
in vec2 vUvs;
in float vAlpha;
flat in int vInstanceId;
void main() {
  int itemIndex = vInstanceId % uItemCount;
  int cellsPerRow = uAtlasSize;
  int cellX = itemIndex % cellsPerRow;
  int cellY = itemIndex / cellsPerRow;
  vec2 cellSize = vec2(1.0) / vec2(float(cellsPerRow));
  vec2 cellOffset = vec2(float(cellX), float(cellY)) * cellSize;
  vec2 st = vec2(vUvs.x, 1.0 - vUvs.y);
  st = clamp(st, 0.0, 1.0);
  st = st * cellSize + cellOffset;
  vec4 c = texture(uTex, st);
  outColor = vec4(c.rgb * vAlpha, c.a * vAlpha);
}`;

interface GeometryVertex {
  position: vec3;
  normal: vec3;
  uv: vec2;
}
interface GeometryFace {
  a: number;
  b: number;
  c: number;
}

class Geometry {
  vertices: GeometryVertex[] = [];
  faces: GeometryFace[] = [];

  addVertex(...args: number[]) {
    for (let i = 0; i < args.length; i += 3) {
      this.vertices.push({
        position: vec3.fromValues(args[i], args[i + 1], args[i + 2]),
        normal: vec3.create(),
        uv: vec2.create(),
      });
    }
    return this;
  }
  addFace(...args: number[]) {
    for (let i = 0; i < args.length; i += 3) {
      this.faces.push({ a: args[i], b: args[i + 1], c: args[i + 2] });
    }
    return this;
  }
  getMidPoint(ndxA: number, ndxB: number, cache: Record<string, number>) {
    const key = ndxA < ndxB ? `k_${ndxB}_${ndxA}` : `k_${ndxA}_${ndxB}`;
    if (Object.prototype.hasOwnProperty.call(cache, key)) return cache[key];
    const a = this.vertices[ndxA].position;
    const b = this.vertices[ndxB].position;
    const ndx = this.vertices.length;
    cache[key] = ndx;
    this.addVertex((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5);
    return ndx;
  }
  subdivide(divisions = 1) {
    const cache: Record<string, number> = {};
    let f = this.faces;
    for (let div = 0; div < divisions; ++div) {
      const newFaces: GeometryFace[] = new Array(f.length * 4);
      f.forEach((face, ndx) => {
        const mAB = this.getMidPoint(face.a, face.b, cache);
        const mBC = this.getMidPoint(face.b, face.c, cache);
        const mCA = this.getMidPoint(face.c, face.a, cache);
        const i = ndx * 4;
        newFaces[i] = { a: face.a, b: mAB, c: mCA };
        newFaces[i + 1] = { a: face.b, b: mBC, c: mAB };
        newFaces[i + 2] = { a: face.c, b: mCA, c: mBC };
        newFaces[i + 3] = { a: mAB, b: mBC, c: mCA };
      });
      f = newFaces;
    }
    this.faces = f;
    return this;
  }
  spherize(radius: number) {
    this.vertices.forEach((v) => {
      vec3.normalize(v.normal, v.position);
      vec3.scale(v.position, v.normal, radius);
    });
    return this;
  }
  get data() {
    return {
      vertices: new Float32Array(this.vertices.flatMap((v) => Array.from(v.position))),
      indices: new Uint16Array(this.faces.flatMap((f) => [f.a, f.b, f.c])),
      uvs: new Float32Array(this.vertices.flatMap((v) => Array.from(v.uv))),
    };
  }
}

class IcosahedronGeometry extends Geometry {
  constructor() {
    super();
    const t = Math.sqrt(5) * 0.5 + 0.5;
    this.addVertex(
      -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0,
      0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t,
      t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1,
    ).addFace(
      0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11,
      1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
      3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
      4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
    );
  }
}

class DiscGeometry extends Geometry {
  constructor(steps = 4, radius: number) {
    super();
    steps = Math.max(4, steps);
    const alpha = (2 * Math.PI) / steps;
    this.addVertex(0, 0, 0);
    this.vertices[this.vertices.length - 1].uv[0] = 0.5;
    this.vertices[this.vertices.length - 1].uv[1] = 0.5;
    for (let i = 0; i < steps; ++i) {
      const x = Math.cos(alpha * i);
      const y = Math.sin(alpha * i);
      this.addVertex(radius * x, radius * y, 0);
      this.vertices[this.vertices.length - 1].uv[0] = x * 0.5 + 0.5;
      this.vertices[this.vertices.length - 1].uv[1] = y * 0.5 + 0.5;
      if (i > 0) this.addFace(0, i, i + 1);
    }
    this.addFace(0, steps, 1);
  }
}

function createShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  console.error(gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);
  return null;
}
function createProgram(
  gl: WebGL2RenderingContext,
  shaderSources: [string, string],
  attribLocations: Record<string, number>,
) {
  const program = gl.createProgram()!;
  [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((type, ndx) => {
    const shader = createShader(gl, type, shaderSources[ndx]);
    if (shader) gl.attachShader(program, shader);
  });
  for (const attrib in attribLocations) {
    gl.bindAttribLocation(program, attribLocations[attrib], attrib);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  console.error(gl.getProgramInfoLog(program));
  gl.deleteProgram(program);
  return null;
}
function makeVertexArray(
  gl: WebGL2RenderingContext,
  bufLocNumElmPairs: [WebGLBuffer, number, number][],
  indices?: ArrayLike<number>,
) {
  const va = gl.createVertexArray();
  gl.bindVertexArray(va);
  bufLocNumElmPairs.forEach(([buffer, loc, numElem]) => {
    if (loc === -1) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, numElem, gl.FLOAT, false, 0, 0);
  });
  if (indices) {
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  return va;
}
function makeBuffer(gl: WebGL2RenderingContext, sizeOrData: number | ArrayBufferView, usage: number) {
  const buf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, sizeOrData as never, usage);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  return buf;
}
function resizeCanvasToDisplaySize(cv: HTMLCanvasElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const displayWidth = Math.round(cv.clientWidth * dpr);
  const displayHeight = Math.round(cv.clientHeight * dpr);
  const needResize = cv.width !== displayWidth || cv.height !== displayHeight;
  if (needResize) {
    cv.width = displayWidth;
    cv.height = displayHeight;
  }
  return needResize;
}

class ArcballControl {
  canvas: HTMLCanvasElement;
  updateCallback: (deltaTime: number) => void;
  isPointerDown = false;
  orientation = quat.create();
  pointerRotation = quat.create();
  rotationVelocity = 0;
  rotationAxis = vec3.fromValues(1, 0, 0);
  snapDirection = vec3.fromValues(0, 0, -1);
  snapTargetDirection: vec3 | null = null;
  EPSILON = 0.1;
  IDENTITY_QUAT = quat.create();
  pointerPos = vec2.create();
  previousPointerPos = vec2.create();
  _rotationVelocity = 0;
  _combinedQuat = quat.create();

  constructor(cv: HTMLCanvasElement, updateCallback?: (deltaTime: number) => void) {
    this.canvas = cv;
    this.updateCallback = updateCallback || (() => {});

    cv.addEventListener('pointerdown', (e) => {
      vec2.set(this.pointerPos, e.clientX, e.clientY);
      vec2.copy(this.previousPointerPos, this.pointerPos);
      this.isPointerDown = true;
    });
    cv.addEventListener('pointerup', () => {
      this.isPointerDown = false;
    });
    cv.addEventListener('pointerleave', () => {
      this.isPointerDown = false;
    });
    cv.addEventListener('pointermove', (e) => {
      if (this.isPointerDown) vec2.set(this.pointerPos, e.clientX, e.clientY);
    });
    cv.style.touchAction = 'none';
  }

  update(deltaTime: number, targetFrameDuration = 16) {
    const timeScale = deltaTime / targetFrameDuration + 0.00001;
    let angleFactor = timeScale;
    const snapRotation = quat.create();

    if (this.isPointerDown) {
      const INTENSITY = 0.3 * timeScale;
      const ANGLE_AMPLIFICATION = 5 / timeScale;
      const midPointerPos = vec2.sub(vec2.create(), this.pointerPos, this.previousPointerPos);
      vec2.scale(midPointerPos, midPointerPos, INTENSITY);
      if (vec2.sqrLen(midPointerPos) > this.EPSILON) {
        vec2.add(midPointerPos, this.previousPointerPos, midPointerPos);
        const p = this.project(midPointerPos);
        const q = this.project(this.previousPointerPos);
        const a = vec3.normalize(vec3.create(), p);
        const b = vec3.normalize(vec3.create(), q);
        vec2.copy(this.previousPointerPos, midPointerPos);
        angleFactor *= ANGLE_AMPLIFICATION;
        this.quatFromVectors(a, b, this.pointerRotation, angleFactor);
      } else {
        quat.slerp(this.pointerRotation, this.pointerRotation, this.IDENTITY_QUAT, INTENSITY);
      }
    } else {
      const IDLE_INTENSITY = 0.1 * timeScale;
      quat.slerp(this.pointerRotation, this.pointerRotation, this.IDENTITY_QUAT, IDLE_INTENSITY);
      if (this.snapTargetDirection) {
        const SNAPPING_INTENSITY = 0.2;
        const sa = this.snapTargetDirection;
        const sb = this.snapDirection;
        const sqrDist = vec3.squaredDistance(sa, sb);
        const distanceFactor = Math.max(0.1, 1 - sqrDist * 10);
        angleFactor *= SNAPPING_INTENSITY * distanceFactor;
        this.quatFromVectors(sa, sb, snapRotation, angleFactor);
      }
    }

    const combinedQuat = quat.multiply(quat.create(), snapRotation, this.pointerRotation);
    this.orientation = quat.multiply(quat.create(), combinedQuat, this.orientation);
    quat.normalize(this.orientation, this.orientation);

    const RA_INTENSITY = 0.8 * timeScale;
    quat.slerp(this._combinedQuat, this._combinedQuat, combinedQuat, RA_INTENSITY);
    quat.normalize(this._combinedQuat, this._combinedQuat);

    const rad = Math.acos(Math.min(1, Math.max(-1, this._combinedQuat[3]))) * 2.0;
    const s = Math.sin(rad / 2.0);
    let rv = 0;
    if (s > 0.000001) {
      rv = rad / (2 * Math.PI);
      this.rotationAxis[0] = this._combinedQuat[0] / s;
      this.rotationAxis[1] = this._combinedQuat[1] / s;
      this.rotationAxis[2] = this._combinedQuat[2] / s;
    }

    const RV_INTENSITY = 0.5 * timeScale;
    this._rotationVelocity += (rv - this._rotationVelocity) * RV_INTENSITY;
    this.rotationVelocity = this._rotationVelocity / timeScale;

    this.updateCallback(deltaTime);
  }

  quatFromVectors(a: vec3, b: vec3, out: quat, angleFactor = 1) {
    const axis = vec3.cross(vec3.create(), a, b);
    vec3.normalize(axis, axis);
    const d = Math.max(-1, Math.min(1, vec3.dot(a, b)));
    const angle = Math.acos(d) * angleFactor;
    quat.setAxisAngle(out, axis, angle);
    return { q: out, axis, angle };
  }

  project(pos: vec2) {
    const r = 2;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const s = Math.max(w, h) - 1;
    const x = (2 * pos[0] - w - 1) / s;
    const y = (2 * pos[1] - h - 1) / s;
    let z = 0;
    const xySq = x * x + y * y;
    const rSq = r * r;
    if (xySq <= rSq / 2.0) z = Math.sqrt(rSq - xySq);
    else z = rSq / Math.sqrt(xySq);
    return vec3.fromValues(-x, y, z);
  }
}

const TARGET_FRAME_DURATION = 1000 / 60;
const SPHERE_RADIUS = 2;

export function InfiniteMenu() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const labelTitleRef = useRef<HTMLDivElement>(null);
  const labelDescRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const domeWrap = wrapRef.current;
    const domeScrim = scrimRef.current;
    const labelEl = labelRef.current;
    const labelTitle = labelTitleRef.current;
    const labelDesc = labelDescRef.current;
    if (!canvas || !domeWrap) return;

    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    if (!gl) return;

    let disposed = false;
    let rafId = 0;
    let enlargeEl: HTMLDivElement | null = null;

    const discProgram = createProgram(gl, [discVertShaderSource, discFragShaderSource], {
      aModelPosition: 0,
      aModelUvs: 2,
      aInstanceMatrix: 3,
    })!;
    const discLocations = {
      aModelPosition: gl.getAttribLocation(discProgram, 'aModelPosition'),
      aModelUvs: gl.getAttribLocation(discProgram, 'aModelUvs'),
      aInstanceMatrix: gl.getAttribLocation(discProgram, 'aInstanceMatrix'),
      uWorldMatrix: gl.getUniformLocation(discProgram, 'uWorldMatrix'),
      uViewMatrix: gl.getUniformLocation(discProgram, 'uViewMatrix'),
      uProjectionMatrix: gl.getUniformLocation(discProgram, 'uProjectionMatrix'),
      uRotationAxisVelocity: gl.getUniformLocation(discProgram, 'uRotationAxisVelocity'),
      uTex: gl.getUniformLocation(discProgram, 'uTex'),
      uItemCount: gl.getUniformLocation(discProgram, 'uItemCount'),
      uAtlasSize: gl.getUniformLocation(discProgram, 'uAtlasSize'),
    };

    const discGeo = new DiscGeometry(56, 1);
    const discBuffers = discGeo.data;
    const discVAO = makeVertexArray(
      gl,
      [
        [makeBuffer(gl, discBuffers.vertices, gl.STATIC_DRAW), discLocations.aModelPosition, 3],
        [makeBuffer(gl, discBuffers.uvs, gl.STATIC_DRAW), discLocations.aModelUvs, 2],
      ],
      discBuffers.indices,
    );

    const icoGeo = new IcosahedronGeometry();
    icoGeo.subdivide(1).spherize(SPHERE_RADIUS);
    const instancePositions = icoGeo.vertices.map((v) => v.position);
    const DISC_INSTANCE_COUNT = icoGeo.vertices.length;

    const discInstances = {
      matricesArray: new Float32Array(DISC_INSTANCE_COUNT * 16),
      matrices: [] as Float32Array[],
      buffer: gl.createBuffer()!,
    };
    for (let i = 0; i < DISC_INSTANCE_COUNT; ++i) {
      const instanceMatrixArray = new Float32Array(discInstances.matricesArray.buffer, i * 16 * 4, 16);
      instanceMatrixArray.set(mat4.create());
      discInstances.matrices.push(instanceMatrixArray);
    }
    gl.bindVertexArray(discVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, discInstances.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, discInstances.matricesArray.byteLength, gl.DYNAMIC_DRAW);
    const bytesPerMatrix = 16 * 4;
    for (let j = 0; j < 4; ++j) {
      const loc = discLocations.aInstanceMatrix + j;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, bytesPerMatrix, j * 4 * 4);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindVertexArray(null);

    const worldMatrix = mat4.create();

    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const atlasSize = Math.ceil(Math.sqrt(ITEMS.length));
    let loadedImages: HTMLImageElement[] | null = null;
    function buildAtlas() {
      if (!loadedImages || !gl) return;
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      const cellBg = dark ? '#15221d' : '#ffffff';
      const cellSize = 512;
      const atlasCanvas = document.createElement('canvas');
      atlasCanvas.width = atlasSize * cellSize;
      atlasCanvas.height = atlasSize * cellSize;
      const actx = atlasCanvas.getContext('2d')!;
      actx.fillStyle = cellBg;
      actx.fillRect(0, 0, atlasCanvas.width, atlasCanvas.height);
      loadedImages.forEach((img, i) => {
        const x = (i % atlasSize) * cellSize;
        const y = Math.floor(i / atlasSize) * cellSize;
        const pad = 56;
        actx.drawImage(img, x + pad, y + pad, cellSize - pad * 2, cellSize - pad * 2);
      });
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    Promise.all(
      ITEMS.map(
        (item) =>
          new Promise<HTMLImageElement>((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(img);
            img.src = svgToDataUrl(item.svg);
          }),
      ),
    ).then((images) => {
      if (disposed) return;
      loadedImages = images;
      buildAtlas();
    });
    const themeObserver = new MutationObserver(buildAtlas);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const menu = {
      time: 0,
      frames: 0,
      camera: {
        matrix: mat4.create(),
        near: 0.1,
        far: 40,
        fov: Math.PI / 4,
        aspect: 1,
        position: vec3.fromValues(0, 0, 3),
        up: vec3.fromValues(0, 1, 0),
        matrices: { view: mat4.create(), projection: mat4.create() },
      },
      smoothRotationVelocity: 0,
      movementActive: false,
      activeIndex: -1,
    };

    function updateCameraMatrix() {
      mat4.targetTo(menu.camera.matrix, menu.camera.position, [0, 0, 0], menu.camera.up);
      mat4.invert(menu.camera.matrices.view, menu.camera.matrix);
    }
    function updateProjectionMatrix() {
      if (!canvas) return;
      menu.camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      const height = SPHERE_RADIUS * 0.35;
      const distance = menu.camera.position[2];
      if (menu.camera.aspect > 1) menu.camera.fov = 2 * Math.atan(height / distance);
      else menu.camera.fov = 2 * Math.atan(height / menu.camera.aspect / distance);
      mat4.perspective(
        menu.camera.matrices.projection,
        menu.camera.fov,
        menu.camera.aspect,
        menu.camera.near,
        menu.camera.far,
      );
    }

    function findNearestVertexIndex() {
      const n = control.snapDirection;
      const inversOrientation = quat.conjugate(quat.create(), control.orientation);
      const nt = vec3.transformQuat(vec3.create(), n, inversOrientation);
      let maxD = -1;
      let nearest = 0;
      for (let i = 0; i < instancePositions.length; ++i) {
        const d = vec3.dot(nt, instancePositions[i]);
        if (d > maxD) {
          maxD = d;
          nearest = i;
        }
      }
      return nearest;
    }
    function getVertexWorldPosition(index: number) {
      return vec3.transformQuat(vec3.create(), instancePositions[index], control.orientation);
    }

    function onActiveItemChange(itemIndex: number) {
      if (menu.activeIndex === itemIndex) return;
      menu.activeIndex = itemIndex;
      const item = ITEMS[itemIndex];
      if (labelTitle) labelTitle.textContent = item.title;
      if (labelDesc) labelDesc.textContent = item.desc;
    }
    function onMovementChange(isMoving: boolean) {
      if (labelEl) {
        labelEl.classList.toggle('moving', isMoving);
        labelEl.classList.toggle('idle', !isMoving);
      }
    }

    const control = new ArcballControl(canvas, (deltaTime) => {
      const timeScale = deltaTime / TARGET_FRAME_DURATION + 0.0001;
      let damping = 5 / timeScale;
      let cameraTargetZ = 3;

      const isMoving = control.isPointerDown || Math.abs(menu.smoothRotationVelocity) > 0.01;
      if (isMoving !== menu.movementActive) {
        menu.movementActive = isMoving;
        onMovementChange(isMoving);
      }

      if (!control.isPointerDown) {
        const nearestVertexIndex = findNearestVertexIndex();
        onActiveItemChange(nearestVertexIndex % ITEMS.length);
        control.snapTargetDirection = vec3.normalize(vec3.create(), getVertexWorldPosition(nearestVertexIndex));
      } else {
        cameraTargetZ += control.rotationVelocity * 80 + 2.5;
        damping = 7 / timeScale;
      }

      menu.camera.position[2] += (cameraTargetZ - menu.camera.position[2]) / damping;
      updateCameraMatrix();
    });

    function animate(deltaTime: number) {
      control.update(deltaTime, TARGET_FRAME_DURATION);

      const scale = 0.25;
      const SCALE_INTENSITY = 0.6;
      instancePositions.forEach((p0, ndx) => {
        const p = vec3.transformQuat(vec3.create(), p0, control.orientation);
        const s = (Math.abs(p[2]) / SPHERE_RADIUS) * SCALE_INTENSITY + (1 - SCALE_INTENSITY);
        const finalScale = s * scale;
        const matrix = mat4.create();
        mat4.multiply(matrix, matrix, mat4.fromTranslation(mat4.create(), vec3.negate(vec3.create(), p)));
        mat4.multiply(matrix, matrix, mat4.targetTo(mat4.create(), [0, 0, 0], p, [0, 1, 0]));
        mat4.multiply(matrix, matrix, mat4.fromScaling(mat4.create(), [finalScale, finalScale, finalScale]));
        mat4.multiply(matrix, matrix, mat4.fromTranslation(mat4.create(), [0, 0, -SPHERE_RADIUS]));
        mat4.copy(discInstances.matrices[ndx], matrix);
      });

      gl!.bindBuffer(gl!.ARRAY_BUFFER, discInstances.buffer);
      gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, discInstances.matricesArray);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, null);

      menu.smoothRotationVelocity = control.rotationVelocity;
    }

    function render() {
      if (!gl) return;
      gl.useProgram(discProgram);
      gl.enable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.uniformMatrix4fv(discLocations.uWorldMatrix, false, worldMatrix);
      gl.uniformMatrix4fv(discLocations.uViewMatrix, false, menu.camera.matrices.view);
      gl.uniformMatrix4fv(discLocations.uProjectionMatrix, false, menu.camera.matrices.projection);
      gl.uniform4f(
        discLocations.uRotationAxisVelocity,
        control.rotationAxis[0],
        control.rotationAxis[1],
        control.rotationAxis[2],
        menu.smoothRotationVelocity * 1.1,
      );
      gl.uniform1i(discLocations.uItemCount, ITEMS.length);
      gl.uniform1i(discLocations.uAtlasSize, atlasSize);
      gl.uniform1i(discLocations.uTex, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);

      gl.bindVertexArray(discVAO);
      gl.drawElementsInstanced(gl.TRIANGLES, discBuffers.indices.length, gl.UNSIGNED_SHORT, 0, DISC_INSTANCE_COUNT);
    }

    function resize() {
      if (!canvas || !gl) return;
      const needsResize = resizeCanvasToDisplaySize(canvas);
      if (needsResize) gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      updateProjectionMatrix();
    }

    function run(time: number) {
      const deltaTime = Math.min(32, time - menu.time);
      menu.time = time;
      menu.frames += deltaTime / TARGET_FRAME_DURATION;
      animate(deltaTime);
      render();
      rafId = requestAnimationFrame(run);
    }

    updateCameraMatrix();
    updateProjectionMatrix();
    resize();
    window.addEventListener('resize', resize);
    const wrapResizeObserver = new ResizeObserver(resize);
    wrapResizeObserver.observe(domeWrap);
    rafId = requestAnimationFrame(run);

    let tapStart: { x: number; y: number; t: number } | null = null;
    function onPointerDown(e: PointerEvent) {
      tapStart = { x: e.clientX, y: e.clientY, t: performance.now() };
    }
    function onPointerUp(e: PointerEvent) {
      if (!tapStart) return;
      const dx = e.clientX - tapStart.x;
      const dy = e.clientY - tapStart.y;
      const quick = performance.now() - tapStart.t < 350;
      tapStart = null;
      if (dx * dx + dy * dy > 36 || !quick || enlargeEl) return;
      openEnlarge();
    }
    function openEnlarge() {
      if (menu.activeIndex < 0 || !domeScrim) return;
      const item = ITEMS[menu.activeIndex];
      const size = Math.min(window.innerWidth * 0.82, window.innerHeight * 0.78, 520);
      enlargeEl = document.createElement('div');
      enlargeEl.className = 'dome-enlarge';
      enlargeEl.innerHTML = item.svg;
      enlargeEl.style.left = (window.innerWidth - size) / 2 + 'px';
      enlargeEl.style.top = (window.innerHeight - size) / 2 + 'px';
      enlargeEl.style.width = size + 'px';
      enlargeEl.style.height = size + 'px';
      enlargeEl.style.opacity = '0';
      enlargeEl.style.transform = 'scale(.6)';
      enlargeEl.style.transition = 'opacity .3s ease, transform .3s cubic-bezier(.2,.8,.2,1)';
      document.body.appendChild(enlargeEl);
      domeScrim.classList.add('visible');
      document.body.style.overflow = 'hidden';
      requestAnimationFrame(() => {
        if (!enlargeEl) return;
        enlargeEl.style.opacity = '1';
        enlargeEl.style.transform = 'scale(1)';
      });
    }
    function closeEnlarge() {
      if (!enlargeEl || !domeScrim) return;
      const el = enlargeEl;
      enlargeEl = null;
      el.style.opacity = '0';
      el.style.transform = 'scale(.6)';
      domeScrim.classList.remove('visible');
      setTimeout(() => {
        el.remove();
        document.body.style.overflow = '';
      }, 300);
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    domeScrim?.addEventListener('click', closeEnlarge);
    function onKeydown(e: KeyboardEvent) {
      if (e.key === 'Escape') closeEnlarge();
    }
    window.addEventListener('keydown', onKeydown);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeydown);
      wrapResizeObserver.disconnect();
      themeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      domeScrim?.removeEventListener('click', closeEnlarge);
      enlargeEl?.remove();
      document.body.style.overflow = '';
    };
  }, []);

  return (
    <div className="dome-wrap" ref={wrapRef} id="domeWrap">
      <canvas id="domeMenu" ref={canvasRef} />
      <div className="dome-label idle" ref={labelRef}>
        <div className="t" ref={labelTitleRef} />
        <div className="d" ref={labelDescRef} />
      </div>
      <div id="domeScrim" className="dome-scrim" ref={scrimRef} />
    </div>
  );
}
