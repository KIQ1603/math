import * as THREE from 'three';
import {
  createConcreteTexture,
  createHazardStripeTexture,
  createIndustrialMetalTexture,
  createVabFacadeTexture,
} from './textures';

export interface LaunchComplexHandle {
  group: THREE.Group;
  swingArms: THREE.Group[];
  radarDishes: THREE.Object3D[];
  droneShip: THREE.Group;
  shockwaveMesh: THREE.Mesh;
  beaconLight: THREE.PointLight;
  beaconMeshes: THREE.Mesh[];
  strobeMeshes: THREE.Mesh[];
  oceanMat: THREE.ShaderMaterial;
  searchlightMat: THREE.ShaderMaterial;
  dispose: () => void;
}

const SEARCHLIGHT_VERT = `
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

const SEARCHLIGHT_FRAG = `
  uniform float uIntensity;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  void main() {
    if (uIntensity <= 0.01) discard;
    vec3 V = normalize(vViewPos);
    float softEdge = pow(abs(dot(normalize(vNormal), V)), 1.5);
    float fadeUp = pow(1.0 - vUv.y, 1.75) * smoothstep(0.0, 0.1, vUv.y);
    float alpha = softEdge * fadeUp * uIntensity * 0.22;
    gl_FragColor = vec4(vec3(0.88, 0.95, 1.0), alpha);
  }
`;

const TERRAIN_VERT = `
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TERRAIN_FRAG = `
  uniform vec3 uSunDir;
  varying vec3 vWorldPos;
  varying vec3 vNormal;

  // Fragment-level organic granite & forest canopy noise (eliminates smooth dark low-poly look)
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 L = normalize(uSunDir);
    float h = vWorldPos.y;
    float dist = length(vWorldPos.xz);

    // Multi-scale micro-detail rock/foliage grain
    float g1 = vnoise(vWorldPos.xz * 0.14);
    float g2 = vnoise(vWorldPos.xz * 0.48);
    float grain = g1 * 0.65 + g2 * 0.35;

    // Perturb normal slightly for rocky micro-relief
    N = normalize(N + vec3((g2 - 0.5) * 0.18, 0.0, (g1 - 0.5) * 0.18));
    float ndl = max(dot(N, L), 0.0);
    float slope = 1.0 - clamp(N.y, 0.0, 1.0);

    vec3 coastalSand = vec3(0.46, 0.42, 0.34);
    vec3 coastalBush = vec3(0.14, 0.27, 0.18);
    vec3 pineForest  = vec3(0.09, 0.21, 0.15);
    vec3 graniteRock = vec3(0.28, 0.31, 0.36);
    vec3 ridgeHighlight = vec3(0.46, 0.47, 0.50);

    vec3 baseCol = mix(coastalSand, coastalBush, smoothstep(0.4, 2.8, h));
    baseCol = mix(baseCol, pineForest, smoothstep(3.0, 11.0, h));
    baseCol = mix(baseCol, graniteRock, smoothstep(0.20, 0.52, slope + h * 0.012));
    baseCol = mix(baseCol, ridgeHighlight, smoothstep(26.0, 48.0, h) * 0.55);
    baseCol *= (0.78 + grain * 0.44);

    // Crisp 3/4 morning sunlight + clear blue sky ambient fill
    vec3 lit = baseCol * (vec3(0.28, 0.38, 0.52) + vec3(1.12, 1.04, 0.94) * ndl * 1.25);

    // Natural Rayleigh coastal blue atmospheric perspective on distant peaks
    float aerial = smoothstep(105.0, 385.0, dist);
    vec3 mistCol = mix(vec3(0.36, 0.58, 0.82), vec3(0.60, 0.80, 0.95), smoothstep(0.0, 48.0, h) * 0.5 + 0.35);
    lit = mix(lit, mistCol, aerial * 0.72);

    gl_FragColor = vec4(lit, 1.0);
  }
`;

/**
 * Deterministic multi-octave ridged FBM noise for realistic jagged coastal mountains & ridges.
 */
