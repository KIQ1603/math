'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const GLOBE_VERT = `
  varying vec3 vNormal;
  varying vec3 vLocal;
  varying vec3 vWorldPos;
  void main() {
    vLocal = normalize(position);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GLOBE_FRAG = `
  uniform float uTime;
  uniform vec3 uSunDir;
  varying vec3 vNormal;
  varying vec3 vLocal;
  varying vec3 vWorldPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.08 + vec3(0.17, -0.23, 0.11);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Subtle procedural ocean / continent & drifting atmospheric swirls
    float continent = fbm(vLocal * 2.6 + vec3(0.4, 0.2, 0.0));
    float clouds = fbm(vLocal * 4.2 + vec3(uTime * 0.04, 0.0, -uTime * 0.03));

    vec3 deepSea = vec3(0.02, 0.09, 0.24);
    vec3 cobaltSea = vec3(0.04, 0.20, 0.44);
    vec3 landCol = vec3(0.06, 0.24, 0.30);

    vec3 surface = mix(deepSea, cobaltSea, smoothstep(0.28, 0.52, continent));
    surface = mix(surface, landCol, smoothstep(0.52, 0.64, continent));

    // Delicate glowing latitude/longitude mathematical grid etched over the globe
    float latLine = smoothstep(0.985, 0.996, abs(sin(vLocal.y * 18.85)));
    float lon = atan(vLocal.z, vLocal.x);
    float lonLine = smoothstep(0.99, 0.997, abs(sin(lon * 8.0)));
    float mathGrid = max(latLine, lonLine) * 0.22;

    float ndl = dot(N, L);
    float day = smoothstep(-0.22, 0.68, ndl);
    vec3 col = surface * (0.12 + day * 1.15);

    // Sunlit cloud veil
    float cloudMask = smoothstep(0.54, 0.78, clouds);
    col = mix(col, vec3(0.86, 0.94, 1.0) * (0.2 + day * 0.95), cloudMask * 0.48);

    // Subtle glowing cyan math grid on night/twilight side
    col += vec3(0.22, 0.74, 0.98) * mathGrid * (0.35 + (1.0 - day) * 0.65);

    // Blazing Rayleigh blue atmospheric Fresnel rim
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.1);
    col += vec3(0.28, 0.72, 1.0) * fresnel * (0.35 + max(ndl, 0.0) * 1.05);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const ATMO_FRAG = `
  uniform vec3 uSunDir;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.6);
    float lit = smoothstep(-0.25, 0.6, dot(N, normalize(uSunDir)));
    vec3 col = mix(vec3(0.12, 0.48, 0.98), vec3(0.58, 0.92, 1.0), rim);
    gl_FragColor = vec4(col * 1.4, clamp(rim * (0.28 + lit * 0.92), 0.0, 1.0));
  }
