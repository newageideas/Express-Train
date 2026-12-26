import * as THREE from 'three';
import type { ExteriorBiome } from './gameReducer';

export interface BiomeVisualPreset {
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  groundColor: number;
  hemiSky: number;
  hemiGround: number;
  dirColor: number;
  dirIntensity: number;
  trunkColor: number;
  foliageBase: number;
  showFoliage: boolean;
  showBareBranches: boolean;
  showSnow: boolean;
  showLowFog: boolean;
  showBeacons: boolean;
  beaconColor: number;
  mistColor: number;
  mistOpacity: number;
}

export const BIOME_PRESETS: Record<ExteriorBiome, BiomeVisualPreset> = {
  forest_dusk: {
    skyColor: 0x131d26,
    fogColor: 0x16222c,
    fogDensity: 0.022,
    groundColor: 0x131e19,
    hemiSky: 0x5c7c94,
    hemiGround: 0x1c2820,
    dirColor: 0xffc78a,
    dirIntensity: 0.88,
    trunkColor: 0x171d20,
    foliageBase: 0x0d1b18,
    showFoliage: true,
    showBareBranches: false,
    showSnow: false,
    showLowFog: true,
    showBeacons: true,
    beaconColor: 0xe6b84c,
    mistColor: 0x2c3f4d,
    mistOpacity: 0.42,
  },
  winter_snow: {
    skyColor: 0x192533,
    fogColor: 0x223344,
    fogDensity: 0.025,
    groundColor: 0x94a3b8,
    hemiSky: 0x9ec5e8,
    hemiGround: 0x64748b,
    dirColor: 0xcde6ff,
    dirIntensity: 1.02,
    trunkColor: 0x181f29,
    foliageBase: 0x1a2733,
    showFoliage: false,
    showBareBranches: true,
    showSnow: true,
    showLowFog: true,
    showBeacons: true,
    beaconColor: 0xf2c96b,
    mistColor: 0x7b98b2,
    mistOpacity: 0.46,
  },
  autumn_fog: {
    skyColor: 0x1d1917,
    fogColor: 0x26201c,
    fogDensity: 0.032,
    groundColor: 0x211914,
    hemiSky: 0x9e8368,
    hemiGround: 0x2a1f18,
    dirColor: 0xd99b66,
    dirIntensity: 0.72,
    trunkColor: 0x1b1512,
    foliageBase: 0x241914,
    showFoliage: true,
    showBareBranches: true,
    showSnow: false,
    showLowFog: true,
    showBeacons: true,
    beaconColor: 0xe8a848,
    mistColor: 0x69594c,
    mistOpacity: 0.58,
  },
  midnight_pine: {
    skyColor: 0x090f18,
    fogColor: 0x0d1522,
    fogDensity: 0.026,
    groundColor: 0x0d131b,
    hemiSky: 0x3b5278,
    hemiGround: 0x0e141c,
    dirColor: 0x93c5fd,
    dirIntensity: 0.6,
    trunkColor: 0x0d1218,
    foliageBase: 0x0a1718,
    showFoliage: true,
    showBareBranches: false,
    showSnow: false,
    showLowFog: true,
    showBeacons: true,
    beaconColor: 0xeab308,
    mistColor: 0x1f3045,
    mistOpacity: 0.48,
  },
  void_beacons: {
    skyColor: 0x07080c,
    fogColor: 0x0a0c12,
    fogDensity: 0.024,
    groundColor: 0x0e1015,
    hemiSky: 0x374151,
    hemiGround: 0x0a0b0e,
    dirColor: 0xf87171,
    dirIntensity: 0.56,
    trunkColor: 0x0b0c10,
    foliageBase: 0x090a0e,
    showFoliage: false,
    showBareBranches: true,
    showSnow: false,
    showLowFog: true,
    showBeacons: true,
    beaconColor: 0xf59e0b,
    mistColor: 0x29232c,
    mistOpacity: 0.52,
  },
};

