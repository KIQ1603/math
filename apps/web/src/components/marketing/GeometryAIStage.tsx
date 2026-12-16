'use client';

import { Move, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

type ViewSubject = 'saturn' | 'blackhole';

const AI_TOPICS = [
  {
    id: 'extrema',
    label: 'Cực trị bậc 3',
    q: 'Tìm cực đại, cực tiểu của hàm số y = x³ − 3x + 2',
    steps: [
      "Bước 1: Đạo hàm y' = 3x² − 3 = 0 ⇔ x = −1 hoặc x = 1.",
      "Bước 2: Lập bảng biến thiên xét dấu y' trên toàn tập ℝ.",
    ],
    table: true,
    result: 'Cực đại tại x = −1 (y = 4) · Cực tiểu tại x = 1 (y = 0).',
  },
  {
    id: 'oxyz',
    label: 'Hình học Oxyz',
    q: 'Tính khoảng cách từ M(1; 2; 3) đến mặt phẳng (P): 2x − y + 2z − 9 = 0',
    steps: [
      'Bước 1: Áp dụng d(M, (P)) = |Ax₀ + By₀ + Cz₀ + D| / √(A² + B² + C²).',
      'Bước 2: |2·1 − 2 + 2·3 − 9| / √(4 + 1 + 4) = 3 / 3.',
    ],
    table: false,
    result: 'Khoảng cách d(M, (P)) = 1 (đơn vị độ dài).',
  },
  {
    id: 'integral',
    label: 'Tích phân sin(x)',
    q: 'Tính tích phân xác định I = ∫₀^π sin(x) dx',
    steps: [
      "Bước 1: Nguyên hàm F(x) = −cos(x) vì (−cos x)' = sin(x).",
      'Bước 2: I = F(π) − F(0) = (−cos π) − (−cos 0) = 1 + 1.',
    ],
    table: false,
    result: 'Kết quả I = 2 (diện tích một nhịp sóng hình sin).',
  },
];

// ============================================================================
// HIGH-DETAIL THREE.JS CINEMA PLANETARY & BLACK HOLE SHADERS
// ============================================================================

const SATURN_VERT = `
  varying vec3 vNormal;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  void main() {
    vLocalPos = normalize(position);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SATURN_FRAG = `
  uniform vec3 uSunDir;
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Rich latitude atmospheric gas bands + subtle equatorial storm turbulence
    float lat = vLocalPos.y;
    float lon = atan(vLocalPos.z, vLocalPos.x);
    float swirl = sin(lon * 4.0 + lat * 18.0 + uTime * 0.25) * 0.025
                + cos(lon * 7.0 - lat * 26.0) * 0.015;
    float b1 = sin((lat + swirl) * 26.0) * 0.5 + 0.5;
    float b2 = cos((lat - swirl) * 11.0 + 0.7) * 0.5 + 0.5;
    float poleDark = smoothstep(0.62, 0.98, abs(lat));

    vec3 cream   = vec3(0.94, 0.87, 0.72);
    vec3 ochre   = vec3(0.76, 0.62, 0.44);
    vec3 azure   = vec3(0.45, 0.60, 0.78);
    vec3 polar   = vec3(0.24, 0.36, 0.52);

    vec3 albedo = mix(ochre, cream, b1 * 0.68 + b2 * 0.32);
    albedo = mix(albedo, azure, smoothstep(0.45, 0.85, b2) * 0.16);
    albedo = mix(albedo, polar, poleDark * 0.72);

    // Subtle soft diffuse lighting + twilight terminator warmth
    float ndl = dot(N, L);
    float lit = smoothstep(-0.22, 0.82, ndl);
    vec3 col = albedo * (0.08 + lit * 1.12);

    // Atmospheric Rayleigh rim scattering
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
    col += vec3(0.46, 0.76, 1.0) * fresnel * (0.18 + max(ndl, 0.0) * 0.75);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const SATURN_RING_VERT = `
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SATURN_RING_FRAG = `
  uniform vec3 uSunDir;
  uniform float uPlanetRadius;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;

  void main() {
    float r = length(vLocalPos.xz);
    float t = clamp((r - 2.15) / (4.35 - 2.15), 0.0, 1.0);

    // Multi-frequency icy ringlets + sharp Cassini & Encke Divisions
    float ringlets = 0.65
      + 0.22 * sin(t * 95.0)
      + 0.14 * cos(t * 210.0)
      + 0.08 * sin(t * 420.0);

    float cassiniGap = 1.0 - smoothstep(0.56, 0.59, t) * (1.0 - smoothstep(0.64, 0.67, t)) * 0.92;
    float enckeGap   = 1.0 - smoothstep(0.84, 0.855, t) * (1.0 - smoothstep(0.865, 0.88, t)) * 0.75;
    float innerFade  = smoothstep(0.0, 0.12, t);
    float outerFade  = smoothstep(1.0, 0.91, t);

    vec3 iceInner = vec3(0.64, 0.78, 0.96);
    vec3 iceMid   = vec3(0.95, 0.89, 0.78);
    vec3 iceOuter = vec3(0.76, 0.72, 0.66);
    vec3 col = mix(iceInner, iceMid, smoothstep(0.08, 0.48, t));
    col = mix(col, iceOuter, smoothstep(0.62, 0.96, t));
    col *= (0.78 + 0.32 * ringlets);

    // Real geometric ray-sphere shadow cast by Saturn onto its own rings!
    vec3 L = normalize(uSunDir);
    float proj = dot(vWorldPos, L);
    float shadow = 1.0;
    if (proj < 0.0) {
      vec3 closest = vWorldPos - L * proj;
      float d = length(closest);
      shadow = smoothstep(uPlanetRadius * 0.96, uPlanetRadius * 1.06, d);
    }

    float alpha = innerFade * outerFade * cassiniGap * enckeGap * clamp(ringlets * 0.82, 0.12, 0.92);
    gl_FragColor = vec4(col * (0.14 + shadow * 1.08), alpha);
  }
`;

const BH_CORE_FRAG = `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float rim = 1.0 - max(dot(N, V), 0.0);
    // Razor-sharp relativistic Photon Ring hugging the pitch-black Event Horizon
    float photonRing = pow(rim, 6.0) * 2.4 + pow(rim, 16.0) * 3.8;
    vec3 ringCol = mix(vec3(1.0, 0.48, 0.12), vec3(1.0, 0.94, 0.82), pow(rim, 10.0));
    gl_FragColor = vec4(ringCol * photonRing, 1.0);
  }
