'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buildLaunchComplex } from './three/buildLaunchComplex';
import { buildRocket3D } from './three/buildRocket3D';
import {
  createCloudPuffTexture,
  createDawnEnvMap,
  createEarthTextures,
  createGlowFlareTexture,
} from './three/textures';

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function smoothstep(e0: number, e1: number, x: number) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/**
 * True parabolic Gravity-Turn 3D trajectory r(p):
 * - p = 0.00..0.11: Strictly vertical liftoff clearing the launch tower (pitch = 90°)
 * - p = 0.11..0.60: Graceful aerodynamic pitchover through the cloud deck (pitch 90° -> 26°)
 * - p = 0.60..1.00: Sweeping horizontal orbital arc across the curved Earth limb (pitch -> ~5°)
 */
function getRocketWorldPos(p: number, out = new THREE.Vector3()): THREE.Vector3 {
  const cp = clamp01(p);
  // Rapid vertical climb that smoothly flattens into orbital altitude (y ≈ 265)
  const y = 3.25 + 262 * (1 - Math.pow(1 - cp, 2.25));

  // Zero lateral motion on pad/tower clear, then accelerating downrange gravity turn
  const turn = smoothstep(0.09, 1.0, cp);
  const x = 335 * Math.pow(turn, 2.1);
  const z = -68 * Math.pow(turn, 2.0);

  return out.set(x, y, z);
}

/**
 * Exact unit velocity tangent dr/dp via central finite difference so rocket nose
 * aligns mathematically with its true 3D flight velocity vector at every frame.
 */
function getRocketVelocityDir(p: number, out = new THREE.Vector3()): THREE.Vector3 {
  if (p < 0.015) {
    return out.set(0, 1, 0);
  }
  const eps = 0.004;
  const a = getRocketWorldPos(Math.max(0, p - eps), new THREE.Vector3());
  const b = getRocketWorldPos(Math.min(1, p + eps), new THREE.Vector3());
  return out.subVectors(b, a).normalize();
}

// ============================================================================
// CUSTOM CINEMA GLSL SHADERS
// ============================================================================

const SKY_DOME_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_DOME_FRAG = `
  uniform float uProgress;
  uniform vec3 uSunDir;
  varying vec3 vDir;

  void main() {
    float y = clamp(vDir.y, -0.35, 1.0);
    float h = clamp(vDir.y, 0.0, 1.0);

    // Stage 0: Crisp Clear Coastal Morning Sky (rich azure, never washed-out white)
    vec3 dawnZenith = vec3(0.035, 0.145, 0.42);
    vec3 dawnMid    = vec3(0.14, 0.39, 0.74);
    vec3 dawnHoriz  = vec3(0.46, 0.70, 0.90);
    vec3 dawnSky = mix(dawnHoriz, dawnMid, smoothstep(0.0, 0.28, h));
    dawnSky = mix(dawnSky, dawnZenith, smoothstep(0.24, 0.86, h));

    // Stage 1: Rich High-Altitude Royal Cobalt Sky (dramatic depth above the clouds!)
    vec3 azZenith = vec3(0.012, 0.055, 0.22);
    vec3 azHoriz  = vec3(0.14, 0.38, 0.72);
    vec3 azureSky = mix(azHoriz, azZenith, pow(h, 0.42));

    // Stage 2: Deep Stratosphere Indigo-Obsidian
    vec3 strZenith = vec3(0.006, 0.015, 0.055);
    vec3 strHoriz  = vec3(0.045, 0.16, 0.46);
    vec3 stratSky  = mix(strHoriz, strZenith, pow(h, 0.36));

    // Stage 3: Deep Space Obsidian (#02050d)
    vec3 spaceCol = vec3(0.008, 0.016, 0.042);

    float t1 = smoothstep(0.10, 0.32, uProgress);
    float t2 = smoothstep(0.32, 0.58, uProgress);
    float t3 = smoothstep(0.56, 0.82, uProgress);

    vec3 col = mix(dawnSky, azureSky, t1);
    col = mix(col, stratSky, t2);
    col = mix(col, spaceCol, t3);

    if (y < 0.0) {
      vec3 belowCol = mix(vec3(0.04, 0.12, 0.28), spaceCol, t1);
      col = mix(col, belowCol, smoothstep(0.0, -0.22, y));
    }

    // Subtle Milky Way nebula glow in stratosphere & space
    float mwBand = exp(-pow((vDir.y * 0.68 + vDir.x * 0.58 - 0.22) * 3.6, 2.0));
    col += vec3(0.05, 0.085, 0.18) * mwBand * t2;

    // Crisp localized Sun disc (reduced broad haze so sky stays deep sapphire!)
    float sunDot = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
    float sunDisc = smoothstep(0.9988, 0.9997, sunDot);
    float sunGlow = pow(sunDot, 36.0) * mix(0.42, 0.18, t3);
    float sunWide = pow(sunDot, 8.0) * (1.0 - t1) * 0.12;

    vec3 sunTint = mix(vec3(1.0, 0.92, 0.78), vec3(1.0, 0.97, 0.92), t2);
    col += sunTint * (sunGlow + sunWide);
    col += vec3(1.0, 0.99, 0.94) * sunDisc * 2.1;

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Sculpted 3D Volumetric Contrail & Space Ion-Trail Tube Shader
const CONTRAIL_VERT = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const CONTRAIL_FRAG = `
  uniform float uTime;
  uniform float uThrottle;
  uniform float uVacuum;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  void main() {
    if (uThrottle <= 0.02) discard;
    // vUv.x = 0 right behind engine nozzles -> 1 at distant tail
    float t = clamp(vUv.x, 0.0, 1.0);
    vec3 V = normalize(vViewPos);
    vec3 N = normalize(vNormal);

    float coreSoft = pow(abs(dot(N, V)), 0.85);

    // Multi-frequency billowing turbulence along the contrail ribbon
    float billow = 0.72
      + 0.18 * sin(t * 48.0 - uTime * 11.0 + vUv.y * 12.566)
      + 0.12 * cos(t * 92.0 - uTime * 19.0 - vUv.y * 18.85);

    // Directional top-sun shading on the dense atmospheric smoke plume
    float sunLit = 0.55 + 0.45 * clamp(N.y * 0.7 + N.x * 0.4, -1.0, 1.0);

    // Near nozzles: incandescent fire-lit amber -> thick sunlit white smoke -> soft azure shadow
    vec3 fireTint = vec3(1.0, 0.78, 0.42);
    vec3 smokeTop = vec3(1.0, 0.97, 0.94);
    vec3 smokeShadow = vec3(0.62, 0.74, 0.90);
    vec3 atmCol = mix(smokeShadow, smokeTop, sunLit);
    atmCol = mix(fireTint * 1.4, atmCol, smoothstep(0.0, 0.22, t));

    // In space vacuum: delicate twilight jellyfish cyan-violet ion wake
    vec3 vacCol = mix(vec3(0.65, 0.92, 1.0), vec3(0.45, 0.34, 0.96), smoothstep(0.0, 0.75, t));
    vec3 col = mix(atmCol, vacCol, uVacuum);

    float fadeHead = smoothstep(0.0, 0.04, t);
    float fadeTail = pow(1.0 - t, 1.55);
    float density = mix(0.68, 0.22, uVacuum);
    float alpha = coreSoft * billow * fadeHead * fadeTail * uThrottle * density;

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
  }