function ridgedFbm(x: number, z: number): number {
  let sum = 0;
  let amp = 0.56;
  let freq = 1.0;
  for (let o = 0; o < 4; o++) {
    const nx = x * freq;
    const nz = z * freq;
    const n =
      Math.sin(nx * 1.17 + Math.cos(nz * 0.83) * 1.4) *
      Math.cos(nz * 1.09 - Math.sin(nx * 0.91) * 1.2);
    const ridge = 1.0 - Math.abs(n);
    sum += ridge * ridge * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

/**
 * Builds a rich, living, architectural 3D PBR Coastal Spaceport & Launch Complex:
 * - 6-octave sparkling sunrise ocean shader with breaking surf & live engine fire reflection
 * - Continuous FBM sculpted coastal mountain range & sandy peninsula + 35+ coastal pine trees
 * - Detailed 4-sided X-braced Launch Tower with catwalks, bay lights, pipes, crane & 3 swing arms
 * - 4 tapered steel lattice lightning towers with red beacons & catenary wires
 * - Architectural Vehicle Assembly Building (VAB), Launch Control Center (LCC) & Helipad
 * - 2 animated parabolic Tracking Radar Dishes that physically track the rocket in flight!
 * - Stadium floodlight gantries, service trucks with blinking strobes, water tower & cryo farm
 */
export function buildLaunchComplex(): LaunchComplexHandle {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const concreteTex = createConcreteTexture();
  const vabTex = createVabFacadeTexture();
  const hazardTex = createHazardStripeTexture();
  const industrialMetalTex = createIndustrialMetalTexture();
  textures.push(concreteTex, vabTex, hazardTex, industrialMetalTex);

  // 3/4 front-side bright morning sun so mountains, tower, tanks & rocket show rich 3D sculpture!
  const sunDir = new THREE.Vector3(0.58, 0.38, 0.65).normalize();

  // --- Shared PBR Materials (calibrated to NEVER blow out to flat white!) ---
  const concreteDeckMat = trackMat(
    new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.88, metalness: 0.06 }),
  );
  const concreteWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3f4754, roughness: 0.92, metalness: 0.05 }),
  );
  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.62, metalness: 0.14 }),
  );
  const darkBlastSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.42, metalness: 0.84 }),
  );
  const towerOrangeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcc4622, roughness: 0.42, metalness: 0.52 }),
  );
  const towerSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x738296, roughness: 0.38, metalness: 0.78 }),
  );
  const industrialTankMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: industrialMetalTex,
      roughness: 0.48,
      metalness: 0.42,
    }),
  );
  const cryoWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2ccd8,
      roughness: 0.38,
      metalness: 0.24,
    }),
  );
  const vabFacadeMat = trackMat(
    new THREE.MeshStandardMaterial({ map: vabTex, roughness: 0.58, metalness: 0.32 }),
  );
  const glassCyanMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.15,
      roughness: 0.15,
      metalness: 0.4,
    }),
  );
  const warmWorkLightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffdfa8 }),
  );
  const beaconRedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  const amberStrobeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  const helipadGreenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x34d399 }));
  const pineLeafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x163228, roughness: 0.92, metalness: 0.02 }),
  );
  const pineTrunkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95, metalness: 0.0 }),
  );

  const terrainMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: { uSunDir: { value: sunDir.clone() } },
      vertexShader: TERRAIN_VERT,
      fragmentShader: TERRAIN_FRAG,
    }),
  );

  // =========================================================================
  // 1. LIVING 6-OCTAVE SUNRISE OCEAN WITH SURF & ROCKET FIRE REFLECTION
  // =========================================================================
  const oceanGeo = trackGeo(new THREE.CircleGeometry(900, 96));
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: sunDir.clone() },
        uOpacity: { value: 1.0 },
        uEngineGlow: { value: 0.0 },
      },
      transparent: true,
      depthWrite: true,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform float uOpacity;
        uniform float uEngineGlow;
        varying vec3 vWorldPos;

        // True organic 2D rotated FBM water waves (ZERO horizontal Venetian-blind stripes!)
        float hashW(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }
        float vnoiseW(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hashW(i), hashW(i + vec2(1.0, 0.0)), f.x),
            mix(hashW(i + vec2(0.0, 1.0)), hashW(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float waterHeight(vec2 p, float t) {
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          float h = 0.0;
          vec2 q = p * 0.11;
          h += (vnoiseW(q + vec2(t * 0.32, t * 0.18)) - 0.5) * 0.52;
          q = rot * q * 1.92;
          h += (vnoiseW(q + vec2(-t * 0.45, t * 0.28)) - 0.5) * 0.28;
          q = rot * q * 2.05;
          h += (vnoiseW(q + vec2(t * 0.62, -t * 0.48)) - 0.5) * 0.14;
          q = rot * q * 2.15;
          h += (vnoiseW(q + vec2(-t * 0.85, -t * 0.55)) - 0.5) * 0.07;
          return h;
        }
        vec3 waveData(vec2 p, float t) {
          float eps = 0.45;
          float h0 = waterHeight(p, t);
          float hx = waterHeight(p + vec2(eps, 0.0), t);
          float hz = waterHeight(p + vec2(0.0, eps), t);
          return vec3((hx - h0) / eps, (hz - h0) / eps, h0);
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float dist = length(p);

          vec3 wd = waveData(p, uTime);
          vec3 N = normalize(vec3(-wd.x * 0.55, 1.0, -wd.y * 0.55));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndv = max(dot(N, V), 0.0);
          float fresnel = pow(1.0 - ndv, 3.8);

          // Rich crystal-clear Pacific sapphire -> cobalt -> coastal turquoise shallows
          vec3 abyssSea   = vec3(0.012, 0.095, 0.26);
          vec3 midSea     = vec3(0.022, 0.20, 0.42);
          vec3 shallowSea = vec3(0.045, 0.42, 0.56);
          vec3 skyBlueRef = vec3(0.32, 0.64, 0.92);

          float coastal = smoothstep(115.0, 38.0, dist);
          float reef = smoothstep(56.0, 34.0, dist);
          vec3 baseWater = mix(abyssSea, midSea, coastal);
          baseWater = mix(baseWater, shallowSea, reef * 0.85);

          // Subsurface turquoise glow through sunlit wave crests + deeper sapphire troughs
          float crestLit = smoothstep(-0.25, 0.55, wd.z) * max(dot(N, uSunDir) * 0.5 + 0.5, 0.0);
          baseWater += vec3(0.02, 0.14, 0.20) * crestLit;

          vec3 col = mix(baseWater, skyBlueRef, fresnel * 0.46);

          // Crisp shimmering white-gold sunlight glints strictly in the narrow solar reflection path
          vec3 H = normalize(uSunDir + V);
          float crispGlint = pow(max(dot(N, H), 0.0), 280.0);
          float softGlint  = pow(max(dot(N, H), 0.0), 42.0);
          col += vec3(1.0, 0.97, 0.88) * crispGlint * 2.6;
          col += vec3(0.86, 0.92, 1.0) * softGlint * 0.16;

          // Subtle whitecap foam flecks on steep ocean swells
          float whitecap = smoothstep(0.46, 0.66, wd.z) * smoothstep(260.0, 45.0, dist);
          col = mix(col, vec3(0.88, 0.95, 1.0), whitecap * 0.22);

          // Live warm rocket fire reflection ONLY when engines actually ignite (uEngineGlow > 0)
          float padRefMask = exp(-pow(dist / 64.0, 1.8));
          vec3 padDir = normalize(vec3(0.0, 10.0, 0.0) - vWorldPos);
          vec3 Hpad = normalize(padDir + V);
          float padSpec = pow(max(dot(N, Hpad), 0.0), 36.0);
          col += vec3(1.0, 0.62, 0.26) * (0.06 + padSpec * 1.15) * padRefMask * uEngineGlow * 1.35;

          // Dynamic breaking white shoreline surf waves lapping around launch island
          float shoreDist = abs(dist - 44.5);
          float wave1 = sin(dist * 0.95 - uTime * 2.3 + wd.z * 3.5);
          float surf = smoothstep(7.5, 0.0, shoreDist) * smoothstep(0.1, 0.85, wave1);
          col = mix(col, vec3(0.92, 0.97, 1.0), surf * 0.58);

          // Crisp azure atmospheric horizon fade (far out so blue waves stay sharp)
          float horizonFade = smoothstep(860.0, 340.0, dist);
          vec3 horizonMist = vec3(0.54, 0.78, 0.95);
          col = mix(horizonMist, col, horizonFade);

          gl_FragColor = vec4(col, uOpacity);
        }
      `,
    }),
  );
  group.add(new THREE.Mesh(oceanGeo, oceanMat));

  // =========================================================================
  // 2. SCULPTED COASTAL ISLAND PENINSULA + CONTINUOUS RIDGED MOUNTAIN CHAIN
  // =========================================================================
  // High-detail organic coastal launch island (64x14 radial grid)
  const islandGeo = trackGeo(new THREE.CylinderGeometry(40, 52, 2.4, 64, 6));
  const iPos = islandGeo.attributes.position;
  for (let i = 0; i < iPos.count; i++) {
    const x = iPos.getX(i);
    const y = iPos.getY(i);
    const z = iPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 24) {
      const ang = Math.atan2(z, x);
      const cove =
        Math.sin(ang * 3 + 0.5) * 4.5 +
        Math.cos(ang * 7 - 0.8) * 2.4 +
        Math.sin(ang * 11) * 1.1;
      const scale = (r + cove) / r;
      const nx = x * scale;
      const nz = z * scale;
      iPos.setX(i, nx);
      iPos.setZ(i, nz);
      if (y > 0) {
        const edgeDrop = Math.max(0, (r - 27) * 0.075);
        const dune = ridgedFbm(nx * 0.06, nz * 0.06) * Math.min(1, (r - 24) / 14) * 1.4;
        iPos.setY(i, y - edgeDrop + dune * 0.4);
      }
    }
  }
  islandGeo.computeVertexNormals();
  const islandMesh = new THREE.Mesh(islandGeo, terrainMat);
  islandMesh.position.y = 0.5;
  islandMesh.receiveShadow = true;
  group.add(islandMesh);

  // Continuous 3D Ridged Coastal Mountain Range arcing behind the bay (140x36 mesh!)
  const mtW = 540;
  const mtD = 160;
  const mtGeo = trackGeo(new THREE.PlaneGeometry(mtW, mtD, 136, 36));
  mtGeo.rotateX(-Math.PI / 2);
  const mPos = mtGeo.attributes.position;

  for (let i = 0; i < mPos.count; i++) {
    const lx = mPos.getX(i); // -270..+270
    const lz = mPos.getZ(i); // -80..+80
    // Curve the mountain chain smoothly around the northern coastal bay
    const curveZ = -195 + (lx * lx) * 0.00145 + lz;
    const xNorm = lx / (mtW * 0.5);
    const zNorm = lz / (mtD * 0.5);

    const envelopeX = Math.max(0, 1 - Math.pow(Math.abs(xNorm), 2.8));
    const envelopeZ = Math.max(0, 1 - zNorm * zNorm);
    const ridgeH = ridgedFbm(lx * 0.017 + 2.4, curveZ * 0.018 - 1.1);
    const subPeak = ridgedFbm(lx * 0.042 - 1.5, curveZ * 0.045 + 3.2) * 0.32;

    // Dramatic alpine coastal peaks (up to 56 units high) sloping into misty foothills & sea
    const height = (ridgeH * 56 + subPeak * 18) * envelopeX * Math.pow(envelopeZ, 1.35) - 2.6;

    mPos.setX(i, lx);
    mPos.setY(i, height);
    mPos.setZ(i, curveZ);
  }
  mtGeo.computeVertexNormals();
  const mountainMesh = new THREE.Mesh(mtGeo, terrainMat);
  group.add(mountainMesh);

  // Organic coastal boulder & low scrub clusters tucked strictly along rocky shoreline edges
  const shrubGeo = trackGeo(new THREE.DodecahedronGeometry(0.95, 1));
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.95, metalness: 0.04, flatShading: true }),
  );
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + Math.sin(i * 4.3) * 0.14;
    const rad = 34.5 + (Math.sin(i * 7.1) * 0.5 + 0.5) * 5.2;
    const tx = Math.cos(a) * rad;
    const tz = Math.sin(a) * rad;
    if (tx < -10 && Math.abs(tz) < 10) continue;
    if (tx > 11 && tz < -6) continue; // Keep water tower & rear sightlines cleanly open

    const cluster = new THREE.Mesh(shrubGeo, i % 3 === 0 ? rockMat : pineLeafMat);
    const s = 0.65 + ((i * 31) % 10) * 0.07;
    cluster.position.set(tx, 1.15, tz);
    cluster.scale.set(s * 1.35, s * 0.68, s * 1.15);
    cluster.rotation.y = i * 1.1;
    group.add(cluster);
  }
  void pineTrunkMat;

  // =========================================================================
  // 3. CONCRETE LAUNCHPAD DECK, BLAST WALLS, STAIRS & FLAME TRENCH
  // =========================================================================
  const deckFlankGeo = trackGeo(new THREE.BoxGeometry(8.4, 1.8, 17.5));
  const leftFlank = new THREE.Mesh(deckFlankGeo, concreteDeckMat);
  leftFlank.position.set(-6.2, 2.3, 0);
  leftFlank.castShadow = true;
  leftFlank.receiveShadow = true;
  group.add(leftFlank);

  const rightFlank = new THREE.Mesh(deckFlankGeo, concreteDeckMat);
  rightFlank.position.set(6.2, 2.3, 0);
  rightFlank.castShadow = true;
  rightFlank.receiveShadow = true;
  group.add(rightFlank);

  const bridgeGeo = trackGeo(new THREE.BoxGeometry(4.4, 0.72, 5.4));
  for (const bz of [6.05, -6.05]) {
    const br = new THREE.Mesh(bridgeGeo, concreteDeckMat);
    br.position.set(0, 2.86, bz);
    br.receiveShadow = true;
    group.add(br);
  }

  const trenchFloorGeo = trackGeo(new THREE.BoxGeometry(23, 0.5, 22));
  const trenchFloor = new THREE.Mesh(trenchFloorGeo, concreteWallMat);
  trenchFloor.position.set(0, 1.55, 0);
  trenchFloor.receiveShadow = true;
  group.add(trenchFloor);

  // Industrial hazard blast curbs + concrete wall buttresses + steel safety deck guardrails
  const curbGeo = trackGeo(new THREE.BoxGeometry(20.6, 0.28, 0.34));
  const buttressGeo = trackGeo(new THREE.BoxGeometry(0.55, 1.85, 0.55));
  const railPostGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 6));
  const railBarGeo = trackGeo(new THREE.BoxGeometry(20.4, 0.04, 0.04));

  for (const cz of [8.6, -8.6]) {
    const curb = new THREE.Mesh(curbGeo, hazardMat);
    curb.position.set(0, 3.34, cz);
    group.add(curb);

    const rail = new THREE.Mesh(railBarGeo, towerSteelMat);
    rail.position.set(0, 3.92, cz);
    group.add(rail);

    for (let bx = -9.6; bx <= 9.6; bx += 2.4) {
      const but = new THREE.Mesh(buttressGeo, concreteWallMat);
      but.position.set(bx, 2.28, cz + (cz > 0 ? 0.22 : -0.22));
      group.add(but);

      const post = new THREE.Mesh(railPostGeo, towerSteelMat);
      post.position.set(bx, 3.65, cz);
      group.add(post);
    }
  }

  // Sloped Crawlerway ramp with twin steel crawler tracks & safety railings
  const rampGeo = trackGeo(new THREE.BoxGeometry(12.2, 0.6, 9.0));
  const leftRamp = new THREE.Mesh(rampGeo, concreteWallMat);
  leftRamp.position.set(-15.6, 2.02, 0);
  leftRamp.rotation.z = 0.14;
  leftRamp.receiveShadow = true;
  group.add(leftRamp);

  const trackStripGeo = trackGeo(new THREE.BoxGeometry(12.2, 0.09, 1.15));
  for (const tz of [-2.45, 2.45]) {
    const strip = new THREE.Mesh(trackStripGeo, darkBlastSteelMat);
    strip.position.set(-15.6, 2.36, tz);
    strip.rotation.z = 0.14;
    group.add(strip);
  }

  // Steel blast deflector wedge + water deluge spray manifold pipes inside flame trench
  const deflectorGeo = trackGeo(new THREE.CylinderGeometry(0.15, 2.4, 1.85, 4));
  deflectorGeo.rotateY(Math.PI / 4);
  const deflector = new THREE.Mesh(deflectorGeo, darkBlastSteelMat);
  deflector.position.set(0, 2.1, 0);
  deflector.scale.set(1.0, 0.85, 1.5);
  deflector.castShadow = true;
  deflector.receiveShadow = true;
  group.add(deflector);

  const delugePipeGeo = trackGeo(new THREE.TorusGeometry(2.65, 0.14, 10, 28));
  delugePipeGeo.rotateX(Math.PI / 2);
  const delugePipe = new THREE.Mesh(delugePipeGeo, towerSteelMat);
  delugePipe.position.set(0, 3.18, 0);
  group.add(delugePipe);

  // Heavy launch table & 4 hold-down clamp assemblies
  const tableRingGeo = trackGeo(new THREE.BoxGeometry(5.2, 0.45, 5.2));
  const tableRing = new THREE.Mesh(tableRingGeo, darkBlastSteelMat);
  tableRing.position.set(0, 3.05, 0);
  tableRing.castShadow = true;
  tableRing.receiveShadow = true;
  group.add(tableRing);

  const clampGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.95, 0.42));
  for (const [cx, cz] of [
    [-1.6, -0.85],
    [1.6, -0.85],
    [-1.6, 0.85],
    [1.6, 0.85],
  ] as [number, number][]) {
    const clamp = new THREE.Mesh(clampGeo, towerSteelMat);
    clamp.position.set(cx, 3.55, cz);
    clamp.castShadow = true;
    group.add(clamp);
  }

  // =========================================================================
  // 4. MONUMENTAL 4-SIDED X-BRACED LAUNCH TOWER + CATWALKS + BAY LIGHTS
  // =========================================================================
  const tower = new THREE.Group();
  tower.position.set(4.55, 3.2, -0.5);
  group.add(tower);

  const towerH = 15.6;
  const towerW = 2.4;
  const numBays = 10;
  const bayH = towerH / numBays;

  const colGeo = trackGeo(new THREE.CylinderGeometry(0.115, 0.135, towerH, 10));
  for (const [cx, cz] of [
    [-towerW / 2, -towerW / 2],
    [towerW / 2, -towerW / 2],
    [-towerW / 2, towerW / 2],
    [towerW / 2, towerW / 2],
  ] as [number, number][]) {
    const col = new THREE.Mesh(colGeo, towerOrangeMat);
    col.position.set(cx, towerH / 2, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    tower.add(col);
  }

  const horizGeo = trackGeo(new THREE.BoxGeometry(towerW, 0.095, 0.095));
  const diagLen = Math.hypot(towerW, bayH);
  const diagGeo = trackGeo(new THREE.BoxGeometry(diagLen, 0.06, 0.06));
  const diagAngle = Math.atan2(bayH, towerW);
  const catwalkGeo = trackGeo(new THREE.BoxGeometry(towerW + 0.45, 0.08, towerW + 0.45));
  const bayLampGeo = trackGeo(new THREE.BoxGeometry(0.65, 0.1, 0.16));

  for (let b = 0; b <= numBays; b++) {
    const y = b * bayH;

    // 4 horizontal perimeter beams
    for (const zPos of [towerW / 2, -towerW / 2]) {
      const hBeam = new THREE.Mesh(horizGeo, towerOrangeMat);
      hBeam.position.set(0, y, zPos);
      tower.add(hBeam);
    }
    for (const xPos of [towerW / 2, -towerW / 2]) {
      const sBeam = new THREE.Mesh(horizGeo, towerOrangeMat);
      sBeam.rotation.y = Math.PI / 2;
      sBeam.position.set(xPos, y, 0);
      tower.add(sBeam);
    }

    // Intermediate steel catwalk floors + warm glowing amber bay work-lights!
    if (b > 0 && b < numBays && b % 2 === 0) {
      const deck = new THREE.Mesh(catwalkGeo, darkBlastSteelMat);
      deck.position.set(0, y, 0);
      deck.receiveShadow = true;
      tower.add(deck);

      const bayLight = new THREE.Mesh(bayLampGeo, warmWorkLightMat);
      bayLight.position.set(-0.3, y - 0.12, towerW / 2 - 0.12);
      tower.add(bayLight);
    }

    // Full 4-sided X-bracing on Front, Back, Left & Right faces
    if (b < numBays) {
      const midY = y + bayH * 0.5;
      for (const zFace of [towerW / 2, -towerW / 2]) {
        const d1 = new THREE.Mesh(diagGeo, towerOrangeMat);
        d1.position.set(0, midY, zFace);
        d1.rotation.z = diagAngle;
        tower.add(d1);

        const d2 = new THREE.Mesh(diagGeo, towerOrangeMat);
        d2.position.set(0, midY, zFace);
        d2.rotation.z = -diagAngle;
        tower.add(d2);
      }
      for (const xFace of [towerW / 2, -towerW / 2]) {
        const d3 = new THREE.Mesh(diagGeo, towerOrangeMat);
        d3.rotation.y = Math.PI / 2;
        d3.position.set(xFace, midY, 0);
        d3.rotation.x = diagAngle;
        tower.add(d3);

        const d4 = new THREE.Mesh(diagGeo, towerOrangeMat);
        d4.rotation.y = Math.PI / 2;
        d4.position.set(xFace, midY, 0);
        d4.rotation.x = -diagAngle;
        tower.add(d4);
      }
    }
  }

  // Central enclosed elevator core + external frosted cryogenic vertical riser pipes
  const coreGeo = trackGeo(new THREE.BoxGeometry(0.96, towerH - 0.5, 0.96));
  const coreMesh = new THREE.Mesh(coreGeo, towerSteelMat);
  coreMesh.position.set(0.18, (towerH - 0.5) / 2, 0);
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  tower.add(coreMesh);

  const riserPipeGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, towerH - 1.2, 10));
  for (const rz of [-0.55, 0.55]) {
    const riser = new THREE.Mesh(riserPipeGeo, cryoWhiteMat);
    riser.position.set(-towerW / 2 - 0.16, (towerH - 1.2) / 2, rz);
    tower.add(riser);
  }

  // Top Command Deck + Detailed Hammerhead Crane (counterweight, jib, cable & hook!)
  const topDeckGeo = trackGeo(new THREE.BoxGeometry(towerW + 0.85, 0.36, towerW + 0.85));
  const topDeck = new THREE.Mesh(topDeckGeo, towerSteelMat);
  topDeck.position.set(0, towerH + 0.16, 0);
  topDeck.castShadow = true;
  tower.add(topDeck);

  const craneMastGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.28, 1.85, 10));
  const craneMast = new THREE.Mesh(craneMastGeo, towerSteelMat);
  craneMast.position.set(0.35, towerH + 1.05, 0);
  tower.add(craneMast);

  const craneBoomGeo = trackGeo(new THREE.BoxGeometry(6.4, 0.34, 0.44));
  const craneBoom = new THREE.Mesh(craneBoomGeo, towerOrangeMat);
  craneBoom.position.set(-1.1, towerH + 1.65, 0);
  craneBoom.castShadow = true;
  tower.add(craneBoom);

  const counterweightGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.72, 0.85));
  const counterweight = new THREE.Mesh(counterweightGeo, darkBlastSteelMat);
  counterweight.position.set(2.0, towerH + 1.52, 0);
  tower.add(counterweight);

  const cableGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 2.8, 6));
  const hoistCable = new THREE.Mesh(cableGeo, towerSteelMat);
  hoistCable.position.set(-3.4, towerH + 0.25, 0);
  tower.add(hoistCable);

  const beaconMeshes: THREE.Mesh[] = [];
  const beaconGeo = trackGeo(new THREE.SphereGeometry(0.2, 12, 12));
  const towerBeacon = new THREE.Mesh(beaconGeo, beaconRedMat);
  towerBeacon.position.set(0.35, towerH + 2.2, 0);
  tower.add(towerBeacon);
  beaconMeshes.push(towerBeacon);

  const beaconLight = new THREE.PointLight(0xff3b30, 7, 24, 1.7);
  beaconLight.position.set(4.9, 3.2 + towerH + 2.25, -0.5);
  group.add(beaconLight);

  // --- 3 Articulated Swing Arms (Windowed Crew Access Bridge + 2 Propellant Umbilicals) ---
  const swingArms: THREE.Group[] = [];
  const armConfigs = [
    { y: 6.48, len: 2.84, h: 0.56, d: 0.54, crew: true },
    { y: 4.45, len: 2.04, h: 0.26, d: 0.3, crew: false },
    { y: 2.45, len: 2.04, h: 0.24, d: 0.28, crew: false },
  ];
  for (const cfg of armConfigs) {
    const pivot = new THREE.Group();
    pivot.position.set(-towerW / 2, cfg.y, 0.5);
    tower.add(pivot);

    const armGeo = trackGeo(new THREE.BoxGeometry(cfg.len, cfg.h, cfg.d));
    const armMesh = new THREE.Mesh(armGeo, cfg.crew ? cryoWhiteMat : towerSteelMat);
    armMesh.position.set(-cfg.len / 2, 0, 0);
    armMesh.castShadow = true;
    pivot.add(armMesh);

    if (cfg.crew) {
      // Illuminated glass boarding windows along the Crew Access Arm
      const winStripGeo = trackGeo(new THREE.BoxGeometry(cfg.len * 0.72, 0.16, cfg.d + 0.04));
      const winStrip = new THREE.Mesh(winStripGeo, glassCyanMat);
      winStrip.position.set(-cfg.len / 2, 0.04, 0);
      pivot.add(winStrip);
    }

    const collarGeo = trackGeo(new THREE.BoxGeometry(0.34, cfg.h + 0.14, cfg.d + 0.14));
    const collar = new THREE.Mesh(collarGeo, darkBlastSteelMat);
    collar.position.set(-cfg.len, 0, 0);
    pivot.add(collar);

    swingArms.push(pivot);
  }

  // =========================================================================
  // 5. 4 TAPERED 3D STEEL LATTICE LIGHTNING TOWERS + CATENARY ARRESTOR WIRES
  // =========================================================================
  const mastH = 20.5;
  const mastLegGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.09, mastH, 6));
  const footGeo = trackGeo(new THREE.BoxGeometry(1.85, 1.35, 1.85));
  const mastCoords: [number, number][] = [
    [-13.0, -10.8],
    [13.0, -10.8],
    [13.0, 10.8],
    [-13.0, 10.8],
  ];

  for (const [mx, mz] of mastCoords) {
    const mGroup = new THREE.Group();
    mGroup.position.set(mx, 1.5, mz);
    group.add(mGroup);

    // Deep concrete anchor pier grounded firmly into island terrain
    const deepFoot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.1, 2.8, 2.1)),
      concreteWallMat,
    );
    deepFoot.position.y = -0.35;
    deepFoot.castShadow = true;
    mGroup.add(deepFoot);

    // 3 tapered legs forming a real triangular aerospace lattice mast
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(mastLegGeo, towerSteelMat);
      leg.position.set(Math.cos(a) * 0.42, mastH / 2, Math.sin(a) * 0.42);
      leg.rotation.z = Math.cos(a) * 0.025;
      leg.rotation.x = -Math.sin(a) * 0.025;
      leg.castShadow = true;
      mGroup.add(leg);
    }

    // Horizontal truss rings + full diagonal cross-braces on every bay!
    const stepH = 2.6;
    const braceStrutGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 5));
    for (let h = 1.6; h < mastH - 1.2; h += stepH) {
      const rad = 0.68 * (1 - (h / mastH) * 0.66);
      const ringGeo = trackGeo(new THREE.CylinderGeometry(rad, rad, 0.07, 3, 1, true));
      const ring = new THREE.Mesh(ringGeo, towerSteelMat);
      ring.position.y = h;
      mGroup.add(ring);

      for (let k = 0; k < 3; k++) {
        const a1 = (k / 3) * Math.PI * 2;
        const a2 = ((k + 1) / 3) * Math.PI * 2;
        const p1 = new THREE.Vector3(Math.cos(a1) * rad * 0.86, h, Math.sin(a1) * rad * 0.86);
        const p2 = new THREE.Vector3(Math.cos(a2) * rad * 0.78, h + stepH, Math.sin(a2) * rad * 0.78);
        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        const len = p1.distanceTo(p2);
        const strut = new THREE.Mesh(braceStrutGeo, towerSteelMat);
        strut.position.copy(mid);
        strut.scale.y = len;
        strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
        mGroup.add(strut);
      }
    }

    // Aviation orange top tip + red obstruction beacon
    const tipNeedle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.07, 1.6, 6)),
      towerOrangeMat,
    );
    tipNeedle.position.y = mastH + 0.6;
    mGroup.add(tipNeedle);

    const tipBeacon = new THREE.Mesh(beaconGeo, beaconRedMat);
    tipBeacon.position.y = mastH + 1.45;
    tipBeacon.scale.setScalar(0.75);
    mGroup.add(tipBeacon);
    beaconMeshes.push(tipBeacon);
  }
  void footGeo;

  // Sagging catenary lightning protection wires spanning all 4 towers
  const wireMat = trackMat(
    new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.42 }),
  );
  const topY = 1.5 + mastH;
  for (let i = 0; i < 4; i++) {
    const [x1, z1] = mastCoords[i];
    const [x2, z2] = mastCoords[(i + 1) % 4];
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 14; s++) {
      const t = s / 14;
      const sag = Math.sin(t * Math.PI) * 1.55;
      pts.push(new THREE.Vector3(x1 + (x2 - x1) * t, topY - sag, z1 + (z2 - z1) * t));
    }
    group.add(new THREE.Line(trackGeo(new THREE.BufferGeometry().setFromPoints(pts)), wireMat));
  }

  // =========================================================================
  // 6. ARCHITECTURAL VAB, LAUNCH CONTROL CENTER, HELIPAD & TRACKING RADARS
  // =========================================================================
  // Multi-tiered Vehicle Assembly Building (VAB) on left shoreline
  const vabGroup = new THREE.Group();
  vabGroup.position.set(-44, 1.2, -26);
  vabGroup.rotation.y = 0.34;
  group.add(vabGroup);

  const vabHighBay = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(13.5, 14.5, 11.5)),
    vabFacadeMat,
  );
  vabHighBay.position.y = 7.25;
  vabHighBay.castShadow = true;
  vabHighBay.receiveShadow = true;
  vabGroup.add(vabHighBay);

  const vabLowBay = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.5, 7.2, 9.5)),
    vabFacadeMat,
  );
  vabLowBay.position.set(10.5, 3.6, 0.5);
  vabLowBay.castShadow = true;
  vabGroup.add(vabLowBay);

  // Rooftop HVAC structures & aviation beacons on VAB
  const hvacGeo = trackGeo(new THREE.BoxGeometry(2.6, 1.1, 2.2));
  for (const hx of [-3.2, 2.8]) {
    const hvac = new THREE.Mesh(hvacGeo, towerSteelMat);
    hvac.position.set(hx, 15.05, 0);
    vabGroup.add(hvac);
  }
  const vabBeacon = new THREE.Mesh(beaconGeo, beaconRedMat);
  vabBeacon.position.set(-5.8, 15.1, 4.8);
  vabGroup.add(vabBeacon);
  beaconMeshes.push(vabBeacon);

  // Launch Control Center (LCC) with cantilevered sloped glowing firing-room glass
  const lccGroup = new THREE.Group();
  lccGroup.position.set(-24.5, 1.4, 13.5);
  lccGroup.rotation.y = 0.42;
  group.add(lccGroup);

  const lccBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.2, 3.2, 6.2)),
    concreteWallMat,
  );
  lccBase.position.y = 1.6;
  lccBase.castShadow = true;
  lccBase.receiveShadow = true;
  lccGroup.add(lccBase);

  const lccUpper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(10.0, 2.2, 7.0)),
    cryoWhiteMat,
  );
  lccUpper.position.set(0.3, 4.1, 0);
  lccUpper.castShadow = true;
  lccGroup.add(lccUpper);

  // Glowing cyan firing-room panoramic glass facing the rocket!
  const lccGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, 1.35, 6.2)),
    glassCyanMat,
  );
  lccGlass.position.set(5.32, 4.1, 0);
  lccGlass.rotation.z = -0.16;
  lccGroup.add(lccGlass);

  // Concrete Helipad beside LCC with painted landing circle & glowing green perimeter lights
  const heliPad = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.8, 4.1, 0.28, 28)),
    concreteDeckMat,
  );
  heliPad.position.set(-15.5, 1.55, 18.5);
  heliPad.receiveShadow = true;
  group.add(heliPad);

  const heliRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(2.4, 2.7, 32)),
    hazardMat,
  );
  heliRing.rotation.x = -Math.PI / 2;
  heliRing.position.set(-15.5, 1.71, 18.5);
  group.add(heliRing);

  const heliLightGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 8));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const hl = new THREE.Mesh(heliLightGeo, helipadGreenMat);
    hl.position.set(-15.5 + Math.cos(a) * 3.55, 1.76, 18.5 + Math.sin(a) * 3.55);
    group.add(hl);
  }

  // 2 Articulated Parabolic Telemetry Tracking Radar Dishes (actively track rocket in flight!)
  const radarDishes: THREE.Object3D[] = [];
  const dishPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.55, 0.09),
    new THREE.Vector2(1.15, 0.34),
    new THREE.Vector2(1.65, 0.72),
  ];
  const dishGeo = trackGeo(new THREE.LatheGeometry(dishPts, 24));
  dishGeo.rotateX(Math.PI / 2); // Open face pointing along +Z for lookAt()!
  const radarPedGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.68, 2.4, 12));
  const feedHornGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.25, 8));
  feedHornGeo.rotateX(Math.PI / 2);

  for (const [rx, ry, rz] of [
    [-21.5, 6.4, 13.5], // Rooftop of Launch Control Center
    [22.5, 1.5, 9.5], // Eastern coastal tracking station
  ] as [number, number, number][]) {
    const ped = new THREE.Mesh(radarPedGeo, concreteWallMat);
    ped.position.set(rx, ry + 1.2, rz);
    ped.castShadow = true;
    group.add(ped);

    const dishPivot = new THREE.Group();
    dishPivot.position.set(rx, ry + 2.65, rz);
    group.add(dishPivot);

    const dish = new THREE.Mesh(dishGeo, cryoWhiteMat);
    dish.castShadow = true;
    dishPivot.add(dish);

    const horn = new THREE.Mesh(feedHornGeo, darkBlastSteelMat);
    horn.position.z = 0.65;
    dishPivot.add(horn);

    radarDishes.push(dishPivot);
  }

  // =========================================================================
  // 7. CRYOGENIC SPHERICAL TANK FARM, WATER TOWER, FLOODLIGHTS & TRUCKS
  // =========================================================================
  const tankSphereGeo = trackGeo(new THREE.SphereGeometry(2.4, 28, 20));
  const tankLegGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 3.6, 8));
  for (const [tx, tz] of [
    [-21.0, -7.2],
    [-15.5, -12.8],
  ] as [number, number][]) {
    const tank = new THREE.Mesh(tankSphereGeo, cryoWhiteMat);
    tank.position.set(tx, 4.45, tz);
    tank.castShadow = true;
    tank.receiveShadow = true;
    group.add(tank);

    for (let l = 0; l < 4; l++) {
      const a = (l / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(tankLegGeo, towerSteelMat);
      leg.position.set(tx + Math.cos(a) * 1.55, 2.7, tz + Math.sin(a) * 1.55);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 13.5, 10));
  pipeGeo.rotateZ(Math.PI / 2);
  const pipe = new THREE.Mesh(pipeGeo, cryoWhiteMat);
  pipe.position.set(-14.0, 2.35, -7.2);
  group.add(pipe);

  // Sound-Suppression Water Tower (NASA LC-39A industrial steel structure — grounded & X-braced!)
  const waterTower = new THREE.Group();
  waterTower.position.set(17.5, 1.6, -13.2);
  group.add(waterTower);

  // Heavy concrete foundation slab anchored deep into the island (NEVER floats!)
  const wtPad = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.2, 3.6, 3.2, 12)),
    concreteWallMat,
  );
  wtPad.position.y = -1.35;
  wtPad.receiveShadow = true;
  waterTower.add(wtPad);

  // Weathered riveted steel water vessel with cobalt aerospace identification band
  const wtTank = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.15, 2.15, 3.9, 32)),
    industrialTankMat,
  );
  wtTank.position.y = 9.4;
  wtTank.castShadow = true;
  wtTank.receiveShadow = true;
  waterTower.add(wtTank);

  // Tapered steel bottom bowl & conical roof cap with ventilation cupola
  const wtBottom = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.15, 0.68, 1.15, 32)),
    towerSteelMat,
  );
  wtBottom.position.y = 6.9;
  waterTower.add(wtBottom);

  const wtCap = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(2.26, 0.95, 32)),
    towerSteelMat,
  );
  wtCap.position.y = 11.82;
  waterTower.add(wtCap);

  // Upper catwalk platform ring + safety handrail around tank base
  const wtCatwalk = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.42, 0.08, 8, 32)),
    darkBlastSteelMat,
  );
  wtCatwalk.rotation.x = Math.PI / 2;
  wtCatwalk.position.y = 7.45;
  waterTower.add(wtCatwalk);

  const wtHandrail = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.45, 0.035, 6, 32)),
    towerSteelMat,
  );
  wtHandrail.rotation.x = Math.PI / 2;
  wtHandrail.position.y = 8.1;
  waterTower.add(wtHandrail);

  // Central flanged steel downcomer water pipe + base pressure manifold valve block
  const wtRiser = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 7.6, 16)),
    darkBlastSteelMat,
  );
  wtRiser.position.y = 3.6;
  waterTower.add(wtRiser);

  const wtValve = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.5, 1.1, 1.5)),
    towerOrangeMat,
  );
  wtValve.position.y = 0.6;
  waterTower.add(wtValve);

  // 6 Steel Support Columns + Horizontal Ring Girders + Full Diagonal X-Bracing!
  const wtLegGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.17, 7.8, 10));
  const wtBraceGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6));
  for (let l = 0; l < 6; l++) {
    const a1 = (l / 6) * Math.PI * 2;
    const a2 = ((l + 1) / 6) * Math.PI * 2;
    const leg = new THREE.Mesh(wtLegGeo, towerSteelMat);
    leg.position.set(Math.cos(a1) * 1.85, 3.8, Math.sin(a1) * 1.85);
    leg.castShadow = true;
    waterTower.add(leg);

    // 2 tiers of cross X-bracing between adjacent support columns
    for (const [yBot, yTop] of [
      [0.4, 3.8],
      [3.8, 7.2],
    ] as [number, number][]) {
      const pA = new THREE.Vector3(Math.cos(a1) * 1.85, yBot, Math.sin(a1) * 1.85);
      const pB = new THREE.Vector3(Math.cos(a2) * 1.85, yTop, Math.sin(a2) * 1.85);
      const pC = new THREE.Vector3(Math.cos(a2) * 1.85, yBot, Math.sin(a2) * 1.85);
      const pD = new THREE.Vector3(Math.cos(a1) * 1.85, yTop, Math.sin(a1) * 1.85);

      for (const [u, v] of [
        [pA, pB],
        [pC, pD],
      ]) {
        const mid = u.clone().add(v).multiplyScalar(0.5);
        const len = u.distanceTo(v);
        const br = new THREE.Mesh(wtBraceGeo, darkBlastSteelMat);
        br.position.copy(mid);
        br.scale.y = len;
        br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().sub(u).normalize());
        waterTower.add(br);
      }
    }
  }
  for (const ry of [3.8, 7.2]) {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.85, 0.06, 6, 18)),
      darkBlastSteelMat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    waterTower.add(ring);
  }

  // 2 Aerospace Service & Fuel Tanker Vehicles with Headlights & Blinking Amber Strobes
  const strobeMeshes: THREE.Mesh[] = [];
  const truckBodyGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.85, 1.05));
  const truckCabGeo = trackGeo(new THREE.BoxGeometry(0.85, 0.9, 1.0));
  const strobeGeo = trackGeo(new THREE.SphereGeometry(0.12, 8, 8));

  for (const [vx, vz, rotY] of [
    [-19.5, 5.2, 0.15],
    [13.5, 6.2, -0.45],
  ] as [number, number, number][]) {
    const vGroup = new THREE.Group();
    vGroup.position.set(vx, 1.9, vz);
    vGroup.rotation.y = rotY;
    group.add(vGroup);

    const body = new THREE.Mesh(truckBodyGeo, cryoWhiteMat);
    body.castShadow = true;
    vGroup.add(body);

    const cab = new THREE.Mesh(truckCabGeo, darkBlastSteelMat);
    cab.position.set(1.5, 0.05, 0);
    vGroup.add(cab);

    const strobe = new THREE.Mesh(strobeGeo, amberStrobeMat);
    strobe.position.set(1.5, 0.62, 0);
    vGroup.add(strobe);
    strobeMeshes.push(strobe);
  }

  // 4 Detailed Multi-Lamp Stadium Floodlight Gantries + Volumetric Searchlight Shafts
  const searchlightMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: { uIntensity: { value: 1.0 } },
      vertexShader: SEARCHLIGHT_VERT,
      fragmentShader: SEARCHLIGHT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  const floodPoleGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.16, 5.2, 10));
  const floodBaseGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.45, 0.62));
  const floodCrossbarGeo = trackGeo(new THREE.BoxGeometry(1.55, 0.12, 0.14));
  const floodHousingGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.24, 0.24));
  const floodLensGeo = trackGeo(new THREE.PlaneGeometry(0.26, 0.18));
  const beamGeo = trackGeo(new THREE.CylinderGeometry(0.24, 3.0, 17.5, 20, 1, true));
  beamGeo.translate(0, 8.75, 0);

  const lampSpots: { pos: [number, number, number]; tiltX: number; tiltZ: number }[] = [
    { pos: [-9.5, 3.25, 7.6], tiltX: -0.42, tiltZ: -0.52 },
    { pos: [9.5, 3.25, 7.6], tiltX: -0.42, tiltZ: 0.52 },
    { pos: [-9.5, 3.25, -7.6], tiltX: 0.42, tiltZ: -0.52 },
    { pos: [9.5, 3.25, -7.6], tiltX: 0.42, tiltZ: 0.52 },
  ];
  for (const spot of lampSpots) {
    const fBase = new THREE.Mesh(floodBaseGeo, darkBlastSteelMat);
    fBase.position.set(spot.pos[0], spot.pos[1] + 0.15, spot.pos[2]);
    group.add(fBase);

    const pole = new THREE.Mesh(floodPoleGeo, darkBlastSteelMat);
    pole.position.set(spot.pos[0], spot.pos[1] + 2.6, spot.pos[2]);
    pole.castShadow = true;
    group.add(pole);

    const headGroup = new THREE.Group();
    headGroup.position.set(spot.pos[0], spot.pos[1] + 5.1, spot.pos[2]);
    headGroup.lookAt(0, 8.5, 0);
    group.add(headGroup);

    const bar = new THREE.Mesh(floodCrossbarGeo, towerSteelMat);
    headGroup.add(bar);

    for (const lx of [-0.54, -0.18, 0.18, 0.54]) {
      const housing = new THREE.Mesh(floodHousingGeo, darkBlastSteelMat);
      housing.position.set(lx, 0.16, 0);
      headGroup.add(housing);

      const lens = new THREE.Mesh(floodLensGeo, warmWorkLightMat);
      lens.position.set(lx, 0.16, 0.125);
      headGroup.add(lens);
    }

    const beam = new THREE.Mesh(beamGeo, searchlightMat);
    beam.position.set(spot.pos[0], spot.pos[1] + 4.9, spot.pos[2]);
    beam.rotation.set(spot.tiltX, 0, spot.tiltZ);
    group.add(beam);
  }

  // =========================================================================
  // 8. COASTAL CAUSEWAY BRIDGE, AUTONOMOUS DRONE SHIP & PATROL HELICOPTER
  // =========================================================================
  // Monumental concrete Causeway Bridge linking the island back toward the mainland bay
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(-42, 1.5, -18);
  bridgeGroup.rotation.y = 0.62;
  group.add(bridgeGroup);

  const causewayDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(110, 0.7, 4.2)),
    concreteWallMat,
  );
  causewayDeck.position.set(-55, 1.4, 0);
  bridgeGroup.add(causewayDeck);

  const pierGeo = trackGeo(new THREE.BoxGeometry(1.1, 4.2, 3.6));
  const roadLampGeo = trackGeo(new THREE.SphereGeometry(0.14, 6, 6));
  for (let p = 0; p < 8; p++) {
    const px = -12 - p * 13;
    const pier = new THREE.Mesh(pierGeo, concreteWallMat);
    pier.position.set(px, -0.6, 0);
    bridgeGroup.add(pier);

    const lamp = new THREE.Mesh(roadLampGeo, warmWorkLightMat);
    lamp.position.set(px, 2.55, 1.7);
    bridgeGroup.add(lamp);
  }

  // Autonomous Spaceport Drone Ship (ASDS) bobbing out in the sparkling coastal bay
  const droneShip = new THREE.Group();
  droneShip.position.set(56, 0.35, 22);
  droneShip.rotation.y = -0.35;
  group.add(droneShip);

  const bargeHull = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(16, 1.1, 9.2)),
    darkBlastSteelMat,
  );
  bargeHull.castShadow = true;
  bargeHull.receiveShadow = true;
  droneShip.add(bargeHull);

  const targetCircle = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(2.6, 3.05, 32)),
    hazardMat,
  );
  targetCircle.rotation.x = -Math.PI / 2;
  targetCircle.position.y = 0.57;
  droneShip.add(targetCircle);

  const xBarGeo = trackGeo(new THREE.BoxGeometry(4.4, 0.04, 0.38));
  const x1 = new THREE.Mesh(xBarGeo, hazardMat);
  x1.position.y = 0.58;
  x1.rotation.y = Math.PI / 4;
  droneShip.add(x1);
  const x2 = new THREE.Mesh(xBarGeo, hazardMat);
  x2.position.y = 0.58;
  x2.rotation.y = -Math.PI / 4;
  droneShip.add(x2);

  // Corner thruster pods & deck lights on Drone Ship
  const thrusterPodGeo = trackGeo(new THREE.BoxGeometry(1.2, 1.2, 1.2));
  for (const [bx, bz] of [
    [-7.2, -3.9],
    [7.2, -3.9],
    [-7.2, 3.9],
    [7.2, 3.9],
  ] as [number, number][]) {
    const pod = new THREE.Mesh(thrusterPodGeo, towerSteelMat);
    pod.position.set(bx, 0.75, bz);
    droneShip.add(pod);

    const bLight = new THREE.Mesh(heliLightGeo, glassCyanMat);
    bLight.position.set(bx, 1.48, bz);
    droneShip.add(bLight);
  }

  // 3D Expanding Ignition Acoustic Shockwave Ring across launchpad deck
  const shockwaveGeo = trackGeo(new THREE.RingGeometry(1.4, 2.6, 48));
  shockwaveGeo.rotateX(-Math.PI / 2);
  const shockwaveMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const shockwaveMesh = new THREE.Mesh(shockwaveGeo, shockwaveMat);
  shockwaveMesh.position.set(0, 3.45, 0);
  group.add(shockwaveMesh);

  return {
    group,
    swingArms,
    radarDishes,
    droneShip,
    shockwaveMesh,
    beaconLight,
    beaconMeshes,
    strobeMeshes,
    oceanMat,
    searchlightMat,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