`;

const ACCRETION_FRAG = `
  uniform float uTime;
  uniform float uInnerR;
  uniform float uOuterR;
  varying vec3 vLocalPos;

  void main() {
    float r = length(vLocalPos.xz);
    float t = clamp((r - uInnerR) / (uOuterR - uInnerR), 0.0, 1.0);
    float ang = atan(vLocalPos.z, vLocalPos.x);

    // Relativistic differential Keplerian plasma swirling spirals
    float speed = 2.6 / (0.35 + t);
    float spiral1 = sin(ang * 3.0 + t * 18.0 - uTime * speed) * 0.5 + 0.5;
    float spiral2 = cos(ang * 7.0 - t * 28.0 + uTime * speed * 1.35) * 0.5 + 0.5;
    float streaks = 0.55 + 0.45 * (spiral1 * 0.65 + spiral2 * 0.35);

    // Relativistic Doppler beaming (approaching left side shines brighter!)
    float doppler = 0.72 + 0.48 * clamp(-vLocalPos.x / uOuterR + 0.35, 0.0, 1.0);

    vec3 whiteHot = vec3(1.0, 0.97, 0.90);
    vec3 plasma   = vec3(1.0, 0.58, 0.16);
    vec3 crimson  = vec3(0.72, 0.16, 0.04);

    vec3 col = mix(whiteHot, plasma, smoothstep(0.02, 0.34, t));
    col = mix(col, crimson, smoothstep(0.38, 0.95, t));

    float innerEdge = smoothstep(0.0, 0.09, t);
    float outerEdge = pow(1.0 - t, 1.45);
    float alpha = innerEdge * outerEdge * streaks * 0.92;

    gl_FragColor = vec4(col * (1.25 + streaks * 0.85) * doppler, clamp(alpha, 0.0, 1.0));
  }