`;

/**
 * Interactive 3D Three.js Cosmic Observatory Stage for the left side of Auth pages.
 * Renders a sunlit sapphire planet with etched mathematical meridians, 3 intersecting
 * golden-cyan orbital rings, orbiting light-trail beacons and twinkling deep-space stars.
 */
export function AuthCosmicStage() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      200,
    );
    camera.position.set(0, 0.8, 10.6);
    camera.lookAt(0, 0, 0);

    const sunDir = new THREE.Vector3(0.72, 0.42, 0.56).normalize();

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // Deep-space starfield
    const STAR_COUNT = 900;
    const sPos = new Float32Array(STAR_COUNT * 3);
    const sCol = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const r = 22 + Math.random() * 48;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      sPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      sPos[i * 3 + 1] = r * Math.cos(ph);
      sPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const c = i % 5 === 0 ? [0.7, 0.88, 1] : i % 7 === 0 ? [1, 0.92, 0.76] : [0.95, 0.98, 1];
      sCol[i * 3] = c[0];
      sCol[i * 3 + 1] = c[1];
      sCol[i * 3 + 2] = c[2];
    }
    const starGeo = trackGeo(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
    const starMat = trackMat(
      new THREE.PointsMaterial({
        size: 0.14,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // Central Planetary Observatory Pivot
    const pivot = new THREE.Group();
    scene.add(pivot);

    const globeGeo = trackGeo(new THREE.SphereGeometry(2.1, 64, 48));
    const globeMat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSunDir: { value: sunDir.clone() },
        },
        vertexShader: GLOBE_VERT,
        fragmentShader: GLOBE_FRAG,
      }),
    );
    const globe = new THREE.Mesh(globeGeo, globeMat);
    pivot.add(globe);

    const atmoGeo = trackGeo(new THREE.SphereGeometry(2.28, 56, 40));
    const atmoMat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: { uSunDir: { value: sunDir.clone() } },
        vertexShader: GLOBE_VERT,
        fragmentShader: ATMO_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    pivot.add(new THREE.Mesh(atmoGeo, atmoMat));

    // 3 Intersecting Luminous Geodesic Orbital Rings + Orbiting Beacon Satellites
    const orbitConfigs = [
      { r: 2.88, rotX: 1.18, rotY: 0.25, color: 0x38bdf8, opacity: 0.42, spd: 0.48, beacon: 0x7dd3fc },
      { r: 3.38, rotX: 1.92, rotY: -0.58, color: 0x818cf8, opacity: 0.34, spd: -0.34, beacon: 0xfde047 },
      { r: 3.82, rotX: 0.72, rotY: 0.85, color: 0x38bdf8, opacity: 0.22, spd: 0.24, beacon: 0x34d399 },
    ];

    const satGeo = trackGeo(new THREE.SphereGeometry(0.075, 14, 12));
    const haloGeo = trackGeo(new THREE.SphereGeometry(0.18, 12, 10));
    const orbitSpinners: { group: THREE.Group; spd: number }[] = [];

    for (const cfg of orbitConfigs) {
      const ringHolder = new THREE.Group();
      ringHolder.rotation.set(cfg.rotX, cfg.rotY, 0);
      pivot.add(ringHolder);

      const tGeo = trackGeo(new THREE.TorusGeometry(cfg.r, 0.01, 8, 120));
      const tMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: cfg.color,
          transparent: true,
          opacity: cfg.opacity,
        }),
      );
      ringHolder.add(new THREE.Mesh(tGeo, tMat));

      const spinner = new THREE.Group();
      ringHolder.add(spinner);

      const satMat = trackMat(new THREE.MeshBasicMaterial({ color: cfg.beacon }));
      const sat = new THREE.Mesh(satGeo, satMat);
      sat.position.set(cfg.r, 0, 0);
      spinner.add(sat);

      const haloMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: cfg.beacon,
          transparent: true,
          opacity: 0.28,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(cfg.r, 0, 0);
      spinner.add(halo);

      orbitSpinners.push({ group: spinner, spd: cfg.spd });
    }

    const mouse = { x: 0, y: 0 };
    const onMouseMove = (e: MouseEvent) => {
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    let last = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!reducedMotion) {
        elapsed += dt;
      }

      globeMat.uniforms.uTime.value = elapsed;
      globe.rotation.y = elapsed * 0.12;
      starField.rotation.y = elapsed * 0.012;

      for (const s of orbitSpinners) {
        s.group.rotation.z = elapsed * s.spd;
      }

      // Gentle pointer parallax
      camera.position.x += (mouse.x * 0.65 - camera.position.x) * Math.min(1, dt * 4);
      camera.position.y += (0.8 + mouse.y * 0.45 - camera.position.y) * Math.min(1, dt * 4);
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };

    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <aside
      aria-label="Không gian học Toán SpeedUp"
      className="relative hidden min-h-screen flex-col justify-between overflow-hidden border-r border-white/[0.07] bg-[#02050d] p-10 lg:flex xl:p-14"
    >
      {/* Ambient nebula glow behind the 3D globe */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 65% at 50% 48%, rgba(14,165,233,0.16) 0%, rgba(29,78,216,0.06) 48%, transparent 78%)',
        }}
      />

      {/* Full-Bleed Three.js 3D Observatory Canvas */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />

      {/* Top Navigation Brand + Back to Landing */}
      <div className="relative z-10 flex items-center justify-between">
        <Link href="/" className="group flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- local brand asset */}
          <img
            src="/logo.png"
            alt=""
            className="h-9 w-9 rounded-xl object-cover ring-1 ring-white/20 transition-transform duration-300 group-hover:scale-105"
          />
          <span className="text-lg font-semibold tracking-[-0.03em] text-white">
            Speed<span className="text-sky-400">Up</span>
          </span>
        </Link>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-300 backdrop-blur-md transition hover:border-white/30 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Trang chủ
        </Link>
      </div>

      {/* Bottom Minimal Editorial Caption */}
      <div className="relative z-10 max-w-md">
        <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-sky-400">
          SpeedUp Math · Orbital Learning
        </p>
        <h2 className="mt-3 text-3xl font-semibold leading-[1.18] tracking-[-0.03em] text-white xl:text-4xl">
          Hiểu bản chất từng bước.
          <br />
          <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-white bg-clip-text text-transparent">
            Vững vàng mỗi ngày.
          </span>
        </h2>
        <div className="mt-6 flex items-center gap-5 border-t border-white/[0.08] pt-5 font-mono text-[11px] text-slate-400">
          <span>Bài giảng LaTeX</span>
          <span className="text-white/20">·</span>
          <span>Ma trận đề thông minh</span>
          <span className="text-white/20">·</span>
          <span>Trợ lý AI</span>
        </div>
      </div>
    </aside>
  );
}