`;

// Volumetric Sun-Shaded 3D Cloud Billboard Shader (sunlit golden top, cool slate belly, wispy edges!)
const CLOUD_VERT = `
  varying vec2 vUv;
  varying float vWarmth;
  attribute float aWarmth;
  void main() {
    vUv = uv;
    vWarmth = aWarmth;
    // True camera-facing billboard in view space preserving instance/mesh scale
    vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mvCenter.xy += position.xy;
    gl_Position = projectionMatrix * mvCenter;
  }
`;

const CLOUD_FRAG = `
  uniform sampler2D uMap;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vWarmth;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.02) discard;

    // 3D volumetric vertical illumination gradient: bright sunlit tops vs cool shaded bellies
    float topGrad = smoothstep(0.12, 0.88, vUv.y);
    vec3 warmTop = vec3(1.0, 0.94, 0.86);
    vec3 crispTop = vec3(0.99, 1.0, 1.0);
    vec3 topCol = mix(crispTop, warmTop, vWarmth);

    vec3 warmBelly = vec3(0.66, 0.66, 0.78);
    vec3 coolBelly = vec3(0.56, 0.70, 0.88);
    vec3 bellyCol = mix(coolBelly, warmBelly, vWarmth);

    // Subtle sunlit silver-lining rim around upper right edge
    float rimGlow = smoothstep(0.45, 0.95, vUv.x) * topGrad * (1.0 - tex.a * 0.5);
    vec3 col = mix(bellyCol, topCol, topGrad) + vec3(1.0, 0.92, 0.80) * rimGlow * 0.22;

    gl_FragColor = vec4(col, tex.a * uOpacity);
  }
`;

// Photorealistic Day/Night 3D Earth Surface Shader (with ocean sunglint & glowing city lights!)
const EARTH_SURFACE_VERT = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const EARTH_SURFACE_FRAG = `
  uniform sampler2D uDayMap;
  uniform sampler2D uNightMap;
  uniform vec3 uSunDir;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    float ndl = dot(N, L);
    float dayMix = smoothstep(-0.18, 0.28, ndl);
    float nightMix = smoothstep(0.12, -0.25, ndl);

    vec3 dayTex = texture2D(uDayMap, vUv).rgb;
    vec3 nightTex = texture2D(uNightMap, vUv).rgb;

    // Ocean specular sunglint on sunlit water pixels (bluer than green landmasses)
    float isOcean = smoothstep(0.02, 0.22, dayTex.b - dayTex.g);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 48.0) * isOcean * max(ndl, 0.0);

    vec3 litDay = dayTex * (0.14 + max(ndl, 0.0) * 1.15) + vec3(1.0, 0.9, 0.74) * spec * 0.75;
    vec3 litNight = dayTex * 0.045 + nightTex * 1.45;

    // Warm twilight amber scattering right along the day/night terminator
    float terminator = exp(-pow((ndl - 0.02) * 7.5, 2.0));
    vec3 col = mix(litNight, litDay, dayMix) + vec3(0.85, 0.42, 0.22) * terminator * 0.16;

    // Subtle atmospheric Rayleigh blue haze hugging the outer horizon edge
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
    col += vec3(0.24, 0.62, 1.0) * fresnel * (0.2 + dayMix * 0.65);

    gl_FragColor = vec4(col, uOpacity);
  }
`;

const EARTH_ATMO_VERT = `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const EARTH_ATMO_FRAG = `
  uniform vec3 uSunDir;
  uniform float uOpacity;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vNormal);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
    float sunLit = smoothstep(-0.24, 0.52, dot(N, normalize(uSunDir)));
    vec3 rayleigh = mix(vec3(0.10, 0.46, 0.98), vec3(0.62, 0.92, 1.0), fresnel);
    float alpha = fresnel * (0.26 + sunLit * 1.05) * uOpacity;
    gl_FragColor = vec4(rayleigh * 1.55, clamp(alpha, 0.0, 1.0));
  }
`;

const FLIGHT_STAGES: { id: string; range: [number, number] }[] = [
  { id: '01', range: [0, 0.22] },
  { id: '02', range: [0.22, 0.56] },
  { id: '03', range: [0.56, 0.78] },
  { id: '04', range: [0.78, 1.01] },
];

interface SteamParticle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  baseScale: number;
  growRate: number;
  maxAlpha: number;
  active: boolean;
}

