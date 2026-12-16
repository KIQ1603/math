export const SKYBOX_VERT = `
attribute vec2 aClipPos;
varying vec2 vUv;

void main() {
  vUv = aClipPos;
  gl_Position = vec4(aClipPos, 0.9999, 1.0);
}
`;

export const SKYBOX_FRAG = `
precision highp float;

varying vec2 vUv;

uniform mat4 uInvViewProj;
uniform vec3 uCameraPos;
uniform vec3 uSunScreen; // xy = NDC (-1..1), z = visibility (>0 in front of camera)
uniform float uAspect;
uniform float uTime;
uniform float uWarp;

float hash3(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash3(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash3(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash3(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash3(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash3(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash3(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash3(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash3(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p = p * 2.1 + vec3(2.3, 5.1, 1.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec4 farWorld = uInvViewProj * vec4(vUv, 1.0, 1.0);
  vec3 rayDir = normalize(farWorld.xyz / farWorld.w - uCameraPos);

  // Deep velvety space base
  vec3 col = vec3(0.008, 0.014, 0.036);

  // Tilted galactic plane for Milky Way dust band
  float galLat = dot(rayDir, normalize(vec3(0.28, 0.88, -0.38)));
  float galBand = exp(-galLat * galLat * 10.5);

  // Layered procedural cosmic nebula clouds
  float n1 = fbm(rayDir * 2.8 + vec3(0.0, uTime * 0.004, 0.0));
  float n2 = fbm(rayDir * 5.6 + vec3(n1 * 1.4, -n1 * 0.8, 1.2));
  float dustLane = smoothstep(0.42, 0.72, n2);

  vec3 nebBlue = vec3(0.04, 0.14, 0.36);
  vec3 nebCyan = vec3(0.04, 0.24, 0.38);
  vec3 nebViolet = vec3(0.18, 0.07, 0.32);
  vec3 nebGold = vec3(0.26, 0.14, 0.06);

  vec3 nebula = mix(nebBlue, nebViolet, smoothstep(0.25, 0.75, n1));
  nebula = mix(nebula, nebCyan, smoothstep(0.45, 0.85, n2) * 0.65);
  nebula += nebGold * galBand * smoothstep(0.5, 0.85, n1) * 0.55;

  // Carve realistic dark cosmic dust lanes inside the Milky Way band
  col += nebula * (0.28 + galBand * 0.95) * (1.0 - dustLane * 0.45 * galBand);

  // Fine distant background star dust inside the galactic band
  float microStar = pow(hash3(floor(rayDir * 320.0)), 26.0);
  col += vec3(0.75, 0.88, 1.0) * microStar * (0.35 + galBand * 1.3);

  // Real-time cinematic Solar Volumetric Corona + Anamorphic Lens Flare
  if (uSunScreen.z > 0.0) {
    vec2 diff = vUv - uSunScreen.xy;
    vec2 diffAspect = vec2(diff.x * uAspect, diff.y);
    float d = length(diffAspect);

    // Wide warm volumetric corona glow around Sun
    float sunGlow = exp(-d * 3.2) * 0.55 + exp(-d * 10.5) * 0.65;
    col += vec3(1.0, 0.72, 0.34) * sunGlow * uSunScreen.z;

    // Subtle radial god-rays rotating slowly
    float ang = atan(diffAspect.y, diffAspect.x);
    float rays = pow(0.5 + 0.5 * sin(ang * 12.0 + uTime * 0.35) * cos(ang * 7.0 - uTime * 0.2), 3.0);
    col += vec3(1.0, 0.82, 0.48) * rays * exp(-d * 4.2) * 0.28 * uSunScreen.z;

    // Iconic horizontal cinema anamorphic blue flare streak
    float streakY = exp(-abs(diff.y) * 52.0);
    float streakX = exp(-abs(diff.x) * 2.2);
    col += vec3(0.32, 0.76, 1.0) * streakY * streakX * 0.55 * uSunScreen.z;

    // Subtle secondary optical lens ghost on opposite side of screen center
    vec2 ghostPos = -uSunScreen.xy * 0.55;
    float gd = length(vec2((vUv.x - ghostPos.x) * uAspect, vUv.y - ghostPos.y));
    float ghostRing = exp(-pow((gd - 0.11) / 0.018, 2.0)) * 0.16;
    col += vec3(0.35, 0.72, 1.0) * ghostRing * uSunScreen.z;
  }

  // Subtle warp-boost radial blue tunnel glow at screen edges
  if (uWarp > 0.01) {
    float edge = smoothstep(0.35, 1.35, length(vUv));
    col += vec3(0.08, 0.32, 0.75) * edge * uWarp * 0.45;
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export const BODY_VERT = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec2 aUv;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vLocalPos;

void main() {
  vec4 worldPos = uModel * vec4(aPos, 1.0);
  vWorldPos = worldPos.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  vUv = aUv;
  vLocalPos = aPos;
  gl_Position = uProj * uView * worldPos;
}
`;