function detRand(seed: number): number {
  let x = (seed | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/**
 * Generates a tileable alpha-masked dark-silhouette pine forest & vertical trunk strip texture.
 * Replaces exposed low-poly cone trees near windows with atmospheric cinema silhouettes.
 */
function createPineSilhouetteTexture(denseTrunks: boolean): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);

    // Subtle ground undergrowth ridge along bottom 14%
    ctx.fillStyle = '#070a0d';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const bump = Math.sin((x / w) * Math.PI * 10) * 10 + Math.cos((x / w) * Math.PI * 22) * 5;
      ctx.lineTo(x, h - 46 + bump);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Tall layered dark-silhouette pines & vertical trunks (tiled cleanly across X=0..w)
    const count = denseTrunks ? 38 : 28;
    for (let i = 0; i < count; i++) {
      const baseX = detRand(i * 31 + (denseTrunks ? 7 : 19)) * w;
      const treeH = (denseTrunks ? 0.56 : 0.62) * h + detRand(i * 47 + 3) * (h * 0.34);
      const trunkW = (denseTrunks ? 9 : 6) + detRand(i * 59 + 11) * 9;
      const shade = Math.floor(8 + detRand(i * 71 + 5) * 14);
      const col = `rgb(${shade}, ${shade + 4}, ${shade + 7})`;

      // Draw twice if near horizontal seam so texture tiles seamlessly!
      const xs = baseX < 90 ? [baseX, baseX + w] : baseX > w - 90 ? [baseX, baseX - w] : [baseX];
      for (const tx of xs) {
        // Tall slender vertical pine trunk
        ctx.fillStyle = col;
        ctx.fillRect(tx - trunkW * 0.5, h - treeH * 0.94, trunkW, treeH * 0.94);

        // Jagged layered conifer boughs descending down the silhouette
        const boughTiers = 9 + Math.floor(detRand(i * 83 + 2) * 6);
        const topY = h - treeH;
        const maxHalfW = (denseTrunks ? 34 : 48) + detRand(i * 97 + 13) * 28;

        for (let t = 0; t < boughTiers; t++) {
          const frac = t / Math.max(1, boughTiers - 1);
          const y = topY + frac * (treeH * 0.72);
          const hw = (0.18 + Math.pow(frac, 0.85) * 0.82) * maxHalfW;
          const droop = 10 + frac * 18;
          ctx.beginPath();
          ctx.moveTo(tx, y - 10);
          ctx.lineTo(tx - hw, y + droop);
          ctx.lineTo(tx - hw * 0.42, y + droop * 0.55);
          ctx.lineTo(tx, y + droop * 0.72);
          ctx.lineTo(tx + hw * 0.42, y + droop * 0.55);
          ctx.lineTo(tx + hw, y + droop);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tileable optical-flow strip texture for periodic trackside signal poles
 * with crossarms and dim yellow warning lamps.
 */
function createSignalPoleTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);

    // Subtle drooping catenary wire connecting poles seamlessly across the tile
    ctx.strokeStyle = 'rgba(18, 22, 28, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.quadraticCurveTo(w * 0.5, 168, w, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, 148);
    ctx.quadraticCurveTo(w * 0.5, 182, w, 148);
    ctx.stroke();

    // Place 1 prominent signal pole per tile so poles whip past periodically!
    const px = w * 0.5;
    // Steel lattice / timber mast
    ctx.fillStyle = '#0d1015';
    ctx.fillRect(px - 7, 72, 14, h - 72);
    // Crossarm & signal bracket
    ctx.fillRect(px - 36, 118, 72, 9);
    ctx.fillRect(px - 22, 152, 44, 7);
    // Insulator nubs
    ctx.fillStyle = '#1e242d';
    ctx.fillRect(px - 32, 110, 6, 10);
    ctx.fillRect(px + 26, 110, 6, 10);

    // Signal hood housing
    ctx.fillStyle = '#090b0f';
    ctx.fillRect(px - 14, 174, 28, 34);

    // Dim yellow glowing signal lamp + atmospheric radial halo (colored cleanly by shader uniform too)
    const lampY = 191;
    const halo = ctx.createRadialGradient(px, lampY, 4, px, lampY, 54);
    halo.addColorStop(0, 'rgba(255, 228, 138, 1.0)');
    halo.addColorStop(0.22, 'rgba(245, 192, 72, 0.65)');
    halo.addColorStop(0.55, 'rgba(218, 152, 42, 0.18)');
    halo.addColorStop(1, 'rgba(218, 152, 42, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, lampY, 54, 0, Math.PI * 2);
    ctx.fill();

    // Bright lamp filament center
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(px, lampY, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const PARALLAX_STRIP_VERT = `
  uniform float uTime;
  uniform float uSwayAmp;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 pos = position;
    // Subtle wind sway near upper canopy (fixed world anchor at base!)
    float topMask = smoothstep(0.15, 0.95, uv.y);
    pos.x += sin(uTime * 1.35 + pos.x * 0.25) * uSwayAmp * topMask;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const PINE_STRIP_FRAG = `
  uniform sampler2D uMap;
  uniform float uScroll;
  uniform float uRepeatX;
  uniform float uVelocity;
  uniform vec3 uSilhouetteTint;
  uniform vec3 uFogColor;
  uniform float uFogMix;
  uniform float uOpacity;
  uniform float uSideSign;
  varying vec2 vUv;

  void main() {
    // Drive UV backward at optical-flow rate (flip U cleanly per side so motion goes -X on both windows)
    float u = vUv.x * uRepeatX + uScroll * uSideSign;
    vec2 uv = vec2(u, vUv.y);

    // Subtle motion-scaled horizontal blur sample for cinema speed feel
    float blur = clamp(uVelocity * 0.0022, 0.0, 0.006);
    vec4 c0 = texture2D(uMap, uv);
    vec4 c1 = texture2D(uMap, uv + vec2(blur, 0.0));
    vec4 c2 = texture2D(uMap, uv - vec2(blur, 0.0));
    vec4 tex = c0 * 0.5 + (c1 + c2) * 0.25;

    if (tex.a < 0.05) discard;

    // Darken toward deep silhouette and blend into horizon fog near top/bottom edges
    vec3 col = mix(uSilhouetteTint, tex.rgb * 0.55 + uSilhouetteTint * 0.75, 0.45);
    float edgeFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
    col = mix(col, uFogColor, uFogMix);
    gl_FragColor = vec4(col, tex.a * edgeFade * uOpacity);
  }
`;

const SIGNAL_POLE_FRAG = `
  uniform sampler2D uMap;
  uniform float uScroll;
  uniform float uRepeatX;
  uniform float uVelocity;
  uniform vec3 uBeaconColor;
  uniform vec3 uFogColor;
  uniform float uOpacity;
  uniform float uSideSign;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    float u = vUv.x * uRepeatX + uScroll * uSideSign;
    vec2 uv = vec2(u, vUv.y);

    float blur = clamp(uVelocity * 0.0045, 0.0, 0.012);
    vec4 c0 = texture2D(uMap, uv);
    vec4 c1 = texture2D(uMap, uv + vec2(blur, 0.0));
    vec4 c2 = texture2D(uMap, uv - vec2(blur, 0.0));
    vec4 tex = c0 * 0.52 + (c1 + c2) * 0.24;

    if (tex.a < 0.02) discard;

    // Detect glowing warm lamp region vs dark iron mast
    float glowMask = smoothstep(0.32, 0.85, tex.r + tex.g * 0.5);
    float pulse = 0.88 + 0.12 * sin(uTime * 5.2 + floor(u) * 2.7);
    vec3 poleCol = mix(vec3(0.05, 0.06, 0.08), uFogColor, 0.35);
    vec3 lampCol = uBeaconColor * (1.35 * pulse);
    vec3 col = mix(poleCol, lampCol, glowMask);

    float edgeFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
    gl_FragColor = vec4(col, tex.a * edgeFade * uOpacity);
  }
`;

const ROLLING_FOG_FRAG = `
  uniform float uScroll;
  uniform float uTime;
  uniform vec3 uMistColor;
  uniform float uOpacity;
  uniform float uSideSign;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p *= 2.02;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = vec2(vUv.x * 7.0 + uScroll * uSideSign, vUv.y * 2.6);
    float n1 = fbm(p + vec2(0.0, uTime * 0.04));
    float n2 = fbm(p * 1.6 - vec2(uTime * 0.06, -0.03 * uTime));
    float wisps = smoothstep(0.32, 0.82, n1 * 0.65 + n2 * 0.35);

    // Concentrate rolling night mist in lower & mid window bands, fading smoothly near top/edges
    float vertMask = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.45, 0.96, vUv.y));
    float horizFade = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
    float alpha = wisps * vertMask * horizFade * uOpacity;
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(uMistColor, alpha);
  }
`;

const SNOW_CURTAIN_FRAG = `
  uniform float uScroll;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSideSign;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
  }

  void main() {
    if (uOpacity < 0.01) discard;
    vec2 grid = vec2(vUv.x * 46.0 + uScroll * uSideSign * 1.4, vUv.y * 14.0 + uTime * 1.9);
    vec2 cell = floor(grid);
    vec2 local = fract(grid);
    float rnd = hash(cell);
    vec2 center = vec2(0.2 + 0.6 * rnd, 0.2 + 0.6 * hash(cell + 17.3));
    float d = length(local - center);
    float flake = smoothstep(0.14, 0.03, d) * step(0.62, rnd);
    float alpha = flake * 0.72 * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(0.86, 0.93, 1.0, alpha);
  }