`;

export function GeometryAIStage() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [subject, setSubject] = useState<ViewSubject>('saturn');
  const [aiIdx, setAiIdx] = useState(0);
  const subjectRef = useRef<ViewSubject>('saturn');

  useEffect(() => {
    subjectRef.current = subject;
  }, [subject]);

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
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      36,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      200,
    );
    camera.position.set(0, 1.9, 15.8);
    camera.lookAt(0, 0, 0);

    const sunDir = new THREE.Vector3(0.75, 0.35, 0.55).normalize();

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.8);
    keyLight.position.copy(sunDir).multiplyScalar(20);
    scene.add(keyLight);
    scene.add(new THREE.AmbientLight(0x284068, 0.9));

    const stagePivot = new THREE.Group();
    scene.add(stagePivot);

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

    // =========================================================================
    // SUBJECT 1: PHOTOREALISTIC 3D SATURN + ECLIPSED RINGS + 1,200 ICE CRYSTALS + MOONS
    // =========================================================================
    const saturnGroup = new THREE.Group();
    saturnGroup.rotation.set(0.32, 0.0, -0.28);
    saturnGroup.scale.setScalar(0.88);
    stagePivot.add(saturnGroup);

    const saturnGeo = trackGeo(new THREE.SphereGeometry(1.65, 64, 48));
    const saturnMat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: sunDir.clone() },
          uTime: { value: 0 },
        },
        vertexShader: SATURN_VERT,
        fragmentShader: SATURN_FRAG,
      }),
    );
    const saturnMesh = new THREE.Mesh(saturnGeo, saturnMat);
    saturnGroup.add(saturnMesh);

    // Multi-band Cassini Ring System with real ray-traced Saturn shadow
    const ringGeo = trackGeo(new THREE.RingGeometry(2.15, 4.35, 128, 4));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: sunDir.clone() },
          uPlanetRadius: { value: 1.65 },
        },
        vertexShader: SATURN_RING_VERT,
        fragmentShader: SATURN_RING_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    saturnGroup.add(new THREE.Mesh(ringGeo, ringMat));

    // 1,200 sparkling 3D ice-crystal ring particles orbiting Saturn
    const ICE_COUNT = 1200;
    const icePos = new Float32Array(ICE_COUNT * 3);
    const iceCol = new Float32Array(ICE_COUNT * 3);
    for (let i = 0; i < ICE_COUNT; i++) {
      const a = Math.random() * Math.PI * 2;
      let r = 2.25 + Math.random() * 2.02;
      // Respect the real Cassini division gap
      if (r > 3.36 && r < 3.58) r += 0.28;
      icePos[i * 3] = Math.cos(a) * r;
      icePos[i * 3 + 1] = (Math.random() - 0.5) * 0.06;
      icePos[i * 3 + 2] = Math.sin(a) * r;

      const bright = 0.72 + Math.random() * 0.28;
      iceCol[i * 3] = bright;
      iceCol[i * 3 + 1] = bright * 0.96;
      iceCol[i * 3 + 2] = Math.min(1, bright * 1.05);
    }
    const iceGeo = trackGeo(new THREE.BufferGeometry());
    iceGeo.setAttribute('position', new THREE.BufferAttribute(icePos, 3));
    iceGeo.setAttribute('color', new THREE.BufferAttribute(iceCol, 3));
    const iceMat = trackMat(
      new THREE.PointsMaterial({
        size: 0.055,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const iceParticles = new THREE.Points(iceGeo, iceMat);
    saturnGroup.add(iceParticles);

    // Subtle geodesic Oxyz mathematical coordinate meridian around Saturn
    const meridianGeo = trackGeo(new THREE.TorusGeometry(4.85, 0.012, 8, 96));
    meridianGeo.rotateX(Math.PI / 2);
    const meridianMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22 }),
    );
    saturnGroup.add(new THREE.Mesh(meridianGeo, meridianMat));

    // 2 Orbiting 3D Moons (Titan & Enceladus)
    const titanPivot = new THREE.Group();
    saturnGroup.add(titanPivot);
    const titanMesh = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.24, 24, 20)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xe6b873, roughness: 0.65, metalness: 0.08 })),
    );
    titanMesh.position.set(4.85, 0.18, 0);
    titanPivot.add(titanMesh);

    const enceladusPivot = new THREE.Group();
    saturnGroup.add(enceladusPivot);
    const enceladusMesh = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.13, 20, 16)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.35,
          roughness: 0.25,
        }),
      ),
    );
    enceladusMesh.position.set(-3.1, -0.14, 0);
    enceladusPivot.add(enceladusMesh);

    // =========================================================================
    // SUBJECT 2: INTERSTELLAR GARGANTUA BLACK HOLE + DUAL-AXIS LENSED ACCRETION DISK
    // =========================================================================
    const bhGroup = new THREE.Group();
    bhGroup.visible = false;
    bhGroup.rotation.set(0.24, 0, -0.16);
    bhGroup.scale.setScalar(0.92);
    stagePivot.add(bhGroup);

    const bhSphereGeo = trackGeo(new THREE.SphereGeometry(1.38, 64, 48));
    const bhSphereMat = trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SATURN_VERT,
        fragmentShader: BH_CORE_FRAG,
      }),
    );
    bhGroup.add(new THREE.Mesh(bhSphereGeo, bhSphereMat));

    // Main horizontal relativistic accretion disk
    const diskGeo = trackGeo(new THREE.RingGeometry(1.52, 4.55, 128, 4));
    diskGeo.rotateX(-Math.PI / 2);
    const diskMat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uInnerR: { value: 1.52 },
          uOuterR: { value: 4.55 },
        },
        vertexShader: SATURN_RING_VERT,
        fragmentShader: ACCRETION_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    bhGroup.add(new THREE.Mesh(diskGeo, diskMat));

    // Gravitationally lensed vertical Einstein Halo arching OVER and UNDER the Black Hole!
    const lensGeo = trackGeo(new THREE.RingGeometry(1.42, 2.72, 128, 2));
    const lensMat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uInnerR: { value: 1.42 },
          uOuterR: { value: 2.72 },
        },
        vertexShader: `
          varying vec3 vLocalPos;
          void main() {
            vLocalPos = vec3(position.x, 0.0, position.y);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: ACCRETION_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    const lensHalo = new THREE.Mesh(lensGeo, lensMat);
    bhGroup.add(lensHalo);

    // 650 spiraling relativistic plasma ember particles
    const EMBER_COUNT = 650;
    const emberPos = new Float32Array(EMBER_COUNT * 3);
    const emberData = Array.from({ length: EMBER_COUNT }, () => ({
      a: Math.random() * Math.PI * 2,
      r: 1.65 + Math.random() * 2.9,
      y: (Math.random() - 0.5) * 0.25,
      spd: 0.35 + Math.random() * 0.9,
    }));
    const emberGeo = trackGeo(new THREE.BufferGeometry());
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = trackMat(
      new THREE.PointsMaterial({
        color: 0xffb35c,
        size: 0.065,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const emberPoints = new THREE.Points(emberGeo, emberMat);
    bhGroup.add(emberPoints);

    // --- Smooth 360° Inertial Drag-to-Orbit ---
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let targetRotY = 0;
    let targetRotX = 0;
    let rotY = 0;
    let rotX = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetRotY += dx * 0.0075;
      targetRotX = Math.max(-0.85, Math.min(0.85, targetRotX + dy * 0.006));
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);

    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 },
    );
    io.observe(container);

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
    let lastNow = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      if (!isVisible) {
        lastNow = now;
        return;
      }

      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      if (!reducedMotion) {
        elapsed += dt;
        if (!dragging) {
          targetRotY += dt * 0.14;
        }
      }

      rotY += (targetRotY - rotY) * Math.min(1, dt * 8);
      rotX += (targetRotX - rotX) * Math.min(1, dt * 8);
      stagePivot.rotation.y = rotY;
      stagePivot.rotation.x = rotX;

      const isSaturn = subjectRef.current === 'saturn';
      saturnGroup.visible = isSaturn;
      bhGroup.visible = !isSaturn;

      if (isSaturn) {
        saturnMat.uniforms.uTime.value = elapsed;
        saturnMesh.rotation.y = elapsed * 0.12;
        iceParticles.rotation.y = elapsed * 0.09;
        titanPivot.rotation.y = elapsed * 0.34;
        enceladusPivot.rotation.y = -elapsed * 0.62;
      } else {
        diskMat.uniforms.uTime.value = elapsed;
        lensMat.uniforms.uTime.value = elapsed * 0.9;
        // Keep gravitational lensing ring gently facing camera tilt for Interstellar realism
        lensHalo.lookAt(camera.position);

        const posAttr = emberGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < EMBER_COUNT; i++) {
          const ed = emberData[i];
          const ang = ed.a + elapsed * ed.spd * (2.6 / ed.r);
          posAttr.setXYZ(i, Math.cos(ang) * ed.r, ed.y * Math.sin(ang * 2), Math.sin(ang) * ed.r);
        }
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      if (dom.parentElement === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  const curAi = AI_TOPICS[aiIdx];

  return (
    <section id="geometry" className="relative py-28 text-white sm:py-40">
      <div className="mx-auto grid max-w-7xl items-center gap-16 px-6 sm:px-10 lg:grid-cols-[1.12fr_.88fr] lg:gap-20">
        {/* Left: Monumental Three.js 3D Saturn & Interstellar Gargantua Viewport */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 rounded-full opacity-60 blur-3xl transition-colors duration-700"
            style={{
              background:
                subject === 'saturn'
                  ? 'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(29,78,216,0.06) 55%, transparent 75%)'
                  : 'radial-gradient(circle, rgba(251,146,60,0.26) 0%, rgba(180,83,9,0.08) 55%, transparent 75%)',
            }}
          />

          <div
            ref={mountRef}
            className="relative h-[420px] w-full cursor-grab touch-none active:cursor-grabbing sm:h-[520px]"
            aria-label="Hành tinh vành đai 3D và Hố đen tương đối tương tác"
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-5">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSubject('saturn')}
                className={`rounded-full px-4 py-2 font-mono text-[11px] font-medium transition ${
                  subject === 'saturn'
                    ? 'bg-white text-slate-950'
                    : 'border border-white/15 bg-white/[0.03] text-slate-300 hover:border-white/30 hover:text-white'
                }`}
              >
                Hành tinh Vành đai
              </button>
              <button
                type="button"
                onClick={() => setSubject('blackhole')}
                className={`rounded-full px-4 py-2 font-mono text-[11px] font-medium transition ${
                  subject === 'blackhole'
                    ? 'bg-amber-300 text-slate-950'
                    : 'border border-white/15 bg-white/[0.03] text-slate-300 hover:border-white/30 hover:text-white'
                }`}
              >
                Hố đen Gargantua
              </button>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
              <Move className="h-3.5 w-3.5 text-sky-400/80" />
              {subject === 'saturn' ? 'x² + y² + z² = R² · Kéo xoay 360°' : 'r_s = 2GM / c² · Kéo xoay 360°'}
            </span>
          </div>
        </div>

        {/* Right: Clean Borderless Editorial AI Step-by-Step Guide */}
        <div className="border-t border-white/[0.08] pt-10 lg:border-l lg:border-t-0 lg:pl-14 lg:pt-0">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.24em] text-sky-400">
            02 · Không gian 3D &amp; Trợ lý AI
          </p>
          <h2 className="mt-4 text-[clamp(2rem,3.6vw,3.1rem)] font-semibold leading-[1.13] tracking-[-0.03em] text-white">
            Gợi mở tư duy từng bước, hiển thị chuẩn ký hiệu Toán học.
          </h2>
          <p className="mt-4 text-[15px] leading-[1.72] text-slate-400">
            Mỗi học sinh có một luồng hội thoại AI liền mạch theo từng bài học — giải thích rõ bản chất thay vì chỉ đưa đáp số.
          </p>

          <div className="mt-8 flex gap-6 border-b border-white/[0.08]">
            {AI_TOPICS.map((t, idx) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setAiIdx(idx)}
                className={`relative pb-3.5 text-xs font-medium tracking-wide transition ${
                  aiIdx === idx ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
                <span
                  className={`absolute inset-x-0 bottom-0 h-[2px] bg-sky-400 transition-transform ${
                    aiIdx === idx ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
            ))}
          </div>

          <div key={curAi.id} className="landing-scene-enter mt-6 space-y-5">
            <p className="text-[15px] font-medium text-white">{curAi.q}</p>

            <div className="space-y-2.5 border-l border-sky-400/50 pl-4">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-sky-400">
                <Sparkles className="h-3 w-3" /> Phân tích từng bước
              </span>
              {curAi.steps.map((st) => (
                <p key={st} className="font-mono text-xs leading-6 text-slate-200/90">
                  {st}
                </p>
              ))}
            </div>

            {curAi.table && (
              <div className="rounded-xl border border-white/[0.08] bg-[#040917]/75 px-3 py-3">
                <svg viewBox="0 0 380 112" className="h-[104px] w-full">
                  <defs>
                    <marker id="gUp" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                      <path d="M0,0 L6,3 L0,6 Z" fill="#34d399" />
                    </marker>
                    <marker id="gDn" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                      <path d="M0,0 L6,3 L0,6 Z" fill="#fb7185" />
                    </marker>
                  </defs>
                  <line x1="0" y1="24" x2="380" y2="24" stroke="rgba(148,163,184,0.18)" />
                  <line x1="0" y1="48" x2="380" y2="48" stroke="rgba(148,163,184,0.18)" />
                  <line x1="42" y1="0" x2="42" y2="112" stroke="rgba(148,163,184,0.18)" />
                  <text x="16" y="16" fill="#94a3b8" fontSize="11" fontFamily="monospace">x</text>
                  <text x="14" y="40" fill="#94a3b8" fontSize="11" fontFamily="monospace">y&apos;</text>
                  <text x="16" y="84" fill="#94a3b8" fontSize="11" fontFamily="monospace">y</text>

                  <text x="56" y="16" fill="#cbd5e1" fontSize="10" fontFamily="monospace">−∞</text>
                  <text x="150" y="16" fill="#38bdf8" fontSize="11" fontFamily="monospace" fontWeight="bold">−1</text>
                  <text x="260" y="16" fill="#38bdf8" fontSize="11" fontFamily="monospace" fontWeight="bold">1</text>
                  <text x="344" y="16" fill="#cbd5e1" fontSize="10" fontFamily="monospace">+∞</text>

                  <text x="104" y="40" fill="#34d399" fontSize="13" fontFamily="monospace">+</text>
                  <text x="154" y="40" fill="#94a3b8" fontSize="11" fontFamily="monospace">0</text>
                  <text x="206" y="40" fill="#fb7185" fontSize="13" fontFamily="monospace">−</text>
                  <text x="262" y="40" fill="#94a3b8" fontSize="11" fontFamily="monospace">0</text>
                  <text x="308" y="40" fill="#34d399" fontSize="13" fontFamily="monospace">+</text>

                  <text x="54" y="104" fill="#94a3b8" fontSize="10" fontFamily="monospace">−∞</text>
                  <text x="153" y="64" fill="#6ee7b7" fontSize="12" fontFamily="monospace" fontWeight="bold">4</text>
                  <text x="260" y="105" fill="#fda4af" fontSize="12" fontFamily="monospace" fontWeight="bold">0</text>
                  <text x="344" y="64" fill="#94a3b8" fontSize="10" fontFamily="monospace">+∞</text>

                  <line x1="76" y1="98" x2="144" y2="64" stroke="#34d399" strokeWidth="1.8" markerEnd="url(#gUp)" className="landing-arrow-draw" />
                  <line x1="168" y1="64" x2="252" y2="98" stroke="#fb7185" strokeWidth="1.8" markerEnd="url(#gDn)" className="landing-arrow-draw" style={{ animationDelay: '180ms' }} />
                  <line x1="274" y1="98" x2="338" y2="64" stroke="#34d399" strokeWidth="1.8" markerEnd="url(#gUp)" className="landing-arrow-draw" style={{ animationDelay: '360ms' }} />
                </svg>
              </div>
            )}

            <p className="font-mono text-xs font-medium text-emerald-400">{curAi.result}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