export function HeroSpaceLaunchStage() {
  const sectionRef = useRef<HTMLElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);

  const [progress, setProgress] = useState(0);

  const progressRef = useRef(0);
  const smoothProgressRef = useRef(0);
  const mouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const updateScroll = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const p = clamp01(-rect.top / scrollable);
      progressRef.current = p;
      setProgress(p);
    };

    const onMouseMove = (e: MouseEvent) => {
      mouseRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll);
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, []);

  // =========================================================================
  // THREE.JS CINEMA-GRADE 3D PBR EARTH-TO-SPACE LAUNCH ENGINE
  // =========================================================================
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const envMap = createDawnEnvMap(renderer);
    scene.environment = envMap;

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      4000,
    );

    const sunDir = new THREE.Vector3(0.58, 0.38, 0.65).normalize();

    // --- 1. Calibrated 3/4 Morning Sunlight Rig (crisp sculptural shadows, ZERO overexposed white!) ---
    const sunLight = new THREE.DirectionalLight(0xfff4e2, 2.35);
    sunLight.position.set(70, 52, 68);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 260;
    sunLight.shadow.camera.left = -40;
    sunLight.shadow.camera.right = 40;
    sunLight.shadow.camera.top = 40;
    sunLight.shadow.camera.bottom = -20;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const hemiLight = new THREE.HemisphereLight(0x8bb8e8, 0x1e2c42, 0.62);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x6eb8f5, 0.52);
    rimLight.position.set(-65, 38, -55);
    scene.add(rimLight);

    // --- 2. 3D Sky Dome Shader ---
    const skyGeo = new THREE.SphereGeometry(2400, 40, 28);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uSunDir: { value: sunDir.clone() },
      },
      vertexShader: SKY_DOME_VERT,
      fragmentShader: SKY_DOME_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // --- 3. Detailed Coastal Launch Complex ---
    const launchComplex = buildLaunchComplex();
    scene.add(launchComplex.group);

    // --- 4. Detailed PBR 3D Triple-Core Rocket ---
    const rocket = buildRocket3D();
    rocket.root.scale.setScalar(0.84);
    rocket.root.position.set(0, 3.25, 0);
    scene.add(rocket.root);

    // --- 5. Dynamic Sculpted 3D Volumetric Exhaust Contrail Tube ---
    const TRAIL_SEGS = 52;
    const TRAIL_RADIAL = 10;
    const trailVertCount = (TRAIL_SEGS + 1) * (TRAIL_RADIAL + 1);
    const trailPositions = new Float32Array(trailVertCount * 3);
    const trailNormals = new Float32Array(trailVertCount * 3);
    const trailUvs = new Float32Array(trailVertCount * 2);
    const trailIndices: number[] = [];

    for (let i = 0; i <= TRAIL_SEGS; i++) {
      for (let j = 0; j <= TRAIL_RADIAL; j++) {
        const idx = i * (TRAIL_RADIAL + 1) + j;
        trailUvs[idx * 2] = i / TRAIL_SEGS;
        trailUvs[idx * 2 + 1] = j / TRAIL_RADIAL;
      }
    }
    for (let i = 0; i < TRAIL_SEGS; i++) {
      for (let j = 0; j < TRAIL_RADIAL; j++) {
        const a = i * (TRAIL_RADIAL + 1) + j;
        const b = (i + 1) * (TRAIL_RADIAL + 1) + j;
        const c = (i + 1) * (TRAIL_RADIAL + 1) + (j + 1);
        const d = i * (TRAIL_RADIAL + 1) + (j + 1);
        trailIndices.push(a, b, d, b, c, d);
      }
    }

    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeo.setAttribute('normal', new THREE.BufferAttribute(trailNormals, 3));
    trailGeo.setAttribute('uv', new THREE.BufferAttribute(trailUvs, 2));
    trailGeo.setIndex(trailIndices);

    const trailMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uThrottle: { value: 0 },
        uVacuum: { value: 0 },
      },
      vertexShader: CONTRAIL_VERT,
      fragmentShader: CONTRAIL_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const trailMesh = new THREE.Mesh(trailGeo, trailMat);
    trailMesh.frustumCulled = false;
    scene.add(trailMesh);

    // --- 6. Sculpted Sun-Shaded 3D Cloud Blanket (bridging coastal bay -> curved Earth cleanly!) ---
    const cloudTex = createCloudPuffTexture();
    const flareTex = createGlowFlareTexture();
    const cloudGroup = new THREE.Group();
    scene.add(cloudGroup);

    const seeded = (n: number) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const cloudMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: cloudTex },
        uOpacity: { value: 0.72 },
      },
      vertexShader: CLOUD_VERT,
      fragmentShader: CLOUD_FRAG,
      transparent: true,
      depthWrite: false,
    });

    const cloudGeometries: THREE.BufferGeometry[] = [];
    const cloudEntries: { mesh: THREE.Mesh; drift: number }[] = [];

    const CLOUD_COUNT = 165;
    for (let i = 0; i < CLOUD_COUNT; i++) {
      // Sculpted lower cloud blanket concentrated cleanly across p = 0.14..0.38
      const isDeck = i < 105;
      const bandP = isDeck
        ? lerp(0.14, 0.27, seeded(i * 3.1))
        : lerp(0.24, 0.40, seeded(i * 3.7));
      const corridor = getRocketWorldPos(bandP, new THREE.Vector3());

      const spreadX = (seeded(i * 5.3) - 0.5) * (isDeck ? 240 : 175);
      const spreadY = isDeck
        ? (seeded(i * 7.1) - 0.5) * 14
        : (seeded(i * 7.9) - 0.5) * 20;
      const spreadZ = (seeded(i * 9.7) - 0.5) * (isDeck ? 190 : 135);

      const scale = isDeck
        ? 22 + seeded(i * 11.3) * 36
        : 16 + seeded(i * 12.1) * 26;
      const planeGeo = new THREE.PlaneGeometry(scale * 1.6, scale * 0.72);
      const warmth = 1 - smoothstep(0.14, 0.36, bandP);
      planeGeo.setAttribute(
        'aWarmth',
        new THREE.BufferAttribute(new Float32Array([warmth, warmth, warmth, warmth]), 1),
      );
      cloudGeometries.push(planeGeo);

      const mesh = new THREE.Mesh(planeGeo, cloudMat);
      mesh.position.set(corridor.x + spreadX, corridor.y + spreadY, corridor.z + spreadZ);
      cloudGroup.add(mesh);
      cloudEntries.push({
        mesh,
        drift: (seeded(i * 17.3) - 0.5) * 0.75,
      });
    }

    // --- 8. Dense Glowing Launchpad Flame-Trench Steam Pool (110 sprites) ---
    const steamPool: SteamParticle[] = [];
    const STEAM_COUNT = 110;
    const steamGroup = new THREE.Group();
    scene.add(steamGroup);

    for (let i = 0; i < STEAM_COUNT; i++) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      steamGroup.add(sp);
      steamPool.push({
        sprite: sp,
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 1,
        baseScale: 3.5,
        growRate: 4,
        maxAlpha: 0.72,
        active: false,
      });
    }
    let steamCursor = 0;

    const spawnSteam = (
      pos: THREE.Vector3,
      vel: THREE.Vector3,
      scale: number,
      grow: number,
      maxAge: number,
      tintHex: number,
      maxAlpha: number,
    ) => {
      const p = steamPool[steamCursor];
      steamCursor = (steamCursor + 1) % STEAM_COUNT;
      p.sprite.position.copy(pos);
      p.sprite.material.color.setHex(tintHex);
      p.sprite.material.opacity = maxAlpha;
      p.sprite.scale.set(scale, scale, 1);
      p.sprite.visible = true;
      p.vel.copy(vel);
      p.age = 0;
      p.maxAge = maxAge;
      p.baseScale = scale;
      p.growRate = grow;
      p.maxAlpha = maxAlpha;
      p.active = true;
    };

    // --- 9. Photorealistic Curved 3D Day/Night Earth + Cloud Deck + Rayleigh Limb ---
    const earthTextures = createEarthTextures();
    const earthGroup = new THREE.Group();
    const orbitEnd = getRocketWorldPos(0.92, new THREE.Vector3());
    earthGroup.position.set(orbitEnd.x + 12, orbitEnd.y - 280, orbitEnd.z - 55);
    scene.add(earthGroup);

    const earthGeo = new THREE.SphereGeometry(250, 72, 56);
    const earthMat = new THREE.ShaderMaterial({
      uniforms: {
        uDayMap: { value: earthTextures.albedo },
        uNightMap: { value: earthTextures.nightLights },
        uSunDir: { value: sunDir.clone() },
        uOpacity: { value: 0 },
      },
      vertexShader: EARTH_SURFACE_VERT,
      fragmentShader: EARTH_SURFACE_FRAG,
      transparent: true,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthMesh.rotation.y = 1.65;
    earthMesh.rotation.z = 0.24;
    earthGroup.add(earthMesh);

    const earthCloudsGeo = new THREE.SphereGeometry(252.8, 60, 44);
    const earthCloudsMat = new THREE.MeshStandardMaterial({
      map: earthTextures.clouds,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      roughness: 0.9,
    });
    const earthCloudsMesh = new THREE.Mesh(earthCloudsGeo, earthCloudsMat);
    earthGroup.add(earthCloudsMesh);

    const atmoGeo = new THREE.SphereGeometry(262.5, 60, 44);
    const atmoMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: sunDir.clone() },
        uOpacity: { value: 0 },
      },
      vertexShader: EARTH_ATMO_VERT,
      fragmentShader: EARTH_ATMO_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    earthGroup.add(atmoMesh);

    // Grazing solar horizon optical flare in deep space
    const horizonFlareMat = new THREE.SpriteMaterial({
      map: flareTex,
      color: 0xdbf4ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const horizonFlare = new THREE.Sprite(horizonFlareMat);
    horizonFlare.position.set(orbitEnd.x + 125, orbitEnd.y - 16, orbitEnd.z - 220);
    horizonFlare.scale.set(165, 95, 1);
    scene.add(horizonFlare);

    // --- 10. Distant 3D Ringed Gas Giant in Deep Space ---
    const ringedGroup = new THREE.Group();
    ringedGroup.position.set(orbitEnd.x - 180, orbitEnd.y + 88, orbitEnd.z - 460);
    ringedGroup.rotation.set(0.32, 0.2, -0.34);
    scene.add(ringedGroup);

    const saturnGeo = new THREE.SphereGeometry(26, 36, 28);
    const saturnMat = new THREE.MeshStandardMaterial({
      color: 0xdcc59e,
      roughness: 0.7,
      metalness: 0.05,
      transparent: true,
      opacity: 0,
    });
    ringedGroup.add(new THREE.Mesh(saturnGeo, saturnMat));

    const saturnRingGeo = new THREE.RingGeometry(33, 60, 64);
    saturnRingGeo.rotateX(Math.PI / 2);
    const saturnRingMat = new THREE.MeshStandardMaterial({
      color: 0xead9ba,
      roughness: 0.58,
      metalness: 0.12,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    ringedGroup.add(new THREE.Mesh(saturnRingGeo, saturnRingMat));

    // --- 11. 3D Deep Space Starfield (3,000 crisp stars) ---
    const STAR_COUNT = 3000;
    const starPositions = new Float32Array(STAR_COUNT * 3);
    const starColors = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const u = seeded(i * 2.13);
      const v = seeded(i * 4.71);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 1800;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = seeded(i * 8.3);
      if (tint < 0.22) {
        starColors[i * 3] = 0.72;
        starColors[i * 3 + 1] = 0.88;
        starColors[i * 3 + 2] = 1.0;
      } else if (tint < 0.36) {
        starColors[i * 3] = 1.0;
        starColors[i * 3 + 1] = 0.89;
        starColors[i * 3 + 2] = 0.74;
      } else {
        starColors[i * 3] = 0.96;
        starColors[i * 3 + 1] = 0.98;
        starColors[i * 3 + 2] = 1.0;
      }
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 3.6,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      sizeAttenuation: true,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    let isVisible = true;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 },
    );
    observer.observe(container);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Reusable vectors for zero-GC 60fps updates
    const UP = new THREE.Vector3(0, 1, 0);
    const Z_AXIS = new THREE.Vector3(0, 0, 1);
    const rocketPos = new THREE.Vector3();
    const velDir = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const camTarget = new THREE.Vector3();
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const sideA = new THREE.Vector3();
    const sideB = new THREE.Vector3();
    const ringNormal = new THREE.Vector3();

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let steamAcc = 0;

    // Updates the sculpted 3D volumetric exhaust contrail tube along the exact flight curve!
    const updateContrailTube = (p: number, throttle: number, vacuum: number) => {
      trailMesh.visible = p > 0.012 && throttle > 0.02;
      if (!trailMesh.visible) return;

      trailMat.uniforms.uTime.value = elapsed;
      trailMat.uniforms.uThrottle.value = throttle;
      trailMat.uniforms.uVacuum.value = vacuum;

      const trailSpan = Math.min(p, lerp(0.24, 0.17, vacuum));
      const posAttr = trailGeo.attributes.position as THREE.BufferAttribute;
      const normAttr = trailGeo.attributes.normal as THREE.BufferAttribute;

      for (let i = 0; i <= TRAIL_SEGS; i++) {
        const frac = i / TRAIL_SEGS;
        const sampleP = Math.max(0, p - 0.002 - frac * trailSpan);
        getRocketWorldPos(sampleP, tmpA);
        getRocketVelocityDir(sampleP, tangent);

        // Anchor contrail smoothly right behind engine nozzles without ring overlap
        tmpA.addScaledVector(tangent, -1.15 * (1 - frac));

        // Orthonormal frame around the flight curve
        sideA.crossVectors(tangent, Z_AXIS);
        if (sideA.lengthSq() < 0.001) {
          sideA.set(1, 0, 0);
        } else {
          sideA.normalize();
        }
        sideB.crossVectors(tangent, sideA).normalize();

        // Contrail widens organically from tight nozzle core into billowing turbulent cloud plume
        const radius =
          lerp(0.62, 5.4, Math.pow(frac, 0.78)) *
          lerp(1.0, 1.55, vacuum) *
          (0.92 + 0.08 * Math.sin(frac * 24 - elapsed * 9));

        // Subtle wind drift further back in the tail
        const windDrift = frac * frac * 3.8 * (1 - vacuum);
        tmpA.x += Math.sin(elapsed * 0.7 + frac * 5) * windDrift * 0.45;
        tmpA.z += Math.cos(elapsed * 0.5 + frac * 4) * windDrift * 0.35;

        for (let j = 0; j <= TRAIL_RADIAL; j++) {
          const ang = (j / TRAIL_RADIAL) * Math.PI * 2;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          ringNormal
            .set(
              sideA.x * ca + sideB.x * sa,
              sideA.y * ca + sideB.y * sa,
              sideA.z * ca + sideB.z * sa,
            )
            .normalize();

          const idx = i * (TRAIL_RADIAL + 1) + j;
          posAttr.setXYZ(
            idx,
            tmpA.x + ringNormal.x * radius,
            tmpA.y + ringNormal.y * radius,
            tmpA.z + ringNormal.z * radius,
          );
          normAttr.setXYZ(idx, ringNormal.x, ringNormal.y, ringNormal.z);
        }
      }
      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
    };

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (!reducedMotion) {
        elapsed += dt;
      }

      const targetP = progressRef.current;
      smoothProgressRef.current += (targetP - smoothProgressRef.current) * Math.min(1, dt * 6.8);
      const p = smoothProgressRef.current;

      // 1. Exact Gravity-Turn Position + Velocity-Locked Attitude + Subtle Program Roll
      getRocketWorldPos(p, rocketPos);
      getRocketVelocityDir(p, velDir);
      rocket.root.position.copy(rocketPos);
      rocket.root.quaternion.setFromUnitVectors(UP, velDir);

      // Authentic subtle aerospace roll maneuver right after tower clear (p = 0.08..0.28)
      const rollAngle = smoothstep(0.08, 0.28, p) * 0.32;
      rocket.root.rotateY(rollAngle);

      // 2. Launchpad Umbilical Swing Arms, Radar Tracking Dishes, Beacons & Strobes
      const retract = smoothstep(0.004, 0.075, p);
      launchComplex.swingArms.forEach((arm, idx) => {
        arm.rotation.y = retract * (idx === 0 ? 1.32 : idx === 1 ? 1.12 : 1.0);
      });

      // Both ground parabolic telemetry radar dishes physically tilt up to track the rocket!
      for (let r = 0; r < launchComplex.radarDishes.length; r++) {
        launchComplex.radarDishes[r].lookAt(rocketPos.x, rocketPos.y + 4.5, rocketPos.z);
      }

      // Autonomous Recovery Drone Ship gently bobs & pitches on the ocean swells
      launchComplex.droneShip.position.y = 0.36 + Math.sin(elapsed * 1.45) * 0.16;
      launchComplex.droneShip.rotation.x = Math.sin(elapsed * 1.1) * 0.028;
      launchComplex.droneShip.rotation.z = Math.cos(elapsed * 1.35) * 0.032;

      // Expanding 3D Ignition Acoustic Shockwave Ring across the pad deck (p = 0.006..0.075)
      const shockT = clamp01((p - 0.006) / 0.068);
      const shockMat = launchComplex.shockwaveMesh.material as THREE.MeshBasicMaterial;
      if (shockT > 0.005 && shockT < 0.995) {
        launchComplex.shockwaveMesh.visible = true;
        launchComplex.shockwaveMesh.scale.setScalar(1 + shockT * 14.5);
        shockMat.opacity = Math.sin(shockT * Math.PI) * 0.45;
      } else {
        launchComplex.shockwaveMesh.visible = false;
      }

      launchComplex.searchlightMat.uniforms.uIntensity.value = 1 - smoothstep(0.08, 0.26, p);

      const blink = Math.sin(elapsed * 4.5) > 0.25 ? 1 : 0.14;
      launchComplex.beaconLight.intensity = 7.5 * blink * (1 - smoothstep(0.22, 0.36, p));
      if (launchComplex.beaconMeshes.length > 0) {
        (launchComplex.beaconMeshes[0].material as THREE.MeshBasicMaterial).color.setRGB(
          1,
          0.22 * blink,
          0.18 * blink,
        );
      }

      const strobeOn = Math.sin(elapsed * 9.0) > 0.35 ? 1.0 : 0.18;
      if (launchComplex.strobeMeshes.length > 0) {
        (launchComplex.strobeMeshes[0].material as THREE.MeshBasicMaterial).color.setRGB(
          0.98 * strobeOn,
          0.62 * strobeOn,
          0.08 * strobeOn,
        );
      }

      // 3. Engine Plumes, Glowing Bells, Optical Engine Flare & Vacuum Bell Expansion
      const throttle =
        p < 0.005 ? 0.2 + 0.05 * Math.sin(elapsed * 8) : smoothstep(0.005, 0.04, p);
      const vacuum = smoothstep(0.52, 0.86, p);
      const sep = smoothstep(0.58, 0.94, p);
      const boosterThrottle = throttle * (1 - smoothstep(0.56, 0.61, p));

      rocket.mainPlumeMat.uniforms.uTime.value = elapsed;
      rocket.mainPlumeMat.uniforms.uThrottle.value = throttle;
      rocket.mainPlumeMat.uniforms.uVacuum.value = vacuum;

      rocket.outerPlumeMat.uniforms.uTime.value = elapsed;
      rocket.outerPlumeMat.uniforms.uThrottle.value = throttle;
      rocket.outerPlumeMat.uniforms.uVacuum.value = vacuum;

      rocket.mainPlumeMesh.scale.set(
        lerp(1.0, 2.15, vacuum),
        lerp(0.45, 1.38, throttle) * lerp(1.0, 1.3, vacuum),
        lerp(1.0, 2.15, vacuum),
      );
      rocket.outerPlumeMesh.scale.set(
        lerp(1.0, 2.95, vacuum),
        lerp(0.45, 1.25, throttle) * lerp(1.0, 1.4, vacuum),
        lerp(1.0, 2.95, vacuum),
      );

      rocket.boosterPlumeMat.uniforms.uTime.value = elapsed;
      rocket.boosterPlumeMat.uniforms.uThrottle.value = boosterThrottle;
      rocket.boosterPlumeMat.uniforms.uVacuum.value = vacuum;
      rocket.leftPlumeMesh.scale.setScalar(lerp(0.4, 1.08, boosterThrottle));
      rocket.rightPlumeMesh.scale.setScalar(lerp(0.4, 1.08, boosterThrottle));

      // Incandescent titanium engine bell heat glow
      rocket.engineBellMat.emissiveIntensity = throttle * lerp(0.85, 1.45, vacuum);

      // Optical nozzle flare dazzle
      const flicker = 0.88 + 0.12 * Math.sin(elapsed * 42);
      rocket.engineFlareSprite.material.opacity = throttle * 0.82 * flicker;
      const flareScale = lerp(4.8, 9.2, throttle) * lerp(1.0, 1.25, vacuum) * flicker;
      rocket.engineFlareSprite.scale.set(flareScale * 1.45, flareScale * 0.95, 1);
      rocket.engineFlareSprite.material.color.setRGB(
        lerp(1.0, 0.72, vacuum),
        lerp(0.84, 0.92, vacuum),
        lerp(0.6, 1.0, vacuum),
      );

      // Dynamic golden engine firelight flooding the launchpad & red gantry tower
      rocket.engineLight.intensity =
        throttle * 52 * flicker * (1 - smoothstep(0.42, 0.7, p));

      // 4. Prandtl-Glauert Mach-1 Vapor Cone & Hypersonic Nose Aero-Heating Glow
      const machPeak = Math.exp(-Math.pow((p - 0.37) / 0.045, 2));
      rocket.vaporConeMat.uniforms.uIntensity.value = machPeak;
      rocket.vaporConeMat.uniforms.uTime.value = elapsed;
      rocket.vaporConeMesh.visible = machPeak > 0.02;

      const aeroPeak = Math.exp(-Math.pow((p - 0.5) / 0.075, 2));
      rocket.aeroHeatMat.uniforms.uIntensity.value = aeroPeak;
      rocket.aeroHeatMat.uniforms.uTime.value = elapsed;
      rocket.aeroHeatMesh.visible = aeroPeak > 0.02;

      // 5. Real 3D Side-Booster Stage Separation + Cold-Gas RCS Nitrogen Puffs
      rocket.strutsGroup.visible = p < 0.585;
      rocket.leftBooster.position.set(
        -1.16 - sep * 15.5,
        -sep * sep * 24.0,
        sep * 5.2,
      );
      rocket.leftBooster.rotation.set(sep * 0.52, 0, sep * 1.28);

      rocket.rightBooster.position.set(
        1.16 + sep * 15.5,
        -sep * sep * 24.0,
        -sep * 4.4,
      );
      rocket.rightBooster.rotation.set(-sep * 0.44, 0, -sep * 1.28);

      // Cold-gas RCS pusher jets burst sharply right as boosters separate (p = 0.585..0.74)
      const rcsActive = p > 0.585 && p < 0.76;
      const rcsPulse = rcsActive ? 0.65 + 0.35 * Math.sin(elapsed * 32) : 0;
      rocket.leftRcsMesh.visible = rcsActive;
      rocket.rightRcsMesh.visible = rcsActive;
      if (rcsActive) {
        rocket.leftRcsMesh.scale.set(1, rcsPulse * 1.25, 1);
        rocket.rightRcsMesh.scale.set(1, rcsPulse * 1.25, 1);
      }

      // 5B. Dramatic 3D Payload Fairing Jettison + Golden Orbital Satellite Solar Array Unfolding!
      const fairSep = smoothstep(0.72, 0.97, p);
      rocket.leftFairing.position.set(-fairSep * 10.5, -fairSep * fairSep * 9.5, fairSep * 2.2);
      rocket.leftFairing.rotation.set(fairSep * 0.4, fairSep * 0.6, fairSep * 1.35);

      rocket.rightFairing.position.set(fairSep * 10.5, -fairSep * fairSep * 9.5, -fairSep * 2.2);
      rocket.rightFairing.rotation.set(-fairSep * 0.4, -fairSep * 0.6, -fairSep * 1.35);

      // Gleaming cobalt photovoltaic solar wings unfold smoothly once fairings clear (p = 0.78..0.94)
      const solarDeploy = smoothstep(0.78, 0.94, p);
      const wingScale = Math.max(0.01, solarDeploy);
      rocket.leftSolarWing.scale.set(wingScale, 1, 1);
      rocket.rightSolarWing.scale.set(wingScale, 1, 1);
      rocket.leftSolarWing.visible = solarDeploy > 0.02;
      rocket.rightSolarWing.visible = solarDeploy > 0.02;

      // 6. Sculpted 3D Volumetric Contrail Ribbon
      updateContrailTube(p, throttle, vacuum);

      // 7. Dense Roaring Flame-Trench Launchpad Steam (ONLY on ignition!) + Subtle LOX Venting
      steamAcc += dt;
      if (!reducedMotion && steamAcc > 0.025 && p < 0.17) {
        steamAcc = 0;

        // Delicate cold white LOX cryogenic vapor streaming off the rocket interstage at rest
        if (p < 0.035 && Math.random() < 0.45) {
          spawnSteam(
            tmpB.set(0.55, 9.0, 0.3),
            new THREE.Vector3(2.2 + Math.random() * 1.4, -0.25 + Math.random() * 0.4, (Math.random() - 0.5) * 0.8),
            0.95 + Math.random() * 0.65,
            1.4,
            1.2 + Math.random() * 0.5,
            0xe0f2fe,
            0.24,
          );
        }

        // Roaring flame-trench exhaust steam ONLY once engines actually ignite (p >= 0.008)!
        if (p >= 0.008) {
          const padIntensity = 1.0 - smoothstep(0.09, 0.17, p);
          for (const side of [-1, 1]) {
            const isHotCore = Math.random() < 0.48;
            spawnSteam(
              tmpB.set(
                side * (1.1 + Math.random() * 2.6),
                2.2 + Math.random() * 1.3,
                (Math.random() - 0.5) * 3.4,
              ),
              new THREE.Vector3(
                side * (8.5 + Math.random() * 10.0) * (0.4 + padIntensity),
                1.4 + Math.random() * 2.6,
                (Math.random() - 0.5) * 6.0,
              ),
              3.2 + Math.random() * 2.8,
              5.2,
              1.6 + Math.random() * 0.8,
              isHotCore ? 0xffd7a3 : 0xdce8f8,
              0.62 * padIntensity,
            );
          }
        }
      }

      for (let i = 0; i < STEAM_COUNT; i++) {
        const sp = steamPool[i];
        if (!sp.active) continue;
        sp.age += dt;
        if (sp.age >= sp.maxAge) {
          sp.active = false;
          sp.sprite.visible = false;
          continue;
        }
        const life = sp.age / sp.maxAge;
        sp.sprite.position.addScaledVector(sp.vel, dt);
        sp.vel.multiplyScalar(Math.pow(0.45, dt));
        const s = sp.baseScale + sp.age * sp.growRate;
        sp.sprite.scale.set(s * 1.2, s * 0.88, 1);
        sp.sprite.material.opacity =
          sp.maxAlpha * Math.sin(Math.min(1, life * 4) * (Math.PI / 2)) * (1 - life);
      }

      // 8. Seamless Coastal Ocean -> 3D Cloud Blanket -> Curved Day/Night Earth Transition!
      const isNarrow = container.clientWidth < 1024;
      launchComplex.oceanMat.uniforms.uTime.value = elapsed;
      const ignitionGlow = smoothstep(0.008, 0.04, p) * (1 - smoothstep(0.16, 0.3, p));
      launchComplex.oceanMat.uniforms.uEngineGlow.value = ignitionGlow * flicker;

      // Fade out flat coastal ocean early inside the cloud deck so its flat disc edge NEVER shows!
      const groundOpacity = 1 - smoothstep(0.16, 0.32, p);
      launchComplex.oceanMat.uniforms.uOpacity.value = groundOpacity;
      launchComplex.group.visible = groundOpacity > 0.01;

      // Sculpted sunlit cloud blanket covers the lower horizon transition (p = 0.08..0.48)
      const cloudVis = smoothstep(0.06, 0.18, p) * (1 - smoothstep(0.38, 0.54, p));
      cloudGroup.visible = cloudVis > 0.01;
      if (cloudGroup.visible) {
        cloudMat.uniforms.uOpacity.value = 0.72 * cloudVis;
        for (let i = 0; i < cloudEntries.length; i++) {
          cloudEntries[i].mesh.position.x += cloudEntries[i].drift * dt;
        }
      }

      // Real curved 3D Earth Sphere rises seamlessly beneath the rocket starting right above the clouds!
      const earthFade = smoothstep(0.24, 0.44, p);
      const spaceFade = smoothstep(0.38, 0.68, p);
      earthGroup.visible = earthFade > 0.01;
      if (earthGroup.visible) {
        // Dynamically track beneath rocket & gradually recede downward as orbital altitude rises!
        const earthDrop = lerp(254, 282, smoothstep(0.24, 1.0, p));
        earthGroup.position.set(rocketPos.x + 16, rocketPos.y - earthDrop, rocketPos.z - 52);
        earthMat.uniforms.uOpacity.value = earthFade;
        earthCloudsMat.opacity = earthFade * 0.74;
        atmoMat.uniforms.uOpacity.value = earthFade;
        earthMesh.rotation.y = 1.65 + elapsed * 0.008;
        earthCloudsMesh.rotation.y = 1.65 + elapsed * 0.013;
      }

      horizonFlare.visible = spaceFade > 0.15;
      horizonFlare.position.set(rocketPos.x + 92, rocketPos.y - 16, rocketPos.z - 195);
      horizonFlareMat.opacity = smoothstep(0.56, 0.9, p) * 0.58;

      ringedGroup.visible = spaceFade > 0.08;
      saturnMat.opacity = spaceFade * 0.92;
      saturnRingMat.opacity = spaceFade * 0.62;

      starMat.opacity = smoothstep(0.26, 0.58, p);

      hemiLight.intensity = lerp(0.62, 0.2, spaceFade);
      sunLight.color.setRGB(
        1.0,
        lerp(0.95, 0.98, spaceFade),
        lerp(0.88, 0.99, spaceFade),
      );
      sunLight.position.set(rocketPos.x + 70, rocketPos.y + 52, rocketPos.z + 68);
      sunLight.target.position.copy(rocketPos);
      sunLight.target.updateMatrixWorld();

      // 9. Cinematic 4-Act Dynamic Camera Framing (Rocket always cleanly framed with generous headroom!)
      const padCamX = isNarrow ? -5.5 : -15.5;
      const padCamZ = isNarrow ? 55 : 50;
      const padLookX = isNarrow ? 0.5 : -4.2;

      const tClimb = smoothstep(0.06, 0.36, p);
      const tSep = smoothstep(0.44, 0.7, p);
      const tOrbit = smoothstep(0.72, 0.98, p);

      const offX = lerp(
        lerp(lerp(padCamX, -18.5, tClimb), -13.5, tSep),
        -18.0,
        tOrbit,
      );
      const offY = lerp(
        lerp(lerp(9.6, 5.2, tClimb), 6.2, tSep),
        9.4,
        tOrbit,
      );
      const offZ = lerp(
        lerp(lerp(padCamZ, 35.5, tClimb), 31.5, tSep),
        42.0,
        tOrbit,
      );

      // Keep camera centered cleanly on the middle of the rocket + fairing (never clipping the nose!)
      const tgtOffX = lerp(lerp(padLookX, 2.5, tClimb), 6.0, tOrbit);
      const tgtOffY = lerp(lerp(6.8, 5.4, tClimb), -1.2, tOrbit);

      const targetFov = 40 + smoothstep(0.18, 0.42, p) * (1 - smoothstep(0.55, 0.8, p)) * 4.5;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      // Authentic ignition & Max-Q micro camera rumble
      const rumbleAmt =
        (smoothstep(0.01, 0.05, p) * (1 - smoothstep(0.14, 0.28, p)) * 0.28 +
          machPeak * 0.16) *
        (reducedMotion ? 0 : 1);
      const shakeX = Math.sin(elapsed * 47) * rumbleAmt;
      const shakeY = Math.cos(elapsed * 55) * rumbleAmt;

      const parX = mouseRef.current.x * 2.4;
      const parY = mouseRef.current.y * 1.4;

      camPos.set(
        rocketPos.x + offX + parX + shakeX,
        Math.max(4.5, rocketPos.y + offY + parY + shakeY),
        rocketPos.z + offZ,
      );
      camTarget.set(rocketPos.x + tgtOffX, rocketPos.y + tgtOffY, rocketPos.z);

      camera.position.copy(camPos);
      camera.lookAt(camTarget);

      skyDome.position.copy(camera.position);
      stars.position.copy(camera.position);
      skyMat.uniforms.uProgress.value = p;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', onResize);

      launchComplex.dispose();
      rocket.dispose();

      skyGeo.dispose();
      skyMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
      cloudTex.dispose();
      flareTex.dispose();
      cloudMat.dispose();
      cloudGeometries.forEach((g) => g.dispose());
      steamPool.forEach((s) => s.sprite.material.dispose());
      earthGeo.dispose();
      earthMat.dispose();
      earthCloudsGeo.dispose();
      earthCloudsMat.dispose();
      earthTextures.albedo.dispose();
      earthTextures.nightLights.dispose();
      earthTextures.clouds.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      horizonFlareMat.dispose();
      saturnGeo.dispose();
      saturnMat.dispose();
      saturnRingGeo.dispose();
      saturnRingMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      envMap.dispose();

      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const activeStageIndex = Math.max(
    0,
    FLIGHT_STAGES.findIndex((s) => progress >= s.range[0] && progress < s.range[1]),
  );

  const headlineOpacity = 1 - smoothstep(0.03, 0.16, progress);
  const headlineShiftY = -smoothstep(0.02, 0.17, progress) * 44;
  const exitBlendOpacity = smoothstep(0.84, 1.0, progress);

  return (
    <section
      ref={sectionRef}
      id="launch"
      className="relative h-[460vh] w-full bg-[#02050d] text-white"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        <div ref={mountRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />

        {/* Focused cinematic radial scrim framing left headline cleanly without dimming the rocket */}
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: headlineOpacity,
            background:
              'radial-gradient(ellipse 56% 74% at 22% 50%, rgba(2,6,18,0.78) 0%, rgba(2,6,18,0.42) 52%, rgba(2,6,18,0.0) 100%)',
          }}
        />

        {/* Seamless bottom cosmic blend into Act 2 as rocket enters deep space */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-56 bg-gradient-to-t from-[#02050d] via-[#02050d]/65 to-transparent"
          style={{ opacity: exitBlendOpacity }}
        />

        {/* High-Impact Left-Balanced Editorial Headline (staggered entrance + luminous focal emphasis) */}
        <div
          className="pointer-events-none absolute inset-0 z-10 mx-auto flex max-w-7xl flex-col justify-center px-8 sm:px-14 lg:px-20"
          style={{
            opacity: headlineOpacity,
            transform: `translate3d(0, ${headlineShiftY}px, 0)`,
            visibility: headlineOpacity < 0.02 ? 'hidden' : 'visible',
          }}
        >
          <div className="relative max-w-[470px] pl-5 before:absolute before:inset-y-1 before:left-0 before:w-[2px] before:rounded-full before:bg-gradient-to-b before:from-sky-300 before:via-cyan-400/70 before:to-transparent">
            <div
              className="landing-enter inline-flex items-center gap-2.5"
              style={{ animationDelay: '60ms' }}
            >
              <span className="h-2 w-2 rounded-full bg-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.95)]" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.26em] text-sky-200/95">
                SpeedUp Math
              </span>
            </div>

            <h1
              className="landing-enter mt-4 text-[clamp(2.2rem,3.8vw,3.45rem)] font-bold leading-[1.13] tracking-[-0.03em] text-white drop-shadow-[0_4px_24px_rgba(2,5,13,0.65)]"
              style={{ animationDelay: '150ms' }}
            >
              Chinh phục Toán học như một{' '}
              <span className="bg-gradient-to-r from-sky-300 via-cyan-100 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_0_26px_rgba(56,189,248,0.45)]">
                hành trình vũ trụ.
              </span>
            </h1>

            <div
              className="landing-enter pointer-events-auto mt-8"
              style={{ animationDelay: '260ms' }}
            >
              <Link
                href="/register"
                className="landing-sheen group inline-flex items-center gap-2.5 rounded-full bg-white px-7 py-3.5 text-[14px] font-bold text-slate-950 shadow-[0_0_34px_rgba(56,189,248,0.42)] transition duration-300 hover:-translate-y-0.5 hover:bg-sky-50 hover:shadow-[0_0_46px_rgba(56,189,248,0.68)]"
              >
                Bắt đầu miễn phí
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </div>

        {/* Minimal 4-dash altitude progress rail on right edge (no text clutter) */}
        <div className="pointer-events-none absolute right-6 top-1/2 z-10 hidden -translate-y-1/2 flex-col items-end gap-3 lg:flex">
          {FLIGHT_STAGES.map((stage, idx) => {
            const active = idx === activeStageIndex;
            const passed = idx < activeStageIndex;
            return (
              <span
                key={stage.id}
                className={`block h-[2px] transition-all duration-300 ${
                  active
                    ? 'w-7 bg-white'
                    : passed
                      ? 'w-4 bg-sky-300/60'
                      : 'w-2 bg-white/30'
                }`}
              />
            );
          })}
        </div>

        {/* Razor-thin 2px bottom flight progress hairline (fades smoothly before exit) */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[2px] bg-white/10 transition-opacity duration-300"
          style={{ opacity: 1 - exitBlendOpacity }}
        >
          <div
            className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-white"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>
    </section>
  );
}