export const BODY_FRAG = `
precision highp float;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vLocalPos;

uniform vec3 uCameraPos;
uniform vec3 uLightPos;
uniform vec3 uBaseColor;
uniform vec3 uRimColor;
uniform float uTime;
uniform float uAlpha;
uniform int uMode;
// 0 = Sun plasma + limb darkening
// 1 = Planet 1 (Ocean + bump continents + night city/math lights + grid)
// 2 = Planet 2 (Banded Saturn-like gas giant with swirling storms)
// 3 = Planet 3 (Neural-AI crystal world with pulsing veins)
// 4 = Planet 4 (Golden textured exoplanet)
// 5 = Glossy Aerospace Metallic Rocket with panel seams
// 6 = Emissive glass/core
// 7 = Black Hole Schwarzschild horizon + Einstein photon ring
// 8 = Translucent Rayleigh Atmosphere / Cloud shell
// 9 = Volumetric Mach-Diamond Plasma Exhaust Plume

float hash3(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash3(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash3(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash3(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash3(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash3(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash3(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash3(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash3(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise3(p);
    p = p * 2.06 + vec3(1.7, 9.2, 4.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCameraPos - vWorldPos);
  vec3 L = normalize(uLightPos - vWorldPos);
  vec3 H = normalize(L + V);

  float ndotv = max(dot(N, V), 0.0);
  float ndotl = max(dot(N, L), 0.0);
  float fresnel = pow(1.0 - ndotv, 3.0);

  // Mode 0: Photorealistic Boiling Sun with Limb Darkening
  if (uMode == 0) {
    float n = fbm(vLocalPos * 3.1 + vec3(uTime * 0.22, -uTime * 0.16, uTime * 0.1));
    float gran = fbm(vLocalPos * 7.5 - vec3(0.0, uTime * 0.35, uTime * 0.15));
    float limb = pow(ndotv, 0.48);
    vec3 crimson = vec3(0.88, 0.22, 0.03);
    vec3 gold = vec3(1.0, 0.72, 0.18);
    vec3 whiteHot = vec3(1.0, 0.98, 0.9);
    vec3 col = mix(crimson, gold, clamp(limb * 0.85 + n * 0.55, 0.0, 1.0));
    col = mix(col, whiteHot, smoothstep(0.52, 0.86, gran * limb + 0.18));
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  // Mode 7: Black Hole Event Horizon + Blinding Einstein Photon Ring
  if (uMode == 7) {
    float photonRing = pow(1.0 - ndotv, 5.2);
    vec3 col = vec3(0.0) + mix(vec3(1.0, 0.72, 0.28), vec3(0.65, 0.92, 1.0), 0.35) * photonRing * 2.2;
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  // Mode 8: Translucent Rayleigh Atmospheric Halo OR Drifting Cloud Layer
  if (uMode == 8) {
    // uAlpha > 0.5 => cloud layer, otherwise pure Rayleigh atmosphere shell
    if (uAlpha > 0.5) {
      float cl = fbm(vLocalPos * 3.8 + vec3(uTime * 0.04, 0.0, -uTime * 0.03));
      float wisps = smoothstep(0.52, 0.78, cl);
      vec3 cCol = vec3(0.92, 0.97, 1.0) * (0.14 + ndotl * 0.95);
      gl_FragColor = vec4(cCol, wisps * 0.62);
      return;
    }
    float halo = pow(1.0 - ndotv, 3.6) * (0.3 + 0.95 * smoothstep(-0.25, 0.65, dot(N, L)));
    gl_FragColor = vec4(uRimColor, halo * 0.72);
    return;
  }

  // Mode 9: Volumetric Rocket Mach-Diamond Plasma Exhaust Plume
  if (uMode == 9) {
    // vUv.y goes 0 at sharp tip -> 1 at nozzle rim
    float along = vUv.y;
    float diamond = 0.5 + 0.5 * sin(along * 22.0 - uTime * 34.0);
    float flicker = 0.88 + 0.12 * sin(uTime * 55.0 + vUv.x * 12.0);
    float core = pow(ndotv, 0.75) * smoothstep(0.0, 0.45, along);
    vec3 col = mix(uBaseColor, vec3(0.96, 0.99, 1.0), smoothstep(0.35, 0.92, along * 0.7 + diamond * 0.45));
    float alpha = core * flicker * uAlpha * (0.55 + 0.45 * diamond);
    gl_FragColor = vec4(col, alpha);
    return;
  }

  // Mode 6: Emissive luminous glass / glowing probe
  if (uMode == 6) {
    float spec = pow(max(dot(N, H), 0.0), 64.0);
    vec3 col = uBaseColor * (0.85 + 0.45 * fresnel) + vec3(0.95, 0.99, 1.0) * spec;
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  vec3 albedo = uBaseColor;
  float specStrength = 0.35;
  float shininess = 32.0;
  vec3 emissive = vec3(0.0);
  float bumpShift = 0.0;

  if (uMode == 1) {
    // Planet 1: Photorealistic Ocean-Math World + Night-Side Lights + Coordinate Lines
    float h0 = fbm(vLocalPos * 2.5 + vec3(0.3, 0.1, 0.0));
    float h1 = fbm(vLocalPos * 2.5 + vec3(0.34, 0.12, 0.02));
    bumpShift = (h1 - h0) * 1.8;

    float landMask = smoothstep(0.49, 0.54, h0);
    vec3 deepSea = vec3(0.03, 0.15, 0.45);
    vec3 shallowSea = vec3(0.06, 0.36, 0.68);
    vec3 ocean = mix(deepSea, shallowSea, smoothstep(0.32, 0.49, h0));
    vec3 continent = mix(vec3(0.11, 0.42, 0.56), vec3(0.24, 0.68, 0.78), smoothstep(0.54, 0.76, h0));
    // Polar ice caps
    float polar = smoothstep(0.76, 0.92, abs(vLocalPos.y));
    albedo = mix(ocean, continent, landMask);
    albedo = mix(albedo, vec3(0.88, 0.95, 1.0), polar);

    specStrength = mix(0.85, 0.14, landMask);
    shininess = 54.0;

    // Night-side glowing golden-cyan city & math-data nodes!
    float nightMask = smoothstep(0.12, -0.18, dot(N, L));
    float cities = smoothstep(0.68, 0.84, fbm(vLocalPos * 14.0)) * landMask;
    emissive += vec3(1.0, 0.76, 0.34) * cities * nightMask * 1.4;

    // Crisp subtle math meridian/parallel grid
    float latLine = smoothstep(0.975, 0.998, abs(cos(vUv.y * 3.14159 * 10.0)));
    float lonLine = smoothstep(0.98, 0.998, abs(cos(vUv.x * 3.14159 * 16.0)));
    emissive += vec3(0.2, 0.78, 1.0) * max(latLine, lonLine) * 0.28;
  } else if (uMode == 2) {
    // Planet 2: Swirling Banded Saturn-like Gas Giant
    float turb = fbm(vLocalPos * 3.4 + vec3(uTime * 0.03, 0.0, 0.0));
    float swirl = fbm(vLocalPos * 6.8 + vec3(turb * 1.6, -turb * 0.9, 0.0));
    float bands = sin((vLocalPos.y * 8.5 + turb * 1.8) * 3.14159);
    vec3 c1 = vec3(0.14, 0.19, 0.46);
    vec3 c2 = vec3(0.32, 0.47, 0.76);
    vec3 c3 = vec3(0.76, 0.82, 0.94);
    vec3 c4 = vec3(0.86, 0.74, 0.56);
    albedo = mix(c1, c2, 0.5 + 0.5 * bands);
    albedo = mix(albedo, c3, smoothstep(0.55, 0.85, swirl) * 0.55);
    albedo = mix(albedo, c4, smoothstep(0.25, 0.65, sin(vLocalPos.y * 14.0 + turb)) * 0.25);
    specStrength = 0.22;
    shininess = 20.0;
  } else if (uMode == 3) {
    // Planet 3: Neural-AI Mathematical Crystal World
    float n = fbm(vLocalPos * 3.8);
    albedo = mix(vec3(0.02, 0.1, 0.18), vec3(0.05, 0.26, 0.38), n);
    float pulse = 0.65 + 0.35 * sin(uTime * 2.4 + vLocalPos.y * 5.5);
    float grid1 = abs(sin(vLocalPos.x * 12.0 + n * 3.2) * sin(vLocalPos.z * 12.0 + n * 3.2));
    float vein = (1.0 - smoothstep(0.0, 0.09, grid1)) * 0.85 * pulse;
    emissive = mix(vec3(0.1, 0.85, 0.95), vec3(0.2, 1.0, 0.7), n) * vein;
    specStrength = 0.65;
    shininess = 48.0;
  } else if (uMode == 4) {
    // Planet 4: Warm Textured Solar Gold Exoplanet
    float n = fbm(vLocalPos * 3.4);
    float n2 = fbm(vLocalPos * 7.2);
    bumpShift = (n2 - n) * 1.4;
    albedo = mix(vec3(0.52, 0.26, 0.1), vec3(0.95, 0.72, 0.34), n);
    specStrength = 0.28;
    shininess = 24.0;
  } else if (uMode == 5) {
    // Glossy Aerospace Metallic Rocket with Procedural Hull Seams & Micro-Roughness
    float seamY = smoothstep(0.94, 0.99, abs(sin(vLocalPos.y * 14.0)));
    float seamR = smoothstep(0.96, 0.995, abs(sin(vUv.x * 3.14159 * 8.0)));
    float seam = max(seamY * 0.55, seamR * 0.25);
    albedo *= (1.0 - seam * 0.28);

    // Dual aerospace key + fill studio lighting
    vec3 fillL = normalize(vec3(0.35, 0.65, 0.75));
    float fill = max(dot(N, fillL), 0.0) * 0.45;
    float specMain = pow(max(dot(N, H), 0.0), 72.0) * 0.95;
    float specFill = pow(max(dot(N, normalize(fillL + V)), 0.0), 48.0) * 0.42;
    // Warm orange underside bounce from thruster flame!
    float engineBounce = smoothstep(-0.2, -1.35, vLocalPos.y) * max(0.0, -N.y * 0.5 + 0.5);

    vec3 col =
      albedo * (0.24 + ndotl * 0.78 + fill) +
      vec3(0.92, 0.97, 1.0) * (specMain + specFill) +
      uRimColor * fresnel * 0.65 +
      vec3(1.0, 0.55, 0.2) * engineBounce * 0.32;
    gl_FragColor = vec4(col, 1.0);
    return;
  }

  float lit = clamp(ndotl + bumpShift * ndotl, 0.0, 1.0);
  float spec = pow(max(dot(N, H), 0.0), shininess) * specStrength * lit;
  vec3 ambient = albedo * 0.11;
  vec3 diffuse = albedo * lit * 0.96;
  vec3 rim = uRimColor * fresnel * (0.25 + 0.95 * smoothstep(-0.2, 0.6, dot(N, L)));

  gl_FragColor = vec4(ambient + diffuse + vec3(0.9, 0.96, 1.0) * spec + rim + emissive, 1.0);
}
`;

