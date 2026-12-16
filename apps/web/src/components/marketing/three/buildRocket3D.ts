import * as THREE from 'three';
import { createGlowFlareTexture, createRocketHullTextures } from './textures';

export interface Rocket3DHandle {
  root: THREE.Group;
  leftBooster: THREE.Group;
  rightBooster: THREE.Group;
  strutsGroup: THREE.Group;
  leftFairing: THREE.Group;
  rightFairing: THREE.Group;
  leftSolarWing: THREE.Group;
  rightSolarWing: THREE.Group;
  mainPlumeMat: THREE.ShaderMaterial;
  outerPlumeMat: THREE.ShaderMaterial;
  boosterPlumeMat: THREE.ShaderMaterial;
  mainPlumeMesh: THREE.Mesh;
  outerPlumeMesh: THREE.Mesh;
  leftPlumeMesh: THREE.Mesh;
  rightPlumeMesh: THREE.Mesh;
  leftRcsMesh: THREE.Mesh;
  rightRcsMesh: THREE.Mesh;
  engineFlareSprite: THREE.Sprite;
  vaporConeMat: THREE.ShaderMaterial;
  vaporConeMesh: THREE.Mesh;
  aeroHeatMat: THREE.ShaderMaterial;
  aeroHeatMesh: THREE.Mesh;
  engineBellMat: THREE.MeshStandardMaterial;
  engineLight: THREE.PointLight;
  dispose: () => void;
}

const PLUME_VERT = `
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

const PLUME_INNER_FRAG = `
  uniform float uTime;
  uniform float uThrottle;
  uniform float uVacuum;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  void main() {
    if (uThrottle <= 0.01) discard;
    float axial = clamp(1.0 - vUv.y, 0.0, 1.0);

    vec3 V = normalize(vViewPos);
    float edge = pow(abs(dot(normalize(vNormal), V)), 0.78);

    float turb = 0.92 + 0.08 * sin(uTime * 54.0 + axial * 24.0) * cos(uTime * 31.0 - axial * 12.0);
    float diamonds = pow(max(0.0, sin(axial * 36.0 - uTime * 26.0)), 4.0) * exp(-axial * 2.4) * (1.0 - uVacuum * 0.82);

    vec3 hotCore = mix(vec3(1.0, 0.99, 0.95), vec3(0.88, 0.97, 1.0), uVacuum * 0.7);
    vec3 midFlame = mix(vec3(1.0, 0.68, 0.22), vec3(0.36, 0.76, 1.0), uVacuum);
    vec3 tailCol = mix(vec3(0.95, 0.32, 0.08), vec3(0.48, 0.34, 1.0), uVacuum);

    vec3 col = mix(hotCore, midFlame, smoothstep(0.02, 0.36, axial));
    col = mix(col, tailCol, smoothstep(0.36, 0.96, axial));
    col += vec3(1.0, 0.96, 0.88) * diamonds * 1.9;

    float fadeTail = pow(1.0 - axial, 1.22);
    float fadeNozzle = smoothstep(0.0, 0.035, axial);
    float alpha = edge * fadeTail * fadeNozzle * uThrottle * turb * mix(0.96, 0.74, uVacuum);

    gl_FragColor = vec4(col * (1.58 + diamonds * 0.95), alpha);
  }
`;

const PLUME_OUTER_FRAG = `
  uniform float uTime;
  uniform float uThrottle;
  uniform float uVacuum;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  void main() {
    if (uThrottle <= 0.01) discard;
    float axial = clamp(1.0 - vUv.y, 0.0, 1.0);

    vec3 V = normalize(vViewPos);
    float edge = pow(abs(dot(normalize(vNormal), V)), 1.35);
    float wave = 0.88 + 0.12 * sin(vUv.x * 18.0 + uTime * 22.0 - axial * 16.0);

    vec3 seaGlow = mix(vec3(1.0, 0.56, 0.18), vec3(0.82, 0.22, 0.05), axial);
    vec3 vacGlow = mix(vec3(0.32, 0.74, 1.0), vec3(0.54, 0.28, 0.96), axial);
    vec3 col = mix(seaGlow, vacGlow, uVacuum);

    float fadeTail = pow(1.0 - axial, 1.55);
    float fadeTop = smoothstep(0.0, 0.08, axial);
    float alpha = edge * fadeTail * fadeTop * uThrottle * wave * mix(0.44, 0.58, uVacuum);

    gl_FragColor = vec4(col * 1.22, alpha);
  }