`;

const TRACK_TIES_FRAG = `
  uniform float uScroll;
  uniform vec3 uTieColor;
  uniform vec3 uBallastColor;
  varying vec2 vUv;

  void main() {
    // Scroll cross-ties cleanly backward along X without moving any mesh!
    float tieWave = fract(vUv.x * 110.0 + uScroll * 0.45);
    float tieMask = smoothstep(0.05, 0.10, tieWave) * (1.0 - smoothstep(0.24, 0.29, tieWave));
    float railBand = step(0.12, vUv.y) * step(vUv.y, 0.88);
    float speckle = fract(sin(dot(floor(vec2(vUv.x * 420.0 + uScroll * 1.7, vUv.y * 28.0)), vec2(12.9898, 78.233))) * 43758.5453);
    vec3 ballast = uBallastColor * (0.85 + 0.3 * speckle);
    vec3 col = mix(ballast, uTieColor, tieMask * railBand);
    gl_FragColor = vec4(col, 1.0);
  }
`;

interface ParallaxShaderLayer {
  side: -1 | 1;
  parallaxScale: number;
  baseOpacity: number;
  material: THREE.ShaderMaterial;
  mesh: THREE.Mesh;
}

/**
 * Zero-Translation Optical-Flow Parallax Exterior for Cars 1–5.
 * - Entire train & exterior geometry stays strictly pinned in world coordinates (0 transform updates).
 * - Multi-depth GLSL ShaderMaterials scroll tall dark-silhouette pines, layered rolling night mist,
 *   periodic dim yellow trackside signal poles, winter snow curtains, and Car 5 rushing rail ties.
 * - Supports smooth deceleration during Car 2 / Car 3 Station Layer events or Car 5 Emergency Brake,
 *   plus clean starboard (+Z) opacity crossfade when the additive Station Platform materializes!
 */
export class ExteriorParallax3D {
  public readonly group = new THREE.Group();
  private baseSpeed = 24.0;
  private speedMultiplier = 1.0;
  private scrollMeters = 0;
  private simTime = 0;
  private starboardFade = 1.0; // 1.0 = full forest visible; 0.0 = hidden behind additive Station Platform
  private targetStarboardFade = 1.0;
  private snowEnabled = false;

  private groundMat: THREE.MeshStandardMaterial;
  private trackTieMat: THREE.ShaderMaterial;
  private pineNearTex: THREE.CanvasTexture;
  private pineFarTex: THREE.CanvasTexture;
  private poleTex: THREE.CanvasTexture;

  private pineLayers: ParallaxShaderLayer[] = [];
  private fogLayers: ParallaxShaderLayer[] = [];
  private poleLayers: ParallaxShaderLayer[] = [];
  private snowLayers: ParallaxShaderLayer[] = [];

  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];

  constructor() {
    // 1. Pinned Ground Horizon Plane (zero translation)
    this.groundMat = new THREE.MeshStandardMaterial({
      color: BIOME_PRESETS.forest_dusk.groundColor,
      roughness: 0.95,
    });
    const groundGeo = new THREE.PlaneGeometry(260, 220);
    this.geos.push(groundGeo);
    this.mats.push(this.groundMat);
    const ground = new THREE.Mesh(groundGeo, this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -1.06, 0);
    this.group.add(ground);

    // 2. Pinned Twin Steel Rails & Optical-Flow Cross-Tie Ballast Bed (visible through Car 5 windshield!)
    const ballastGeo = new THREE.PlaneGeometry(220, 3.1);
    ballastGeo.rotateX(-Math.PI / 2);
    this.trackTieMat = new THREE.ShaderMaterial({
      uniforms: {
        uScroll: { value: 0 },
        uTieColor: { value: new THREE.Color(0x2d231c) },
        uBallastColor: { value: new THREE.Color(0x16191e) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: TRACK_TIES_FRAG,
    });
    const railGeo = new THREE.BoxGeometry(220, 0.12, 0.08);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: 0x1e293b,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.85,
    });
    this.geos.push(ballastGeo, railGeo);
    this.mats.push(this.trackTieMat, railMat);

    const ballast = new THREE.Mesh(ballastGeo, this.trackTieMat);
    ballast.position.set(20, -0.94, 0);
    this.group.add(ballast);

    ([-0.82, 0.82] as const).forEach((rz) => {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(20, -0.84, rz);
      this.group.add(rail);
    });

    // 3. Procedural Tileable Silhouette Textures (Zero external 404s)
    this.pineNearTex = createPineSilhouetteTexture(true);
    this.pineFarTex = createPineSilhouetteTexture(false);
    this.poleTex = createSignalPoleTexture();

    // 4. Multi-Depth Fixed Optical-Flow Parallax Strips on BOTH Sides (-Z Port, +Z Starboard)
    ([-1, 1] as const).forEach((side) => {
      const faceRotY = side < 0 ? 0 : Math.PI;
      const sideSign = side < 0 ? 1.0 : -1.0;

      // A. Far Deep Dark Pine Ridge (|Z| = 16.5m, slow deep parallax)
      this.addPineStrip(
        side,
        faceRotY,
        sideSign,
        140,
        22,
        16.5,
        8.2,
        this.pineFarTex,
        4.5,
        0.42,
        0.55,
        0.92,
        0.04,
      );

      // B. Mid Rolling Night Mist / Fog Card (|Z| = 10.6m)
      this.addFogCard(side, faceRotY, sideSign, 118, 12.5, 10.6, 3.8, 0.62, 0.48);

      // C. Near Tall Dark-Silhouette Pine & Vertical Trunk Strip (|Z| = 6.9m, replaces low-poly cone trees!)
      this.addPineStrip(
        side,
        faceRotY,
        sideSign,
        110,
        15.5,
        6.9,
        5.5,
        this.pineNearTex,
        5.2,
        1.0,
        0.24,
        0.98,
        0.09,
      );

      // D. Near Rolling Night Mist Card skimming past the windows (|Z| = 5.15m)
      this.addFogCard(side, faceRotY, sideSign, 96, 8.0, 5.15, 2.2, 0.88, 0.42);

      // E. Periodic Dim Yellow Trackside Signal Poles whipping past (|Z| = 4.35m, fast parallax!)
      this.addSignalPoleStrip(side, faceRotY, sideSign, 96, 9.5, 4.35, 3.55, 2.8, 1.38);

      // F. Optical-Flow Falling Snow Curtain (visible on Car 2 winter biome)
      this.addSnowCurtain(side, faceRotY, sideSign, 72, 7.5, 3.35, 2.5, 1.15);
    });

    this.setBiome('forest_dusk');
  }

  private addPineStrip(
    side: -1 | 1,
    rotY: number,
    sideSign: number,
    width: number,
    height: number,
    zDist: number,
    centerY: number,
    tex: THREE.CanvasTexture,
    repeatX: number,
    parallaxScale: number,
    fogMix: number,
    baseOpacity: number,
    swayAmp: number,
  ): void {
    const geo = new THREE.PlaneGeometry(width, height, 12, 4);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex },
        uScroll: { value: 0 },
        uRepeatX: { value: repeatX },
        uVelocity: { value: this.baseSpeed },
        uTime: { value: 0 },
        uSwayAmp: { value: swayAmp },
        uSilhouetteTint: { value: new THREE.Color(0x0b1514) },
        uFogColor: { value: new THREE.Color(0x16222c) },
        uFogMix: { value: fogMix },
        uOpacity: { value: baseOpacity },
        uSideSign: { value: sideSign },
      },
      vertexShader: PARALLAX_STRIP_VERT,
      fragmentShader: PINE_STRIP_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, centerY, side * zDist);
    mesh.rotation.y = rotY;
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.geos.push(geo);
    this.mats.push(mat);
    this.pineLayers.push({ side, parallaxScale, baseOpacity, material: mat, mesh });
  }

  private addFogCard(
    side: -1 | 1,
    rotY: number,
    sideSign: number,
    width: number,
    height: number,
    zDist: number,
    centerY: number,
    parallaxScale: number,
    baseOpacity: number,
  ): void {
    const geo = new THREE.PlaneGeometry(width, height);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uScroll: { value: 0 },
        uTime: { value: 0 },
        uMistColor: { value: new THREE.Color(0x2c3f4d) },
        uOpacity: { value: baseOpacity },
        uSideSign: { value: sideSign },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: ROLLING_FOG_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, centerY, side * zDist);
    mesh.rotation.y = rotY;
    mesh.renderOrder = 2;
    this.group.add(mesh);
    this.geos.push(geo);
    this.mats.push(mat);
    this.fogLayers.push({ side, parallaxScale, baseOpacity, material: mat, mesh });
  }

  private addSignalPoleStrip(
    side: -1 | 1,
    rotY: number,
    sideSign: number,
    width: number,
    height: number,
    zDist: number,
    centerY: number,
    repeatX: number,
    parallaxScale: number,
  ): void {
    const geo = new THREE.PlaneGeometry(width, height);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.poleTex },
        uScroll: { value: 0 },
        uRepeatX: { value: repeatX },
        uVelocity: { value: this.baseSpeed },
        uBeaconColor: { value: new THREE.Color(0xe6b84c) },
        uFogColor: { value: new THREE.Color(0x16222c) },
        uOpacity: { value: 0.96 },
        uSideSign: { value: sideSign },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: SIGNAL_POLE_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, centerY, side * zDist);
    mesh.rotation.y = rotY;
    mesh.renderOrder = 3;
    this.group.add(mesh);
    this.geos.push(geo);
    this.mats.push(mat);
    this.poleLayers.push({ side, parallaxScale, baseOpacity: 0.96, material: mat, mesh });
  }

  private addSnowCurtain(
    side: -1 | 1,
    rotY: number,
    sideSign: number,
    width: number,
    height: number,
    zDist: number,
    centerY: number,
    parallaxScale: number,
  ): void {
    const geo = new THREE.PlaneGeometry(width, height);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uScroll: { value: 0 },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uSideSign: { value: sideSign },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: SNOW_CURTAIN_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, centerY, side * zDist);
    mesh.rotation.y = rotY;
    mesh.renderOrder = 4;
    this.group.add(mesh);
    this.geos.push(geo);
    this.mats.push(mat);
    this.snowLayers.push({ side, parallaxScale, baseOpacity: 0.9, material: mat, mesh });
  }

  public setBiome(biome: ExteriorBiome): BiomeVisualPreset {
    const p = BIOME_PRESETS[biome];
    this.groundMat.color.setHex(p.groundColor);
    this.snowEnabled = p.showSnow;

    for (const l of this.pineLayers) {
      l.material.uniforms.uSilhouetteTint.value.setHex(p.foliageBase);
      l.material.uniforms.uFogColor.value.setHex(p.fogColor);
    }
    for (const l of this.fogLayers) {
      l.material.uniforms.uMistColor.value.setHex(p.mistColor);
      l.baseOpacity = p.mistOpacity;
    }
    for (const l of this.poleLayers) {
      l.material.uniforms.uBeaconColor.value.setHex(p.beaconColor);
      l.material.uniforms.uFogColor.value.setHex(p.fogColor);
    }
    return p;
  }

  public setSpeedMultiplier(mult: number): void {
    this.speedMultiplier = Math.max(0, Math.min(1.5, mult));
  }

  /** Smoothly hides starboard (+Z) exterior strips when the additive Station Platform overlays +Z */
  public setStarboardOccluded(occluded: boolean): void {
    this.targetStarboardFade = occluded ? 0.0 : 1.0;
  }

  public getSpeedMultiplier(): number {
    return this.speedMultiplier;
  }

  /**
   * Pure optical-flow UV & shader uniform step (zero mesh transform updates!).
   * Optional `playerDeltaX` locks window parallax 1:1 with player movement speed along the car!
   */
  public update(dt: number, playerDeltaX = 0): void {
    this.simTime += dt;
    const effectiveVel = this.baseSpeed * this.speedMultiplier;
    this.scrollMeters += effectiveVel * dt + playerDeltaX;

    this.starboardFade +=
      (this.targetStarboardFade - this.starboardFade) * Math.min(1, 5.5 * dt);

    const tileUnit = 22.0; // meters per texture repeat
    const baseScroll = this.scrollMeters / tileUnit;

    this.trackTieMat.uniforms.uScroll.value = this.scrollMeters * 0.55;

    for (const l of this.pineLayers) {
      const sideFade = l.side > 0 ? this.starboardFade : 1.0;
      l.material.uniforms.uScroll.value = baseScroll * l.parallaxScale;
      l.material.uniforms.uVelocity.value = effectiveVel;
      l.material.uniforms.uTime.value = this.simTime;
      l.material.uniforms.uOpacity.value = l.baseOpacity * sideFade;
      l.mesh.visible = sideFade > 0.01;
    }

    for (const l of this.fogLayers) {
      const sideFade = l.side > 0 ? this.starboardFade : 1.0;
      l.material.uniforms.uScroll.value = baseScroll * l.parallaxScale;
      l.material.uniforms.uTime.value = this.simTime;
      l.material.uniforms.uOpacity.value = l.baseOpacity * sideFade;
      l.mesh.visible = sideFade > 0.01;
    }

    for (const l of this.poleLayers) {
      const sideFade = l.side > 0 ? this.starboardFade : 1.0;
      l.material.uniforms.uScroll.value = baseScroll * l.parallaxScale;
      l.material.uniforms.uVelocity.value = effectiveVel;
      l.material.uniforms.uTime.value = this.simTime;
      l.material.uniforms.uOpacity.value = l.baseOpacity * sideFade;
      l.mesh.visible = sideFade > 0.01;
    }

    for (const l of this.snowLayers) {
      const sideFade = l.side > 0 ? this.starboardFade : 1.0;
      const op = this.snowEnabled ? l.baseOpacity * sideFade : 0;
      l.material.uniforms.uScroll.value = baseScroll * l.parallaxScale;
      l.material.uniforms.uTime.value = this.simTime;
      l.material.uniforms.uOpacity.value = op;
      l.mesh.visible = op > 0.01;
    }
  }

  public dispose(): void {
    this.pineNearTex.dispose();
    this.pineFarTex.dispose();
    this.poleTex.dispose();
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}
