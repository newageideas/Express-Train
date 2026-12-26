import * as THREE from 'three';

export interface Car5SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface Car5FluorescentSection {
  x: number;
  tubeMat: THREE.MeshStandardMaterial;
  spotLight: THREE.SpotLight | null;
  sparkOrigin: THREE.Vector3;
  canSpark: boolean;
  phaseOffset: number;
  wasArcing: boolean;
}

export interface Car5HorrorRig {
  sections: Car5FluorescentSection[];
  sparkLight: THREE.PointLight;
  sparks: Car5SparkParticle[];
  neonLeftMat: THREE.MeshStandardMaterial;
  neonRightMat: THREE.MeshStandardMaterial;
  neonLeftLight: THREE.PointLight;
  neonRightLight: THREE.PointLight;
  sparkCooldown: number;
}

// 4x4 Ordered Bayer dithering matrix normalized to [0..1]
const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map((v) => (v + 0.5) / 16);

function hash2D(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = hash2D(x0, y0);
  const n10 = hash2D(x0 + 1, y0);
  const n01 = hash2D(x0, y0 + 1);
  const n11 = hash2D(x0 + 1, y0 + 1);
  return n00 + (n10 - n00) * sx + (n01 - n00 + (n00 - n10 - n01 + n11) * sx) * sy;
}

/**
 * Generates a masked 1-bit 4x4 ordered Bayer-dithered dried blood drag-smear overlay.
 * - Uses NearestFilter so the 1-bit Bayer stipple grid remains razor-sharp on the floor.
 * - Directional streaks run along +U (leading down the aisle toward the conductor console).
 */