`;

const VAPOR_CONE_VERT = `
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

const VAPOR_CONE_FRAG = `
  uniform float uIntensity;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  void main() {
    if (uIntensity <= 0.01) discard;
    vec3 V = normalize(vViewPos);
    float rim = 1.0 - abs(dot(normalize(vNormal), V));
    float band = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.28, vUv.y);
    float shockWave = 0.75 + 0.25 * sin(vUv.x * 32.0 + uTime * 18.0) * cos(vUv.y * 14.0 - uTime * 12.0);
    float alpha = (0.38 + rim * 0.62) * band * uIntensity * shockWave * 0.74;
    gl_FragColor = vec4(vec3(0.94, 0.98, 1.0), alpha);
  }
`;

const AERO_HEAT_FRAG = `
  uniform float uIntensity;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  void main() {
    if (uIntensity <= 0.01) discard;
    vec3 V = normalize(vViewPos);
    float rim = pow(1.0 - abs(dot(normalize(vNormal), V)), 2.2);
    float noseBias = smoothstep(0.25, 1.0, vUv.y);
    float flicker = 0.88 + 0.12 * sin(uTime * 34.0 + vUv.x * 20.0);
    vec3 col = mix(vec3(1.0, 0.42, 0.14), vec3(1.0, 0.86, 0.56), noseBias);
    float alpha = rim * noseBias * uIntensity * flicker * 0.68;
    gl_FragColor = vec4(col * 1.4, alpha);
  }
`;

/**
 * Monumental 3D PBR Triple-Core Heavy-Lift Orbital Rocket:
 * - Bump-mapped aluminum-lithium panel hull + external clamped LOX conduits
 * - Open-frame 3D waffle-lattice titanium grid fins + contoured landing legs
 * - 19-engine cluster (9 core Octaweb + 5 per side booster)
 * - Splittable 2-piece Payload Fairing clamshells revealing a gleaming Golden MLI
 *   Orbital Satellite with unfolding photovoltaic solar arrays in deep space!
 */