export const RING_VERT = `
attribute vec3 aPos;
attribute vec2 aUv;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;

varying vec2 vUv;
varying vec3 vWorldPos;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vUv = aUv;
  gl_Position = uProj * uView * wp;
}
`;

export const RING_FRAG = `
precision highp float;

varying vec2 vUv;
varying vec3 vWorldPos;

uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uPlanetPos;
uniform float uPlanetRadius;
uniform float uTime;
uniform int uRingMode; // 0 = Planetary ice/rock rings with real eclipse shadow, 1 = Black Hole Accretion Disk

void main() {
  float r = vUv.x;

  if (uRingMode == 1) {
    // Swirling Relativistic Black Hole Accretion Disk (Interstellar Gargantua style!)
    float angle = vUv.y * 6.2831853;
    float spiral = sin(angle * 3.0 - r * 18.0 + uTime * 3.6) * 0.5 + 0.5;
    float fine = sin(angle * 8.0 + r * 32.0 - uTime * 5.2) * 0.5 + 0.5;
    float innerHot = exp(-r * 3.8);
    float edge = smoothstep(0.0, 0.06, r) * (1.0 - smoothstep(0.65, 1.0, r));
    vec3 col = mix(vec3(0.95, 0.42, 0.08), vec3(1.0, 0.85, 0.45), spiral * 0.7 + innerHot * 0.5);
    col = mix(col, vec3(0.85, 0.96, 1.0), innerHot * 0.75 + fine * 0.2);
    float alpha = edge * (0.45 + 0.55 * spiral) * 0.88;
    gl_FragColor = vec4(col * 1.25, alpha);
    return;
  }

  float edge = smoothstep(0.0, 0.08, r) * (1.0 - smoothstep(0.88, 1.0, r));
  float cassini = 1.0 - 0.88 * exp(-pow((r - 0.61) / 0.032, 2.0));
  float encke = 1.0 - 0.65 * exp(-pow((r - 0.82) / 0.012, 2.0));
  float bands = 0.62 + 0.38 * sin(r * 78.0) * cos(r * 27.0);
  vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * sin(r * 22.0));

  // Real 3D Ray-Sphere Shadow of Planet cast onto its own Rings from the Sun at (0,0,0)!
  vec3 toSun = normalize(-vWorldPos);
  vec3 oc = vWorldPos - uPlanetPos;
  float proj = dot(oc, toSun);
  float shadow = 1.0;
  if (proj < 0.0) {
    vec3 closest = oc - toSun * proj;
    float distSq = dot(closest, closest);
    float rSq = uPlanetRadius * uPlanetRadius;
    shadow = smoothstep(rSq * 0.88, rSq * 1.12, distSq);
    shadow = mix(0.14, 1.0, shadow);
  }

  float alpha = edge * cassini * encke * bands * 0.66;
  gl_FragColor = vec4(col * shadow, alpha);
}
`;

export const LINE_VERT = `
attribute vec3 aPos;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;

void main() {
  gl_Position = uProj * uView * uModel * vec4(aPos, 1.0);
}
`;

export const LINE_FRAG = `
precision highp float;
uniform vec4 uColor;

void main() {
  gl_FragColor = uColor;
}
`;

export const PARTICLE_VERT = `
attribute vec3 aPos;
attribute vec3 aColor;
attribute float aSize;

uniform mat4 uView;
uniform mat4 uProj;
uniform float uPixelRatio;

varying vec3 vColor;

void main() {
  vColor = aColor;
  vec4 mvPos = uView * vec4(aPos, 1.0);
  float dist = max(1.0, -mvPos.z);
  gl_PointSize = clamp((aSize * uPixelRatio * 96.0) / dist, 1.2, 28.0);
  gl_Position = uProj * mvPos;
}
`;

export const PARTICLE_FRAG = `
precision highp float;
varying vec3 vColor;
uniform float uAlpha;

void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r = length(d);
  if (r > 0.5) discard;
  float glow = exp(-r * r * 14.0);
  gl_FragColor = vec4(vColor, glow * uAlpha);
}
`;