export function createBayerBloodSmearTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const data = img.data;

  // Low-opacity dark oxidized dried blood pigment (RGB ~ 66, 9, 13)
  const rBase = 74;
  const gBase = 11;
  const bBase = 15;

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1); // 0..1 across corridor Z
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1); // 0..1 along corridor X toward cab console

      // Gentle S-curve drag path drifting slightly from center-left toward the forced cab doorway
      const centerV = 0.52 - Math.sin(u * Math.PI * 1.35) * 0.08 + u * 0.04;
      const distV = Math.abs(v - centerV);

      // Longitudinal drag envelope: starts faint around u=0.04, thickens through doorway (u=0.6..0.85), smears out toward console
      const startFade = Math.min(1, u / 0.14);
      const endFade = Math.min(1, (1 - u) / 0.12);
      const dragEnvelope = startFade * endFade;

      // Multi-streak parallel finger/heel drag tracks along +U
      const streak1 = Math.exp(-Math.pow((v - (centerV - 0.11)) / 0.055, 2)) * 0.72;
      const streak2 = Math.exp(-Math.pow((v - (centerV + 0.02)) / 0.095, 2)) * 0.92;
      const streak3 = Math.exp(-Math.pow((v - (centerV + 0.15)) / 0.045, 2)) * 0.58;
      const coreTrack = Math.max(streak1, streak2, streak3);

      // Directional fiber/drag noise stretched heavily along X (u) vs narrow across Z (v)
      const nStretch = smoothNoise(x * 0.022, y * 0.24);
      const nBlotch = smoothNoise(x * 0.055 + 19, y * 0.085 + 7);
      const nFine = smoothNoise(x * 0.14, y * 0.42);

      // Smear intensity tapering at edges and broken into dry dragged filaments
      const density =
        dragEnvelope *
        coreTrack *
        (0.32 + nStretch * 0.58 + nBlotch * 0.34 - (1 - nFine) * 0.24) *
        (distV < 0.38 ? 1 : 0);

      // Strict 1-bit 4x4 ordered Bayer mask threshold (binary alpha: 0 or low-opacity dried blood!)
      const bayerT = BAYER_4X4[((y & 3) << 2) | (x & 3)];
      const on = density > bayerT * 0.92;

      const idx = (y * w + x) * 4;
      if (on) {
        // Subtle oxidized edge darkening while maintaining clean 1-bit alpha mask integration
        const shade = density > 0.58 ? 0.85 : 1.0;
        data[idx] = Math.round(rBase * shade);
        data[idx + 1] = Math.round(gBase * shade);
        data[idx + 2] = Math.round(bBase * shade);
        data[idx + 3] = 178; // Low-opacity mask letting underlying concrete floor texture bleed through
      } else {
        data[idx + 3] = 0;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a high-contrast diegetic glowing neon numeral sign texture ("10" or "5")
 * with tubular glass core, warm-white filament center, and vibrant neon halo.
 */
function createNeonNumeralTexture(
  numeral: string,
  outerGlowHex: string,
  midGlowHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Matte pitch-black backing panel inside the darkened alcove
  ctx.fillStyle = '#050608';
  ctx.fillRect(0, 0, w, h);

  // Subtle dark-steel mounting bracket rail behind the neon tubes
  ctx.fillStyle = '#11151c';
  ctx.fillRect(58, 178, w - 116, 26);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 228px "JetBrains Mono", ui-monospace, monospace';

  // Multi-pass tubular neon glow (outer bloom -> saturated neon -> incandescent core)
  ctx.save();
  ctx.shadowColor = outerGlowHex;
  ctx.shadowBlur = 46;
  ctx.strokeStyle = outerGlowHex;
  ctx.lineWidth = 22;
  ctx.strokeText(numeral, w / 2, h / 2 + 8);

  ctx.shadowColor = midGlowHex;
  ctx.shadowBlur = 22;
  ctx.strokeStyle = midGlowHex;
  ctx.lineWidth = 12;
  ctx.strokeText(numeral, w / 2, h / 2 + 8);

  ctx.shadowBlur = 8;
  ctx.strokeStyle = '#fff5f2';
  ctx.lineWidth = 4.5;
  ctx.strokeText(numeral, w / 2, h / 2 + 8);
  ctx.restore();

  // Subtle electrode caps at top/bottom strokes
  ctx.fillStyle = '#202630';
  ctx.fillRect(w / 2 - 4, 52, 8, 12);
  ctx.fillRect(w / 2 - 4, h - 64, 8, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Builds Car 5's specialized environmental horror layer:
 * 1. Masked 1-bit Bayer-dithered directional blood drag-smear leading into the final third toward the console.
 * 2. Deeply darkened left (-Z) and right (+Z) recessed side alcoves revealing diegetic glowing neon numerals:
 *    - "10" on the LEFT wall (-Z)
 *    - "5" on the RIGHT wall (+Z)
 * 3. Sectioned overhead center-aisle fluorescent light banks with tight falloff & intermittent electrical sparking.
 */
export function buildCar5EnvironmentalHorrorLayer(
  group: THREE.Group,
  halfWidth: number,
  height: number,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  texs: THREE.Texture[],
  maxAnisotropy: number,
): Car5HorrorRig {
  // ---------------------------------------------------------------------------
  // 1. MASKED 1-BIT BAYER-DITHERED DRIED BLOOD DRAG-SMEAR ON FLOOR
  //    Leads from X = +2.2m through the forced cab doorway (X = +9.2m) to console (+10.9m)
  // ---------------------------------------------------------------------------
  const bloodTex = createBayerBloodSmearTexture(maxAnisotropy);
  texs.push(bloodTex);
  const bloodMat = new THREE.MeshStandardMaterial({
    map: bloodTex,
    transparent: true,
    opacity: 0.72,
    roughness: 0.56,
    metalness: 0.08,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  mats.push(bloodMat);

  const smearLen = 8.9;
  const smearW = 1.65;
  const smearGeo = new THREE.PlaneGeometry(smearLen, smearW);
  smearGeo.rotateX(-Math.PI / 2);
  geos.push(smearGeo);
  const smearMesh = new THREE.Mesh(smearGeo, bloodMat);
  smearMesh.position.set(6.55, 0.005, 0.04);
  smearMesh.renderOrder = 1;
  group.add(smearMesh);

  // ---------------------------------------------------------------------------
  // 2. DARKENED SIDE ALCOVES + DIEGETIC GLOWING NEON NUMERALS
  //    Facing forward (+X): Left Wall = -Z ("10"), Right Wall = +Z ("5")
  // ---------------------------------------------------------------------------
  const alcoveDarkMat = new THREE.MeshStandardMaterial({
    color: 0x090b0f,
    roughness: 0.94,
    metalness: 0.14,
  });
  const alcoveFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1b2029,
    roughness: 0.62,
    metalness: 0.72,
  });
  mats.push(alcoveDarkMat, alcoveFrameMat);

  const neon10Tex = createNeonNumeralTexture('10', '#ff2a4b', '#ff6b7a', maxAnisotropy);
  const neon5Tex = createNeonNumeralTexture('5', '#ff2a4b', '#ff6b7a', maxAnisotropy);
  texs.push(neon10Tex, neon5Tex);

  const neonLeftMat = new THREE.MeshStandardMaterial({
    map: neon10Tex,
    emissive: 0xff2b4a,
    emissiveMap: neon10Tex,
    emissiveIntensity: 1.95,
    roughness: 0.25,
    metalness: 0.1,
  });
  const neonRightMat = new THREE.MeshStandardMaterial({
    map: neon5Tex,
    emissive: 0xff2b4a,
    emissiveMap: neon5Tex,
    emissiveIntensity: 1.95,
    roughness: 0.25,
    metalness: 0.1,
  });
  mats.push(neonLeftMat, neonRightMat);

  const alcoveCenterX = 5.05;
  const alcoveWidthX = 2.65;
  const alcoveDepthZ = 0.56;

  // Build matching darkened recessed side alcoves on Left (-Z) and Right (+Z) walls
  ([-1, 1] as const).forEach((side) => {
    const wallInnerZ = side * (halfWidth - 0.03);
    const baffleCenterZ = side * (halfWidth - alcoveDepthZ / 2);

    // Pitch-dark alcove matte-black backplate covering the wall bay inside the alcove
    const backGeo = new THREE.BoxGeometry(alcoveWidthX, 2.15, 0.05);
    geos.push(backGeo);
    const backMesh = new THREE.Mesh(backGeo, alcoveDarkMat);
    backMesh.position.set(alcoveCenterX, 1.38, wallInnerZ);
    group.add(backMesh);

    // Light-blocking deep side-baffle partitions plunging the alcove into heavy shadow
    const sideWallGeo = new THREE.BoxGeometry(0.11, 2.55, alcoveDepthZ);
    geos.push(sideWallGeo);
    const frontBaffle = new THREE.Mesh(sideWallGeo, alcoveFrameMat);
    frontBaffle.position.set(alcoveCenterX + alcoveWidthX / 2, 1.35, baffleCenterZ);
    const rearBaffle = new THREE.Mesh(sideWallGeo, alcoveFrameMat);
    rearBaffle.position.set(alcoveCenterX - alcoveWidthX / 2, 1.35, baffleCenterZ);
    group.add(frontBaffle, rearBaffle);

    // Deep overhead alcove hood valance blocking center fluorescent spill
    const hoodGeo = new THREE.BoxGeometry(alcoveWidthX + 0.12, 0.36, alcoveDepthZ + 0.06);
    geos.push(hoodGeo);
    const hoodMesh = new THREE.Mesh(hoodGeo, alcoveDarkMat);
    hoodMesh.position.set(alcoveCenterX, 2.52, baffleCenterZ);
    group.add(hoodMesh);

    // Diegetic glowing neon numeral sign mounted flush inside the dark alcove wall
    const signGeo = new THREE.PlaneGeometry(1.08, 0.78);
    geos.push(signGeo);
    const signMesh = new THREE.Mesh(signGeo, side === -1 ? neonLeftMat : neonRightMat);
    signMesh.position.set(alcoveCenterX, 1.54, wallInnerZ - side * 0.045);
    // Left wall (-Z) faces inward toward +Z (rotY = 0); Right wall (+Z) faces inward toward -Z (rotY = PI)
    signMesh.rotation.y = side === -1 ? 0 : Math.PI;
    group.add(signMesh);
  });

  // Tight short-range neon spill lights inside each darkened alcove (strictly 1.9m decay so aisle stays dramatic!)
  const neonLeftLight = new THREE.PointLight(0xff2b4a, 0.95, 2.2, 2.0);
  neonLeftLight.position.set(alcoveCenterX, 1.54, -(halfWidth - 0.32));
  group.add(neonLeftLight);

  const neonRightLight = new THREE.PointLight(0xff2b4a, 0.95, 2.2, 2.0);
  neonRightLight.position.set(alcoveCenterX, 1.54, halfWidth - 0.32);
  group.add(neonRightLight);

  // ---------------------------------------------------------------------------
  // 3. SECTIONED OVERHEAD FLUORESCENT LIGHT BANKS WITH BAFFLED FALLOFF & SPARKS
  // ---------------------------------------------------------------------------
  const trofferMat = new THREE.MeshStandardMaterial({
    color: 0x161a21,
    roughness: 0.55,
    metalness: 0.78,
  });
  mats.push(trofferMat);

  const sectionSpecs: { x: number; canSpark: boolean; withSpot: boolean; phase: number }[] = [
    { x: -9.2, canSpark: false, withSpot: false, phase: 0.3 },
    { x: -4.8, canSpark: false, withSpot: true, phase: 1.7 },
    { x: -0.4, canSpark: true, withSpot: false, phase: 3.1 },
    { x: 4.1, canSpark: true, withSpot: true, phase: 4.9 },
    { x: 7.7, canSpark: true, withSpot: true, phase: 6.4 },
  ];

  const sections: Car5FluorescentSection[] = [];
  const trofferLen = 2.15;

  for (const spec of sectionSpecs) {
    // Recessed dark-steel baffled troffer housing along narrow center corridor spine (Z = 0)
    const housingGeo = new THREE.BoxGeometry(trofferLen + 0.14, 0.08, 0.44);
    geos.push(housingGeo);
    const housing = new THREE.Mesh(housingGeo, trofferMat);
    housing.position.set(spec.x, height - 0.04, 0);
    group.add(housing);

    // Side light-baffle skirts that physically focus light straight down the center aisle
    const skirtGeo = new THREE.BoxGeometry(trofferLen + 0.14, 0.11, 0.025);
    geos.push(skirtGeo);
    const skirtL = new THREE.Mesh(skirtGeo, trofferMat);
    skirtL.position.set(spec.x, height - 0.09, -0.22);
    const skirtR = new THREE.Mesh(skirtGeo, trofferMat);
    skirtR.position.set(spec.x, height - 0.09, 0.22);
    group.add(skirtL, skirtR);

    // Twin sectioned cold-white fluorescent glass tubes inside the troffer
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xe6f2ff,
      emissive: 0xdbeeff,
      emissiveIntensity: 2.0,
      roughness: 0.14,
    });
    mats.push(tubeMat);

    const tubeGeo = new THREE.CylinderGeometry(0.022, 0.022, trofferLen - 0.08, 10);
    tubeGeo.rotateZ(Math.PI / 2);
    geos.push(tubeGeo);
    ([-0.085, 0.085] as const).forEach((tz) => {
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.position.set(spec.x, height - 0.095, tz);
      group.add(tube);
    });

    // Focused narrow-cone SpotLight aimed straight down center aisle so side alcoves drop into deep darkness!
    let spotLight: THREE.SpotLight | null = null;
    if (spec.withSpot) {
      spotLight = new THREE.SpotLight(0xdceeff, 5.2, 7.6, 0.56, 0.62, 2.0);
      spotLight.position.set(spec.x, height - 0.12, 0);
      spotLight.target.position.set(spec.x, 0, 0);
      group.add(spotLight);
      group.add(spotLight.target);
    }

    sections.push({
      x: spec.x,
      tubeMat,
      spotLight,
      sparkOrigin: new THREE.Vector3(spec.x + 0.35, height - 0.12, 0.06),
      canSpark: spec.canSpark,
      phaseOffset: spec.phase,
      wasArcing: false,
    });
  }

  // Dedicated dynamic electrical arc-flash PointLight + pooled 3D shower sparks
  const sparkLight = new THREE.PointLight(0xffcf7a, 0, 5.5, 2.0);
  sparkLight.position.set(4.1, height - 0.2, 0);
  group.add(sparkLight);

  const sparkGeo = new THREE.BoxGeometry(0.018, 0.065, 0.018);
  geos.push(sparkGeo);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe4a3 });
  mats.push(sparkMat);

  const sparks: Car5SparkParticle[] = [];
  for (let i = 0; i < 24; i++) {
    const mesh = new THREE.Mesh(sparkGeo, sparkMat);
    mesh.visible = false;
    group.add(mesh);
    sparks.push({
      mesh,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.4,
    });
  }

  return {
    sections,
    sparkLight,
    sparks,
    neonLeftMat,
    neonRightMat,
    neonLeftLight,
    neonRightLight,
    sparkCooldown: 0,
  };
}