export function buildRocket3D(): Rocket3DHandle {
  const root = new THREE.Group();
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

  const { albedo: hullAlbedo, bump: hullBump } = createRocketHullTextures();
  const flareTex = createGlowFlareTexture();
  textures.push(hullAlbedo, hullBump, flareTex);

  const hullMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: hullAlbedo,
      bumpMap: hullBump,
      bumpScale: 0.032,
      color: 0xe2e8f0,
      roughness: 0.3,
      metalness: 0.28,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    }),
  );

  // Double-sided fairing material so inside wall renders cleanly when clamshells split in space!
  const fairingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: hullAlbedo,
      bumpMap: hullBump,
      bumpScale: 0.028,
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.28,
      clearcoat: 0.58,
      clearcoatRoughness: 0.2,
      side: THREE.DoubleSide,
    }),
  );

  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.46,
      metalness: 0.54,
    }),
  );

  const titaniumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b778a,
      roughness: 0.28,
      metalness: 0.92,
    }),
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce4ee,
      roughness: 0.16,
      metalness: 0.96,
    }),
  );

  const goldFoilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      emissive: 0x713f12,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.94,
    }),
  );

  const solarCellMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0c4a6e,
      emissive: 0x0369a1,
      emissiveIntensity: 0.38,
      roughness: 0.16,
      metalness: 0.82,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    }),
  );

  const engineBellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b5565,
      emissive: 0xff5a1f,
      emissiveIntensity: 0.0,
      roughness: 0.26,
      metalness: 0.92,
    }),
  );

  const sapphireMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1d4ed8,
      roughness: 0.22,
      metalness: 0.38,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide,
    }),
  );

  const visorGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.65,
      roughness: 0.1,
      metalness: 0.15,
    }),
  );

  const nozzleInnerGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe4ad }));

  // Contoured De Laval engine bell
  const bellPts = [
    new THREE.Vector2(0.065, 0.42),
    new THREE.Vector2(0.09, 0.32),
    new THREE.Vector2(0.14, 0.17),
    new THREE.Vector2(0.185, 0.0),
  ];
  const engineBellGeo = trackGeo(new THREE.LatheGeometry(bellPts, 20));
  const engineThroatGeo = trackGeo(new THREE.CircleGeometry(0.145, 14));
  engineThroatGeo.rotateX(Math.PI / 2);

  const addEngineBell = (parent: THREE.Object3D, x: number, y: number, z: number, scale = 1) => {
    const bell = new THREE.Mesh(engineBellGeo, engineBellMat);
    bell.position.set(x, y, z);
    bell.scale.setScalar(scale);
    bell.castShadow = true;
    parent.add(bell);

    const throat = new THREE.Mesh(engineThroatGeo, nozzleInnerGlowMat);
    throat.position.set(x, y + 0.035 * scale, z);
    throat.scale.setScalar(scale);
    parent.add(throat);
  };

  // Detailed Contoured Carbon Landing Legs + Hydraulic Deployment Pistons
  const legShieldGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.13, 2.2, 4));
  legShieldGeo.rotateY(Math.PI / 4);
  const legPistonGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.45, 8));
  const legBracketGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.24, 0.16));

  const addLandingLegs = (parent: THREE.Object3D, radius: number) => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const legGroup = new THREE.Group();
      legGroup.position.set(Math.cos(a) * (radius + 0.02), 1.48, Math.sin(a) * (radius + 0.02));
      legGroup.rotation.y = -a + Math.PI / 2;

      const shield = new THREE.Mesh(legShieldGeo, carbonMat);
      shield.scale.set(1.15, 1.0, 0.45);
      shield.rotation.x = 0.055;
      shield.castShadow = true;
      legGroup.add(shield);

      const piston = new THREE.Mesh(legPistonGeo, chromeMat);
      piston.position.set(0, 0.12, -0.04);
      legGroup.add(piston);

      const bracket = new THREE.Mesh(legBracketGeo, titaniumMat);
      bracket.position.set(0, -1.04, -0.02);
      legGroup.add(bracket);

      parent.add(legGroup);
    }
  };

  // Real 3D Open-Frame Waffle-Lattice Titanium Grid Fins
  const finFrameLongGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.07, 0.022));
  const finFrameSideGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.07, 0.28));
  const finMountGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.18, 10));
  finMountGeo.rotateZ(Math.PI / 2);

  const addGridFins = (parent: THREE.Object3D, radius: number, yPos: number) => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const finGroup = new THREE.Group();
      finGroup.position.set(Math.cos(a) * (radius + 0.2), yPos, Math.sin(a) * (radius + 0.2));
      finGroup.rotation.y = -a;

      for (const fz of [-0.13, -0.045, 0.045, 0.13]) {
        const bar = new THREE.Mesh(finFrameLongGeo, titaniumMat);
        bar.position.z = fz;
        finGroup.add(bar);
      }
      for (const fx of [-0.17, -0.055, 0.055, 0.17]) {
        const bar = new THREE.Mesh(finFrameSideGeo, titaniumMat);
        bar.position.x = fx;
        finGroup.add(bar);
      }
      const shaft = new THREE.Mesh(finMountGeo, carbonMat);
      shaft.position.set(-0.22, 0, 0);
      finGroup.add(shaft);

      parent.add(finGroup);
    }
  };

  const conduitGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 5.45, 10));
  const clampBandGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.08, 0.12));

  const addClampedConduit = (parent: THREE.Object3D, x: number, z: number, heightScale = 1) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(x, 3.35, z);
    cGroup.scale.y = heightScale;

    const pipe = new THREE.Mesh(conduitGeo, titaniumMat);
    cGroup.add(pipe);

    for (let cy = -2.2; cy <= 2.2; cy += 0.88) {
      const clamp = new THREE.Mesh(clampBandGeo, carbonMat);
      clamp.position.y = cy;
      cGroup.add(clamp);
    }
    parent.add(cGroup);
  };

  // =========================================================================
  // 1. CENTRAL CORE STAGE + INTERSTAGE + GOLD MLI + ORBITAL SATELLITE PAYLOAD
  // =========================================================================
  const coreGroup = new THREE.Group();
  root.add(coreGroup);

  const coreTankGeo = trackGeo(new THREE.CylinderGeometry(0.54, 0.56, 5.85, 48));
  const coreTank = new THREE.Mesh(coreTankGeo, hullMat);
  coreTank.position.y = 3.34;
  coreTank.castShadow = true;
  coreTank.receiveShadow = true;
  coreGroup.add(coreTank);

  addClampedConduit(coreGroup, 0.0, 0.57, 1.0);
  addClampedConduit(coreGroup, 0.0, -0.57, 1.0);

  const interstageGeo = trackGeo(new THREE.CylinderGeometry(0.548, 0.548, 0.82, 48));
  const interstage = new THREE.Mesh(interstageGeo, carbonMat);
  interstage.position.y = 6.66;
  interstage.castShadow = true;
  interstage.receiveShadow = true;
  coreGroup.add(interstage);

  const ribGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.8, 0.032));
  for (let r = 0; r < 12; r++) {
    const a = (r / 12) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, titaniumMat);
    rib.position.set(Math.cos(a) * 0.555, 6.66, Math.sin(a) * 0.555);
    rib.rotation.y = -a;
    coreGroup.add(rib);
  }

  const goldBandGeo = trackGeo(new THREE.CylinderGeometry(0.553, 0.553, 0.14, 44));
  const goldBand = new THREE.Mesh(goldBandGeo, goldFoilMat);
  goldBand.position.y = 7.06;
  coreGroup.add(goldBand);

  const flangeRingGeo = trackGeo(new THREE.TorusGeometry(0.56, 0.03, 10, 40));
  flangeRingGeo.rotateX(Math.PI / 2);
  const flangeRing = new THREE.Mesh(flangeRingGeo, chromeMat);
  flangeRing.position.y = 7.14;
  coreGroup.add(flangeRing);

  const stage2Geo = trackGeo(new THREE.CylinderGeometry(0.54, 0.54, 0.96, 48));
  const stage2 = new THREE.Mesh(stage2Geo, hullMat);
  stage2.position.y = 7.6;
  stage2.castShadow = true;
  coreGroup.add(stage2);

  // --- Gleaming Golden MLI Orbital Satellite Payload inside the Fairing! ---
  const satGroup = new THREE.Group();
  satGroup.position.y = 8.12;
  coreGroup.add(satGroup);

  const adapterGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.48, 0.34, 24));
  const adapter = new THREE.Mesh(adapterGeo, carbonMat);
  adapter.position.y = 0.17;
  satGroup.add(adapter);

  const satBusGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.34, 1.15, 8));
  const satBus = new THREE.Mesh(satBusGeo, goldFoilMat);
  satBus.position.y = 0.9;
  satGroup.add(satBus);

  const satOpticGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.38, 20));
  const satOptic = new THREE.Mesh(satOpticGeo, chromeMat);
  satOptic.position.y = 1.64;
  satGroup.add(satOptic);

  const satLensGeo = trackGeo(new THREE.SphereGeometry(0.14, 16, 12));
  const satLens = new THREE.Mesh(satLensGeo, visorGlowMat);
  satLens.position.y = 1.82;
  satGroup.add(satLens);

  // Twin Articulated Solar Wing Arrays (deploy cleanly in space after fairing jettison!)
  const solarPanelGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.035, 0.62));
  const solarFrameGeo = trackGeo(new THREE.BoxGeometry(2.16, 0.025, 0.66));

  const createSolarWing = (dir: 1 | -1) => {
    const pivot = new THREE.Group();
    pivot.position.set(dir * 0.34, 0.92, 0);
    // Start folded vertically against satellite bus inside fairing
    pivot.scale.set(0.01, 1, 1);
    satGroup.add(pivot);

    const frame = new THREE.Mesh(solarFrameGeo, chromeMat);
    frame.position.x = dir * 1.12;
    pivot.add(frame);

    const panel = new THREE.Mesh(solarPanelGeo, solarCellMat);
    panel.position.x = dir * 1.12;
    pivot.add(panel);
    return pivot;
  };
  const leftSolarWing = createSolarWing(-1);
  const rightSolarWing = createSolarWing(1);

  // --- Splittable 2-Piece Aerodynamic Ogive Payload Fairing Clamshells ---
  const fairingPts = [
    new THREE.Vector2(0.54, 8.05),
    new THREE.Vector2(0.625, 8.28),
    new THREE.Vector2(0.635, 8.88),
    new THREE.Vector2(0.56, 9.48),
    new THREE.Vector2(0.41, 9.98),
    new THREE.Vector2(0.21, 10.4),
    new THREE.Vector2(0.05, 10.64),
    new THREE.Vector2(0.0, 10.68),
  ];

  const leftFairing = new THREE.Group();
  const rightFairing = new THREE.Group();
  coreGroup.add(leftFairing);
  coreGroup.add(rightFairing);

  const leftFairingGeo = trackGeo(new THREE.LatheGeometry(fairingPts, 28, Math.PI, Math.PI));
  const rightFairingGeo = trackGeo(new THREE.LatheGeometry(fairingPts, 28, 0, Math.PI));

  const leftFairingMesh = new THREE.Mesh(leftFairingGeo, fairingMat);
  leftFairingMesh.castShadow = true;
  leftFairingMesh.receiveShadow = true;
  leftFairing.add(leftFairingMesh);

  const rightFairingMesh = new THREE.Mesh(rightFairingGeo, fairingMat);
  rightFairingMesh.castShadow = true;
  rightFairingMesh.receiveShadow = true;
  rightFairing.add(rightFairingMesh);

  const leftStripeGeo = trackGeo(new THREE.CylinderGeometry(0.64, 0.638, 0.24, 24, 1, true, Math.PI, Math.PI));
  const rightStripeGeo = trackGeo(new THREE.CylinderGeometry(0.64, 0.638, 0.24, 24, 1, true, 0, Math.PI));

  const lStripe = new THREE.Mesh(leftStripeGeo, sapphireMat);
  lStripe.position.y = 8.58;
  leftFairing.add(lStripe);

  const rStripe = new THREE.Mesh(rightStripeGeo, sapphireMat);
  rStripe.position.y = 8.58;
  rightFairing.add(rStripe);

  // Octaweb dark thermal engine skirt + 9-ENGINE CORE CLUSTER
  const skirtGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.52, 0.44, 36));
  const skirt = new THREE.Mesh(skirtGeo, carbonMat);
  skirt.position.y = 0.44;
  coreGroup.add(skirt);

  addEngineBell(coreGroup, 0, -0.02, 0, 1.05);
  for (let e = 0; e < 8; e++) {
    const a = (e / 8) * Math.PI * 2;
    addEngineBell(coreGroup, Math.cos(a) * 0.34, 0.04, Math.sin(a) * 0.34, 0.78);
  }

  addLandingLegs(coreGroup, 0.54);
  addGridFins(coreGroup, 0.54, 6.28);

  // =========================================================================
  // 2. SEPARABLE 3D SIDE BOOSTERS (5-ENGINE CLUSTERS + WAFFLE FINS + RCS)
  // =========================================================================
  const boosterTankGeo = trackGeo(new THREE.CylinderGeometry(0.43, 0.45, 5.72, 40));
  const boosterNosePts = [
    new THREE.Vector2(0.43, 0.0),
    new THREE.Vector2(0.39, 0.42),
    new THREE.Vector2(0.28, 0.88),
    new THREE.Vector2(0.14, 1.24),
    new THREE.Vector2(0.02, 1.44),
    new THREE.Vector2(0.0, 1.46),
  ];
  const boosterNoseGeo = trackGeo(new THREE.LatheGeometry(boosterNosePts, 36));
  const boosterSkirtGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.42, 0.36, 28));
  const boosterBandGeo = trackGeo(new THREE.CylinderGeometry(0.438, 0.438, 0.22, 36));
  const rcsJetGeo = trackGeo(new THREE.ConeGeometry(0.22, 1.45, 14, 1, true));
  const rcsJetMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const createSideBooster = (xOffset: number, sideSign: 1 | -1) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(xOffset, 0, 0);

    const tank = new THREE.Mesh(boosterTankGeo, hullMat);
    tank.position.y = 3.26;
    tank.castShadow = true;
    tank.receiveShadow = true;
    bGroup.add(tank);

    addClampedConduit(bGroup, sideSign * 0.45, 0, 0.94);

    const nose = new THREE.Mesh(boosterNoseGeo, hullMat);
    nose.position.y = 6.12;
    nose.castShadow = true;
    bGroup.add(nose);

    const band = new THREE.Mesh(boosterBandGeo, carbonMat);
    band.position.y = 6.02;
    bGroup.add(band);

    const bSkirt = new THREE.Mesh(boosterSkirtGeo, carbonMat);
    bSkirt.position.y = 0.42;
    bGroup.add(bSkirt);

    addEngineBell(bGroup, 0, 0.0, 0, 0.9);
    for (let e = 0; e < 4; e++) {
      const a = (e / 4) * Math.PI * 2 + Math.PI / 4;
      addEngineBell(bGroup, Math.cos(a) * 0.25, 0.05, Math.sin(a) * 0.25, 0.68);
    }

    addLandingLegs(bGroup, 0.43);
    addGridFins(bGroup, 0.43, 5.88);

    const rcsMesh = new THREE.Mesh(rcsJetGeo, rcsJetMat);
    rcsMesh.position.set(-sideSign * 0.95, 6.22, 0);
    rcsMesh.rotation.z = sideSign * (Math.PI / 2);
    rcsMesh.visible = false;
    bGroup.add(rcsMesh);

    return { bGroup, rcsMesh };
  };

  const { bGroup: leftBooster, rcsMesh: leftRcsMesh } = createSideBooster(-1.16, -1);
  const { bGroup: rightBooster, rcsMesh: rightRcsMesh } = createSideBooster(1.16, 1);
  root.add(leftBooster);
  root.add(rightBooster);

  const strutsGroup = new THREE.Group();
  root.add(strutsGroup);
  const strutGeo = trackGeo(new THREE.BoxGeometry(2.36, 0.14, 0.2));
  const diagStrutGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8));
  for (const sy of [1.1, 5.75]) {
    const s = new THREE.Mesh(strutGeo, titaniumMat);
    s.position.y = sy;
    strutsGroup.add(s);

    for (const side of [-1, 1]) {
      const brace = new THREE.Mesh(diagStrutGeo, chromeMat);
      brace.position.set(side * 0.78, sy - 0.28, 0);
      brace.rotation.z = side * 0.62;
      strutsGroup.add(brace);
    }
  }

  // =========================================================================
  // 3. DUAL-SHELL VOLUMETRIC EXHAUST PLUMES + ENGINE FLARE + SHOCK CONES
  // =========================================================================
  const mainPlumeGeo = trackGeo(new THREE.CylinderGeometry(0.54, 0.12, 8.8, 32, 14, true));
  mainPlumeGeo.translate(0, -4.4, 0);

  const mainPlumeMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uThrottle: { value: 0 },
        uVacuum: { value: 0 },
      },
      vertexShader: PLUME_VERT,
      fragmentShader: PLUME_INNER_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );

  const mainPlumeMesh = new THREE.Mesh(mainPlumeGeo, mainPlumeMat);
  mainPlumeMesh.position.y = 0.02;
  coreGroup.add(mainPlumeMesh);

  const outerPlumeGeo = trackGeo(new THREE.CylinderGeometry(0.68, 1.48, 11.4, 32, 12, true));
  outerPlumeGeo.translate(0, -5.7, 0);

  const outerPlumeMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uThrottle: { value: 0 },
        uVacuum: { value: 0 },
      },
      vertexShader: PLUME_VERT,
      fragmentShader: PLUME_OUTER_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );

  const outerPlumeMesh = new THREE.Mesh(outerPlumeGeo, outerPlumeMat);
  outerPlumeMesh.position.y = 0.05;
  coreGroup.add(outerPlumeMesh);

  const boosterPlumeGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.09, 6.8, 24, 10, true));
  boosterPlumeGeo.translate(0, -3.4, 0);

  const boosterPlumeMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uThrottle: { value: 0 },
        uVacuum: { value: 0 },
      },
      vertexShader: PLUME_VERT,
      fragmentShader: PLUME_INNER_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );

  const leftPlumeMesh = new THREE.Mesh(boosterPlumeGeo, boosterPlumeMat);
  leftPlumeMesh.position.y = 0.02;
  leftBooster.add(leftPlumeMesh);

  const rightPlumeMesh = new THREE.Mesh(boosterPlumeGeo, boosterPlumeMat);
  rightPlumeMesh.position.y = 0.02;
  rightBooster.add(rightPlumeMesh);

  const engineFlareMat = trackMat(
    new THREE.SpriteMaterial({
      map: flareTex,
      color: 0xffd79c,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const engineFlareSprite = new THREE.Sprite(engineFlareMat);
  engineFlareSprite.position.set(0, -0.55, 0);
  engineFlareSprite.scale.set(6.5, 6.5, 1);
  coreGroup.add(engineFlareSprite);

  const vaporConeGeo = trackGeo(new THREE.CylinderGeometry(0.66, 2.75, 2.9, 40, 4, true));
  const vaporConeMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uIntensity: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: VAPOR_CONE_VERT,
      fragmentShader: VAPOR_CONE_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const vaporConeMesh = new THREE.Mesh(vaporConeGeo, vaporConeMat);
  vaporConeMesh.position.y = 7.45;
  coreGroup.add(vaporConeMesh);

  const aeroHeatGeo = trackGeo(new THREE.LatheGeometry(fairingPts, 36));
  const aeroHeatMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uIntensity: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: VAPOR_CONE_VERT,
      fragmentShader: AERO_HEAT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    }),
  );
  const aeroHeatMesh = new THREE.Mesh(aeroHeatGeo, aeroHeatMat);
  aeroHeatMesh.scale.set(1.06, 1.015, 1.06);
  coreGroup.add(aeroHeatMesh);

  const engineLight = new THREE.PointLight(0xff9c42, 0, 76, 1.34);
  engineLight.position.set(0, -1.6, 0.6);
  coreGroup.add(engineLight);

  return {
    root,
    leftBooster,
    rightBooster,
    strutsGroup,
    leftFairing,
    rightFairing,
    leftSolarWing,
    rightSolarWing,
    mainPlumeMat,
    outerPlumeMat,
    boosterPlumeMat,
    mainPlumeMesh,
    outerPlumeMesh,
    leftPlumeMesh,
    rightPlumeMesh,
    leftRcsMesh,
    rightRcsMesh,
    engineFlareSprite,
    vaporConeMat,
    vaporConeMesh,
    aeroHeatMat,
    aeroHeatMesh,
    engineBellMat,
    engineLight,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
