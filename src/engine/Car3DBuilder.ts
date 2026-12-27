import * as THREE from 'three';
import {
  CAR_NODES,
  ITEM_CATALOG,
  NOTE_CATALOG,
  getCarChassis,
  type CabinId,
  type CarHotspotDef,
  type CarNodeId,
  type ValveId,
} from './gameReducer';
import {
  createMidTierSignTexture,
  createThreeTierLOD,
  type LODBudgetConfig,
} from './LODSystem';
import { createTrainPBRTextureSet } from './TrainTextureAtlas';
import {
  buildConductorIdCardAndLanyardProp,
  buildCrystalDecanterProp,
  buildLeatherBoundJournalProp,
  buildRealisticFlashlightProp,
  buildRealisticMasterKeyProp,
} from './Car1PropsBuilder';
import {
  buildCar5EnvironmentalHorrorLayer,
  type Car5HorrorRig,
} from './Car5CabDetails';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cabinDoorId?: CabinId;
}

export interface UnderBerthZone {
  cabinId: CabinId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuiltCabinDoorRig {
  cabinId: CabinId;
  doorGroup: THREE.Group;
  closedX: number;
  openX: number;
  currentX: number;
}

export interface BuiltFinaleRig {
  brakeLeverGroup: THREE.Group;
  throttleLeverGroup: THREE.Group;
  consoleStatusMat: THREE.MeshStandardMaterial;
  currentBrakeAngle: number;
}

export interface BuiltHotspot {
  def: CarHotspotDef;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  baseY: number;
  propAnimationMode?: 'orb' | 'grounded' | 'floating_key';
  propRoot?: THREE.Object3D;
}

export interface SteamPuff {
  sprite: THREE.Sprite;
  phase: number;
  speed: number;
  driftX: number;
  driftZ: number;
  maxHeight: number;
}

export interface BuiltValveRig {
  valveId: ValveId;
  wheelGroup: THREE.Group;
  gaugeMat: THREE.MeshStandardMaterial;
  plumeGroup: THREE.Group;
  puffs: SteamPuff[];
  currentSpin: number;
}

export interface BuiltAnomalyRig {
  tableSettingShiftGroup: THREE.Group | null;
  foldedNapkinMesh: THREE.Object3D | null;
  phantomReflectionMesh: THREE.Mesh | null;
  phantomReflectionMat: THREE.MeshBasicMaterial | null;
  breakerLeverGroup: THREE.Group | null;
  breakerLedMat: THREE.MeshStandardMaterial | null;
}

export interface BuiltGramophoneRig {
  turntableGroup: THREE.Group;
  tonearmGroup: THREE.Group;
  indicatorMat: THREE.MeshStandardMaterial;
}

export interface BuiltCar3D {
  carId: CarNodeId;
  group: THREE.Group;
  colliders: BoxCollider[];
  underBerthZones: UnderBerthZone[];
  hotspots: BuiltHotspot[];
  lodNodes: THREE.LOD[];
  valves: Partial<Record<ValveId, BuiltValveRig>>;
  cabinDoors: Partial<Record<CabinId, BuiltCabinDoorRig>>;
  finaleRig: BuiltFinaleRig | null;
  car5HorrorRig: Car5HorrorRig | null;
  anomalyRig: BuiltAnomalyRig | null;
  gramophoneRig: BuiltGramophoneRig | null;
  ceilingLightMats: THREE.MeshStandardMaterial[];
  flickerLightMats: THREE.MeshStandardMaterial[];
  bellowsSilhouettes: THREE.Object3D[];
  frontDoorPanel: THREE.Group | null;
  rearDoorPanel: THREE.Group;
  frontDoorIndicatorMat: THREE.MeshStandardMaterial;
  stationSideDoorPanel: THREE.Group | null;
  stationDoorIndicatorMat: THREE.MeshStandardMaterial | null;
  bellowsSteamPuffs: SteamPuff[];
  bellowsSteamGroup: THREE.Group;
  dispose: () => void;
}

function createSteamPuffTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(238, 242, 246, 0.85)');
  grad.addColorStop(0.45, 'rgba(215, 224, 234, 0.48)');
  grad.addColorStop(1, 'rgba(190, 200, 212, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSubwayFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7e848d';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle linoleum/concrete aggregate speckles (deterministic hash)
  let seed = 0x45d9f3b;
  for (let i = 0; i < 4200; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const x = (seed >>> 0) % 512;
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const y = (seed >>> 0) % 512;
    const shade = (seed & 3) === 0 ? '#69707a' : (seed & 3) === 1 ? '#9399a3' : '#737982';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle transverse subway floor panel seams & faint aisle wear streak
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.fillRect(0, 148, 512, 216);
  ctx.strokeStyle = 'rgba(42,48,56,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createTransitBlueSeatTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#2c537c');
  grad.addColorStop(0.5, '#24466b');
  grad.addColorStop(1, '#1c3756');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Weathered commuter transit-fabric grain & subtle seat-division ribs
  let seed = 0x27d4eb2d;
  for (let i = 0; i < 1800; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const x = (seed >>> 0) % 256;
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const y = (seed >>> 0) % 256;
    ctx.fillStyle = (seed & 1) === 0 ? 'rgba(180,208,235,0.07)' : 'rgba(10,20,34,0.12)';
    ctx.fillRect(x, y, 3, 2);
  }

  ctx.strokeStyle = 'rgba(12, 24, 38, 0.45)';
  ctx.lineWidth = 3;
  for (let x = 64; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCabDialFaceTexture(
  label: string,
  unit: string,
  accentColor: string,
  needleAngleRad: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  ctx.fillStyle = '#0e1217';
  ctx.fillRect(0, 0, 256, 256);

  // Dark parchment-slate recessed dial plate
  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 114);
  bg.addColorStop(0, '#1d242c');
  bg.addColorStop(1, '#0c1015');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 116, 0, Math.PI * 2);
  ctx.fill();

  // Redline warning arc
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 94, -Math.PI * 0.12, Math.PI * 0.24);
  ctx.stroke();

  // Analog tick marks
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI * 0.75 + (i / 24) * Math.PI * 1.5;
    const isMajor = i % 4 === 0;
    const r0 = isMajor ? 78 : 88;
    const r1 = 102;
    ctx.strokeStyle = i >= 20 ? '#f87171' : isMajor ? '#f3e7cf' : '#7b8794';
    ctx.lineWidth = isMajor ? 3.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Dial typography
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy - 30);
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 16px monospace';
  ctx.fillText(unit, cx, cy + 58);

  // Needle
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(needleAngleRad);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(84, 0);
  ctx.stroke();
  ctx.restore();

  // Center brass pin
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  geos: THREE.BufferGeometry[],
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  geos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  geos: THREE.BufferGeometry[],
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(rt, rb, h, segs);
  geos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Art Deco frosted-glass & brass table lamp casting warm amber ambiance */
function addArtDecoTableLamp(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  brassMat: THREE.Material,
  glowMat: THREE.MeshStandardMaterial,
  geos: THREE.BufferGeometry[],
): void {
  addCyl(parent, 0.065, 0.085, 0.03, 12, x, y + 0.015, z, brassMat, geos);
  addCyl(parent, 0.014, 0.018, 0.22, 8, x, y + 0.13, z, brassMat, geos);
  const shadeGeo = new THREE.ConeGeometry(0.11, 0.13, 14);
  geos.push(shadeGeo);
  const shade = new THREE.Mesh(shadeGeo, glowMat);
  shade.position.set(x, y + 0.26, z);
  parent.add(shade);
}

/** Lavish round marble-top bistro/cocktail table with turned brass pedestal & lamp */
function addRoundMarbleTable(
  parent: THREE.Object3D,
  x: number,
  z: number,
  radius: number,
  marbleMat: THREE.Material,
  brassMat: THREE.Material,
  lampGlowMat: THREE.MeshStandardMaterial,
  geos: THREE.BufferGeometry[],
  withLamp = true,
): void {
  // Turned brass floor base + fluted column
  addCyl(parent, 0.08, 0.24, 0.06, 16, x, 0.03, z, brassMat, geos);
  addCyl(parent, 0.04, 0.055, 0.68, 12, x, 0.37, z, brassMat, geos);
  // Brass bevel ring under marble top
  addCyl(parent, radius + 0.025, radius + 0.015, 0.035, 22, x, 0.72, z, brassMat, geos);
  // Polished white-veined marble tabletop
  addCyl(parent, radius, radius, 0.04, 22, x, 0.75, z, marbleMat, geos);

  if (withLamp) {
    addArtDecoTableLamp(parent, x, 0.77, z, brassMat, lampGlowMat, geos);
  }
}

/** Curved velvet-and-brass café chair tucked beside round cocktail tables */
function addBistroChair(
  parent: THREE.Object3D,
  x: number,
  z: number,
  rotY: number,
  velvetMat: THREE.Material,
  brassMat: THREE.Material,
  woodMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  parent.add(g);

  // 4 tapered mahogany legs with brass ferrules
  [
    [-0.17, -0.17],
    [0.17, -0.17],
    [-0.17, 0.17],
    [0.17, 0.17],
  ].forEach(([lx, lz]) => {
    addCyl(g, 0.018, 0.014, 0.45, 8, lx, 0.225, lz, woodMat, geos);
  });
  // Round tufted velvet cushion seat
  addCyl(g, 0.23, 0.22, 0.08, 16, 0, 0.46, 0, velvetMat, geos);
  // Curved brass-framed backrest
  addBox(g, 0.42, 0.34, 0.06, 0, 0.74, -0.19, velvetMat, geos);
  addBox(g, 0.45, 0.035, 0.075, 0, 0.92, -0.19, brassMat, geos);
}

/**
 * Lavish Semicircular Round Tufted-Velvet Booth (Horror Cinema Orient-Express Cabaret style!)
 * curves around a round small marble-top table with glowing Art Deco table lamp.
 */
function buildRoundVelvetBooth(
  parent: THREE.Object3D,
  centerX: number,
  wallSide: -1 | 1,
  halfWidth: number,
  velvetMat: THREE.Material,
  woodMat: THREE.Material,
  brassMat: THREE.Material,
  marbleMat: THREE.Material,
  lampGlowMat: THREE.MeshStandardMaterial,
  geos: THREE.BufferGeometry[],
  colliders: BoxCollider[],
  includeLamp = true,
): void {
  const boothZ = wallSide * (halfWidth - 0.56);
  const arcR = 0.88;
  const segs = 7;

  // Semicircular curved booth banquette hugging the window wall and curving inward around the round table!
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    // Curve wraps along the wall side from -72 deg to +72 deg
    const a = -Math.PI * 0.44 + t * Math.PI * 0.88;
    const sx = centerX + Math.sin(a) * arcR;
    const sz = boothZ + wallSide * (Math.cos(a) * 0.44 - 0.04);

    const seg = new THREE.Group();
    seg.position.set(sx, 0, sz);
    seg.rotation.y = wallSide > 0 ? a : Math.PI - a;
    parent.add(seg);

    // Mahogany curved plinth & brass kickplate
    addBox(seg, 0.42, 0.16, 0.48, 0, 0.08, 0, woodMat, geos);
    addBox(seg, 0.43, 0.04, 0.5, 0, 0.02, 0, brassMat, geos);
    // Plush tufted velvet seat cushion
    addBox(seg, 0.41, 0.28, 0.46, 0, 0.3, 0, velvetMat, geos);
    // High curved tufted velvet backrest + mahogany crown molding
    addBox(seg, 0.41, 0.64, 0.14, 0, 0.74, 0.18, velvetMat, geos);
    addBox(seg, 0.43, 0.05, 0.17, 0, 1.07, 0.18, brassMat, geos);
  }

  // Round small marble cocktail table nested cleanly inside the curved booth!
  const tableZ = wallSide * (halfWidth - 0.94);
  addRoundMarbleTable(
    parent,
    centerX,
    tableZ,
    0.44,
    marbleMat,
    brassMat,
    lampGlowMat,
    geos,
    includeLamp,
  );

  // Single smooth compact collider keeping the central promenade wide open!
  colliders.push({
    minX: centerX - 1.06,
    maxX: centerX + 1.06,
    minZ: wallSide < 0 ? -halfWidth : halfWidth - 1.38,
    maxZ: wallSide < 0 ? -halfWidth + 1.38 : halfWidth,
  });
}

/**
 * CAR 2 SIGNATURE: Grand Curved Art Deco Corner Bar (Port-Fore Corner, X = +3.2..+9.6, Z = -1.85..-0.15)
 * - Sweeping curved mahogany & brass fluted corner bar counter with white-veined marble top
 * - Backlit arched mirror & tiered liquor gallery stocked with glowing glass bottles
 * - Swivel velvet bar stools along outer edge
 * - Generous 0.85m walkable bartender passage BEHIND the bar!
 */
function buildGrandCornerBarCar2(
  parent: THREE.Object3D,
  halfWidth: number,
  woodMat: THREE.Material,
  marbleMat: THREE.Material,
  brassMat: THREE.Material,
  velvetMat: THREE.Material,
  mirrorMat: THREE.Material,
  lampGlowMat: THREE.MeshStandardMaterial,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  colliders: BoxCollider[],
): void {
  // Corner bar footprint: straight run along Z = -0.62 from X = +5.2..+9.4, curving gracefully back toward port wall at X = +3.8..-0.62 -> -1.45!
  // Leaves open bartender entry at X = +3.2..+4.2 and full behind-the-bar floor at Z = -1.80..-0.92!
  const barRunLen = 4.2;
  const barRunCenterX = 7.3;
  const barFrontZ = -0.62;

  // Main mahogany fluted counter facing the lounge (+Z)
  addBox(parent, barRunLen, 1.04, 0.34, barRunCenterX, 0.52, barFrontZ, woodMat, geos);
  addBox(parent, barRunLen + 0.14, 0.06, 0.48, barRunCenterX, 1.07, barFrontZ + 0.02, marbleMat, geos);
  addBox(parent, barRunLen + 0.16, 0.03, 0.5, barRunCenterX, 1.03, barFrontZ + 0.02, brassMat, geos);
  // Brass Art Deco vertical pilasters & footrail
  addBox(parent, barRunLen + 0.1, 0.04, 0.04, barRunCenterX, 0.18, barFrontZ + 0.28, brassMat, geos);
  for (let bx = 5.4; bx <= 9.2; bx += 0.95) {
    addBox(parent, 0.05, 0.96, 0.05, bx, 0.52, barFrontZ + 0.17, brassMat, geos);
  }

  // Sweeping Curved Quarter-Round Corner Turn (connects X = +5.2, Z = -0.62 around to X = +4.1, Z = -1.25)
  const curveSteps = 5;
  for (let i = 0; i < curveSteps; i++) {
    const t = i / (curveSteps - 1);
    const a = Math.PI * 0.5 + t * Math.PI * 0.42;
    const cx = 5.2 + Math.cos(a) * 0.95;
    const cz = -1.52 + Math.sin(a) * 0.9;
    const seg = new THREE.Group();
    seg.position.set(cx, 0, cz);
    seg.rotation.y = a - Math.PI / 2;
    parent.add(seg);
    addBox(seg, 0.34, 1.04, 0.34, 0, 0.52, 0, woodMat, geos);
    addBox(seg, 0.4, 0.06, 0.46, 0, 1.07, 0, marbleMat, geos);
    addBox(seg, 0.38, 0.035, 0.035, 0, 0.18, 0.24, brassMat, geos);
  }

  // 3 Plush Velvet & Brass Swivel Bar Stools along the outside of the corner bar
  [5.6, 7.1, 8.6].forEach((sx) => {
    addCyl(parent, 0.05, 0.16, 0.04, 12, sx, 0.02, barFrontZ + 0.52, brassMat, geos);
    addCyl(parent, 0.028, 0.032, 0.68, 10, sx, 0.36, barFrontZ + 0.52, brassMat, geos);
    addCyl(parent, 0.19, 0.18, 0.09, 16, sx, 0.72, barFrontZ + 0.52, velvetMat, geos);
  });

  // Backlit Arched Mirror & 3-Tier Curated Art Deco Display Gallery flush against the port (-Z) corner wall
  const backZ = -halfWidth + 0.13;
  const shelfZ = backZ + 0.12;
  addBox(parent, 4.6, 2.35, 0.12, 7.3, 1.25, backZ, woodMat, geos);
  addBox(parent, 4.2, 1.25, 0.04, 7.3, 1.62, backZ + 0.07, mirrorMat, geos);
  addBox(parent, 4.35, 0.06, 0.24, 7.3, 1.02, shelfZ, marbleMat, geos);
  addBox(parent, 4.35, 0.036, 0.20, 7.3, 1.45, shelfZ, brassMat, geos);
  addBox(parent, 4.35, 0.036, 0.20, 7.3, 1.86, shelfZ, brassMat, geos);
  // Warm golden cornice backlight bar above gallery shelves
  addBox(parent, 4.2, 0.05, 0.1, 7.3, 2.28, backZ + 0.12, lampGlowMat, geos);

  // =========================================================================
  // SHELF TIER 3 (TOP SHELF, y = 1.878): SCALE MINIATURE TOY TRAIN + ART DECO CLOCK + BOOKS
  // =========================================================================
  const topY = 1.878;
  const trainBaseMat = new THREE.MeshStandardMaterial({ color: 0x26170f, roughness: 0.55, metalness: 0.1 });
  const locoBodyMat = new THREE.MeshStandardMaterial({ color: 0x163829, roughness: 0.28, metalness: 0.42 });
  const locoIronMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.4, metalness: 0.78 });
  const coachBurgundyMat = new THREE.MeshStandardMaterial({ color: 0x5c1824, roughness: 0.34, metalness: 0.24 });
  const coachWalnutMat = new THREE.MeshStandardMaterial({ color: 0x4b2a17, roughness: 0.38, metalness: 0.18 });
  const miniWindowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffdf9a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  mats.push(trainBaseMat, locoBodyMat, locoIronMat, coachBurgundyMat, coachWalnutMat, miniWindowGlowMat);

  // Miniature display track plinth + wooden sleepers + twin polished brass rails (X = 5.45..7.85)
  addBox(parent, 2.38, 0.014, 0.12, 6.64, topY + 0.007, shelfZ + 0.01, trainBaseMat, geos);
  for (let tx = 5.50; tx <= 7.78; tx += 0.075) {
    addBox(parent, 0.018, 0.008, 0.092, tx, topY + 0.016, shelfZ + 0.01, coachWalnutMat, geos);
  }
  addBox(parent, 2.32, 0.008, 0.007, 6.64, topY + 0.023, shelfZ - 0.018, brassMat, geos);
  addBox(parent, 2.32, 0.008, 0.007, 6.64, topY + 0.023, shelfZ + 0.038, brassMat, geos);

  const railTopY = topY + 0.027;

  // 1) Miniature Steam Locomotive (facing -X along the shelf)
  const locoGroup = new THREE.Group();
  locoGroup.position.set(5.84, railTopY, shelfZ + 0.01);
  parent.add(locoGroup);
  // Chassis frame
  addBox(locoGroup, 0.44, 0.022, 0.072, 0, 0.032, 0, locoIronMat, geos);
  // Cylindrical boiler barrel (rotated along X)
  const boilerGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.27, 14);
  boilerGeo.rotateZ(Math.PI / 2);
  geos.push(boilerGeo);
  const boilerMesh = new THREE.Mesh(boilerGeo, locoBodyMat);
  boilerMesh.position.set(-0.04, 0.076, 0);
  locoGroup.add(boilerMesh);
  // Brass boiler rings, flared smokestack, steam dome & warm headlamp
  const bandGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.008, 14);
  bandGeo.rotateZ(Math.PI / 2);
  geos.push(bandGeo);
  [-0.13, -0.04, 0.05].forEach((rx) => {
    const band = new THREE.Mesh(bandGeo, brassMat);
    band.position.set(rx, 0.076, 0);
    locoGroup.add(band);
  });
  addCyl(locoGroup, 0.016, 0.011, 0.052, 10, -0.145, 0.128, 0, locoIronMat, geos);
  addCyl(locoGroup, 0.019, 0.016, 0.01, 10, -0.145, 0.156, 0, brassMat, geos);
  addCyl(locoGroup, 0.018, 0.022, 0.026, 10, -0.04, 0.122, 0, brassMat, geos);
  // Front smokebox plate & glowing warm brass headlamp
  const frontDiskGeo = new THREE.CylinderGeometry(0.034, 0.036, 0.012, 14);
  frontDiskGeo.rotateZ(Math.PI / 2);
  geos.push(frontDiskGeo);
  const frontDisk = new THREE.Mesh(frontDiskGeo, locoIronMat);
  frontDisk.position.set(-0.178, 0.076, 0);
  locoGroup.add(frontDisk);
  const lampGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.018, 10);
  lampGeo.rotateZ(Math.PI / 2);
  geos.push(lampGeo);
  const headLamp = new THREE.Mesh(lampGeo, miniWindowGlowMat);
  headLamp.position.set(-0.19, 0.104, 0);
  locoGroup.add(headLamp);
  // Cowcatcher plow
  const plowGeo = new THREE.ConeGeometry(0.038, 0.055, 4);
  plowGeo.rotateZ(Math.PI / 2);
  geos.push(plowGeo);
  const plow = new THREE.Mesh(plowGeo, brassMat);
  plow.position.set(-0.225, 0.024, 0);
  locoGroup.add(plow);
  // Engineer cab with crimson roof & lit side window
  addBox(locoGroup, 0.12, 0.095, 0.082, 0.15, 0.09, 0, locoBodyMat, geos);
  addBox(locoGroup, 0.145, 0.014, 0.094, 0.15, 0.144, 0, coachBurgundyMat, geos);
  addBox(locoGroup, 0.052, 0.034, 0.086, 0.15, 0.102, 0, miniWindowGlowMat, geos);
  // 6 spoked brass drive wheels & connecting rods
  const miniWheelGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.008, 12);
  miniWheelGeo.rotateX(Math.PI / 2);
  geos.push(miniWheelGeo);
  [-0.14, -0.05, 0.04, 0.14].forEach((wx) => {
    [-0.036, 0.036].forEach((wz) => {
      const w = new THREE.Mesh(miniWheelGeo, brassMat);
      w.position.set(wx, 0.022, wz);
      locoGroup.add(w);
    });
  });
  addBox(locoGroup, 0.29, 0.006, 0.006, -0.045, 0.024, 0.042, brassMat, geos);

  // 2) Miniature Coal Tender
  const tenderX = 6.32;
  addBox(parent, 0.24, 0.068, 0.076, tenderX, railTopY + 0.056, shelfZ + 0.01, locoIronMat, geos);
  addBox(parent, 0.25, 0.01, 0.082, tenderX, railTopY + 0.092, shelfZ + 0.01, brassMat, geos);
  addBox(parent, 0.18, 0.026, 0.056, tenderX, railTopY + 0.104, shelfZ + 0.01, locoIronMat, geos);
  // Coupler bar from loco to tender
  addBox(parent, 0.10, 0.008, 0.012, 6.13, railTopY + 0.032, shelfZ + 0.01, brassMat, geos);
  [tenderX - 0.075, tenderX + 0.075].forEach((wx) => {
    [-0.034, 0.034].forEach((wz) => {
      const w = new THREE.Mesh(miniWheelGeo, brassMat);
      w.position.set(wx, railTopY + 0.02, shelfZ + 0.01 + wz);
      parent.add(w);
    });
  });

  // 3) Miniature Pullman Dining Car & Observation Caboose
  const miniCoaches = [
    { cx: 6.84, bodyMat: locoBodyMat, isRear: false },
    { cx: 7.42, bodyMat: coachBurgundyMat, isRear: true },
  ];
  miniCoaches.forEach(({ cx, bodyMat, isRear }) => {
    // Coupler
    addBox(parent, 0.09, 0.008, 0.012, cx - 0.30, railTopY + 0.032, shelfZ + 0.01, brassMat, geos);
    // Underframe & body
    addBox(parent, 0.46, 0.018, 0.076, cx, railTopY + 0.03, shelfZ + 0.01, locoIronMat, geos);
    addBox(parent, 0.44, 0.082, 0.078, cx, railTopY + 0.08, shelfZ + 0.01, bodyMat, geos);
    // Clerestory roof
    addBox(parent, 0.47, 0.012, 0.088, cx, railTopY + 0.125, shelfZ + 0.01, coachWalnutMat, geos);
    addBox(parent, 0.36, 0.014, 0.044, cx, railTopY + 0.136, shelfZ + 0.01, brassMat, geos);
    // Glowing golden miniature passenger windows along front face (+Z)
    for (let wi = -1.5; wi <= 1.5; wi += 1.0) {
      addBox(parent, 0.068, 0.036, 0.082, cx + wi * 0.095, railTopY + 0.084, shelfZ + 0.01, miniWindowGlowMat, geos);
    }
    // Bogie wheels
    [cx - 0.16, cx - 0.11, cx + 0.11, cx + 0.16].forEach((wx) => {
      [-0.034, 0.034].forEach((wz) => {
        const w = new THREE.Mesh(miniWheelGeo, brassMat);
        w.position.set(wx, railTopY + 0.018, shelfZ + 0.01 + wz);
        parent.add(w);
      });
    });
    // Observation balcony & tiny tail lantern on rear coach
    if (isRear) {
      addBox(parent, 0.05, 0.035, 0.076, cx + 0.245, railTopY + 0.056, shelfZ + 0.01, brassMat, geos);
      addCyl(parent, 0.008, 0.008, 0.02, 8, cx + 0.265, railTopY + 0.085, shelfZ + 0.01, miniWindowGlowMat, geos);
    }
  });

  // Art Deco Arched Mantel Clock on Top Shelf Right (X = 8.32)
  const clockX = 8.32;
  addBox(parent, 0.28, 0.022, 0.11, clockX, topY + 0.011, shelfZ + 0.01, brassMat, geos);
  addBox(parent, 0.22, 0.15, 0.09, clockX, topY + 0.096, shelfZ + 0.01, coachWalnutMat, geos);
  const clockArchGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.09, 18, 1, false, 0, Math.PI);
  clockArchGeo.rotateX(Math.PI / 2);
  clockArchGeo.rotateZ(Math.PI / 2);
  geos.push(clockArchGeo);
  const clockArch = new THREE.Mesh(clockArchGeo, coachWalnutMat);
  clockArch.position.set(clockX, topY + 0.168, shelfZ + 0.01);
  parent.add(clockArch);
  const clockFaceMat = new THREE.MeshStandardMaterial({
    color: 0xf4ead2,
    emissive: 0x3b2f1c,
    emissiveIntensity: 0.28,
    roughness: 0.45,
  });
  mats.push(clockFaceMat);
  const dialGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.008, 20);
  dialGeo.rotateX(Math.PI / 2);
  geos.push(dialGeo);
  const dialMesh = new THREE.Mesh(dialGeo, clockFaceMat);
  dialMesh.position.set(clockX, topY + 0.155, shelfZ + 0.058);
  parent.add(dialMesh);
  const bezelGeo = new THREE.TorusGeometry(0.071, 0.006, 8, 24);
  geos.push(bezelGeo);
  const bezel = new THREE.Mesh(bezelGeo, brassMat);
  bezel.position.set(clockX, topY + 0.155, shelfZ + 0.061);
  parent.add(bezel);
  // Clock hands fixed at 11:55
  addBox(parent, 0.006, 0.044, 0.004, clockX - 0.008, topY + 0.172, shelfZ + 0.065, locoIronMat, geos);
  addBox(parent, 0.032, 0.005, 0.004, clockX + 0.012, topY + 0.155, shelfZ + 0.065, locoIronMat, geos);

  // Stacked Vintage Hardcover Bar Guides & Ledger Volumes (X = 8.92)
  const bookNavyMat = new THREE.MeshStandardMaterial({ color: 0x1e2c44, roughness: 0.68, metalness: 0.06 });
  mats.push(bookNavyMat);
  const bookMats = [locoBodyMat, coachBurgundyMat, bookNavyMat, coachWalnutMat];
  for (let bi = 0; bi < 4; bi++) {
    const bx = 8.78 + bi * 0.042;
    const bh = 0.21 + (bi % 2) * 0.025;
    addBox(parent, 0.032, bh, 0.135, bx, topY + bh / 2, shelfZ + 0.01, bookMats[bi], geos);
    addBox(parent, 0.034, 0.009, 0.006, bx, topY + bh * 0.72, shelfZ + 0.079, brassMat, geos);
  }
  // Leaning bookend volume
  const leanBook = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.20, 0.135), coachBurgundyMat);
  geos.push(leanBook.geometry);
  leanBook.position.set(9.02, topY + 0.095, shelfZ + 0.01);
  leanBook.rotation.z = 0.28;
  parent.add(leanBook);

  // =========================================================================
  // SHELF TIER 2 (MIDDLE SHELF, y = 1.468): CRYSTAL STEMWARE, 4 SCULPTED LUXURY BOTTLES, SHAKER & ICE BUCKET
  // =========================================================================
  const midY = 1.468;

  const crystalGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xebf5ff,
    roughness: 0.06,
    metalness: 0.05,
    transparent: true,
    opacity: 0.44,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const silverChromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdce4ee,
    roughness: 0.14,
    metalness: 0.94,
    clearcoat: 0.35,
  });
  const labelPaperMat = new THREE.MeshStandardMaterial({
    color: 0xede2cb,
    roughness: 0.85,
    metalness: 0.02,
  });
  const waxSealMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.36,
    metalness: 0.08,
  });
  const darkEmeraldGlass = new THREE.MeshPhysicalMaterial({
    color: 0x0e2a1f,
    roughness: 0.09,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const darkCognacGlass = new THREE.MeshPhysicalMaterial({
    color: 0x4b1f0c,
    emissive: 0x260c02,
    emissiveIntensity: 0.28,
    roughness: 0.1,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const darkBordeauxGlass = new THREE.MeshPhysicalMaterial({
    color: 0x260914,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const frostedGinGlass = new THREE.MeshPhysicalMaterial({
    color: 0xd8e8f6,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.62,
    clearcoat: 0.9,
  });
  mats.push(
    crystalGlassMat,
    silverChromeMat,
    labelPaperMat,
    waxSealMat,
    darkEmeraldGlass,
    darkCognacGlass,
    darkBordeauxGlass,
    frostedGinGlass,
  );

  // 1) 4 Delicate Cut-Crystal Coupe Cocktail Glasses (LatheGeometry, X = 5.45..6.10)
  const coupeProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.034, 0.006),
    new THREE.Vector2(0.006, 0.012),
    new THREE.Vector2(0.005, 0.088),
    new THREE.Vector2(0.014, 0.098),
    new THREE.Vector2(0.048, 0.114),
    new THREE.Vector2(0.052, 0.148),
    new THREE.Vector2(0.049, 0.148),
    new THREE.Vector2(0.043, 0.116),
    new THREE.Vector2(0.0, 0.104),
  ];
  const coupeGeo = new THREE.LatheGeometry(coupeProfile, 16);
  geos.push(coupeGeo);
  [5.46, 5.66, 5.86, 6.06].forEach((gx) => {
    const glass = new THREE.Mesh(coupeGeo, crystalGlassMat);
    glass.position.set(gx, midY, shelfZ + 0.01);
    parent.add(glass);
  });

  // 2) ONLY 4 Sculpted Luxury Vintage Spirit Bottles (LatheGeometry curved shoulders, foil necks, cream labels)
  const tallWineProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.038, 0.0),
    new THREE.Vector2(0.040, 0.17),
    new THREE.Vector2(0.034, 0.21),
    new THREE.Vector2(0.016, 0.24),
    new THREE.Vector2(0.014, 0.305),
    new THREE.Vector2(0.017, 0.312),
    new THREE.Vector2(0.013, 0.318),
    new THREE.Vector2(0.0, 0.318),
  ];
  const cognacDecanterProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.052, 0.0),
    new THREE.Vector2(0.056, 0.035),
    new THREE.Vector2(0.052, 0.135),
    new THREE.Vector2(0.034, 0.175),
    new THREE.Vector2(0.017, 0.195),
    new THREE.Vector2(0.016, 0.245),
    new THREE.Vector2(0.022, 0.254),
    new THREE.Vector2(0.0, 0.254),
  ];
  const tallWineGeo = new THREE.LatheGeometry(tallWineProfile, 18);
  const cognacGeo = new THREE.LatheGeometry(cognacDecanterProfile, 18);
  geos.push(tallWineGeo, cognacGeo);

  const luxuryBottles = [
    { x: 6.52, geo: tallWineGeo, mat: darkEmeraldGlass, foilMat: brassMat, labelY: 0.105, labelR: 0.041, neckY: 0.292 },
    { x: 6.84, geo: cognacGeo, mat: darkCognacGlass, foilMat: brassMat, labelY: 0.088, labelR: 0.055, neckY: 0.232 },
    { x: 7.16, geo: tallWineGeo, mat: darkBordeauxGlass, foilMat: waxSealMat, labelY: 0.105, labelR: 0.041, neckY: 0.292 },
    { x: 7.46, geo: tallWineGeo, mat: frostedGinGlass, foilMat: silverChromeMat, labelY: 0.112, labelR: 0.041, neckY: 0.292 },
  ];
  luxuryBottles.forEach((b) => {
    const bMesh = new THREE.Mesh(b.geo, b.mat);
    bMesh.position.set(b.x, midY, shelfZ + 0.01);
    parent.add(bMesh);
    // Curved parchment front label
    const lblGeo = new THREE.CylinderGeometry(b.labelR, b.labelR, 0.072, 14, 1, true, -0.75, 1.5);
    geos.push(lblGeo);
    const lbl = new THREE.Mesh(lblGeo, labelPaperMat);
    lbl.position.set(b.x, midY + b.labelY, shelfZ + 0.01);
    parent.add(lbl);
    // Metallic foil / wax neck capsule
    addCyl(parent, 0.0165, 0.0165, 0.048, 12, b.x, midY + b.neckY, shelfZ + 0.01, b.foilMat, geos);
  });

  // 3) Polished Silver Cobbler Cocktail Shaker, Brass Ice Bucket & Hourglass Jigger (X = 7.94..8.56)
  const shakerProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.032, 0.0),
    new THREE.Vector2(0.044, 0.155),
    new THREE.Vector2(0.042, 0.165),
    new THREE.Vector2(0.024, 0.205),
    new THREE.Vector2(0.021, 0.232),
    new THREE.Vector2(0.0, 0.236),
  ];
  const shakerGeo = new THREE.LatheGeometry(shakerProfile, 18);
  geos.push(shakerGeo);
  const shaker = new THREE.Mesh(shakerGeo, silverChromeMat);
  shaker.position.set(7.96, midY, shelfZ + 0.01);
  parent.add(shaker);

  // Brass Ice Bucket with twin ring handles & gleaming ice cubes
  const bucketX = 8.28;
  addCyl(parent, 0.072, 0.056, 0.155, 16, bucketX, midY + 0.078, shelfZ + 0.01, brassMat, geos);
  addCyl(parent, 0.075, 0.075, 0.01, 16, bucketX, midY + 0.155, shelfZ + 0.01, silverChromeMat, geos);
  const ringGeo = new THREE.TorusGeometry(0.018, 0.004, 8, 14);
  geos.push(ringGeo);
  [-0.072, 0.072].forEach((rx) => {
    const r = new THREE.Mesh(ringGeo, brassMat);
    r.position.set(bucketX + rx, midY + 0.105, shelfZ + 0.01);
    r.rotation.y = Math.PI / 2;
    parent.add(r);
  });
  // Double-sided hourglass brass jigger
  addCyl(parent, 0.024, 0.01, 0.042, 12, 8.54, midY + 0.064, shelfZ + 0.01, brassMat, geos);
  addCyl(parent, 0.01, 0.022, 0.042, 12, 8.54, midY + 0.021, shelfZ + 0.01, brassMat, geos);

  // 4) Vintage Brass Bar Service Bell & Embossed Coaster Stack (X = 8.95)
  addCyl(parent, 0.052, 0.058, 0.016, 16, 8.92, midY + 0.008, shelfZ + 0.01, coachWalnutMat, geos);
  const bellDomeGeo = new THREE.SphereGeometry(0.044, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  geos.push(bellDomeGeo);
  const bellDome = new THREE.Mesh(bellDomeGeo, brassMat);
  bellDome.position.set(8.92, midY + 0.016, shelfZ + 0.01);
  parent.add(bellDome);
  addCyl(parent, 0.012, 0.012, 0.014, 10, 8.92, midY + 0.064, shelfZ + 0.01, silverChromeMat, geos);
  addCyl(parent, 0.044, 0.044, 0.026, 14, 9.12, midY + 0.013, shelfZ + 0.01, brassMat, geos);

  // =========================================================================
  // SHELF TIER 1 (LOWER MARBLE BACK COUNTER, y = 1.05): TRAY + ROCKS GLASSES & BRASS COFFEE SAMOVAR
  // (Center X = 7.2 stays open for the interactive 1927 Crystal Decanter pickup!)
  // =========================================================================
  const counterY = 1.05;
  // Left: Brass serving tray with 2 crystal rocks glasses
  addCyl(parent, 0.14, 0.13, 0.012, 18, 5.75, counterY + 0.006, shelfZ + 0.01, brassMat, geos);
  [5.69, 5.81].forEach((rx) => {
    addCyl(parent, 0.032, 0.028, 0.078, 12, rx, counterY + 0.05, shelfZ + 0.01, crystalGlassMat, geos);
  });
  // Right: Vintage Brass Coffee Samovar / Espresso Urn (X = 8.75)
  addBox(parent, 0.16, 0.024, 0.16, 8.75, counterY + 0.012, shelfZ + 0.01, coachWalnutMat, geos);
  addCyl(parent, 0.055, 0.072, 0.05, 14, 8.75, counterY + 0.048, shelfZ + 0.01, brassMat, geos);
  addCyl(parent, 0.078, 0.068, 0.17, 16, 8.75, counterY + 0.155, shelfZ + 0.01, brassMat, geos);
  const urnLidGeo = new THREE.SphereGeometry(0.074, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  geos.push(urnLidGeo);
  const urnLid = new THREE.Mesh(urnLidGeo, brassMat);
  urnLid.position.set(8.75, counterY + 0.24, shelfZ + 0.01);
  parent.add(urnLid);
  addCyl(parent, 0.014, 0.01, 0.032, 10, 8.75, counterY + 0.32, shelfZ + 0.01, coachWalnutMat, geos);
  // Brass spigot facing forward (+Z)
  addBox(parent, 0.018, 0.018, 0.055, 8.75, counterY + 0.125, shelfZ + 0.095, brassMat, geos);

  // Overhead Brass Stemware Canopy hung from ceiling above the Corner Bar
  addBox(parent, 4.3, 0.07, 0.54, 7.3, 2.48, barFrontZ, woodMat, geos);
  addBox(parent, 4.36, 0.03, 0.58, 7.3, 2.44, barFrontZ, brassMat, geos);
  [5.4, 9.2].forEach((px) => {
    addCyl(parent, 0.022, 0.022, 0.52, 8, px, 2.74, barFrontZ, brassMat, geos);
  });

  // Compact collider strictly on the bar counter body (leaves X = +3.2..+4.2 entrance & Z = -1.80..-0.95 behind-bar COMPLETELY OPEN!)
  colliders.push(
    { minX: 5.1, maxX: 9.5, minZ: barFrontZ - 0.22, maxZ: barFrontZ + 0.42 },
    { minX: 4.35, maxX: 5.15, minZ: -1.02, maxZ: barFrontZ + 0.15 },
  );
}

/** Vintage Interactive Brass-Horn Gramophone on an inlaid mahogany corner pedestal */
function addBrassGramophone(
  parent: THREE.Object3D,
  x: number,
  z: number,
  woodMat: THREE.Material,
  brassMat: THREE.Material,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
): BuiltGramophoneRig {
  // Mahogany pedestal & upper cabinet
  addBox(parent, 0.50, 0.82, 0.50, x, 0.41, z, woodMat, geos);
  addBox(parent, 0.40, 0.18, 0.40, x, 0.91, z, woodMat, geos);
  addBox(parent, 0.42, 0.02, 0.42, x, 0.82, z, brassMat, geos);

  // Brass crank handle on cabinet side facing the aisle (-Z)
  addCyl(parent, 0.01, 0.01, 0.11, 8, x, 0.91, z - 0.24, brassMat, geos);

  // Spinning 78-RPM shellac vinyl platter + crimson/gold center label
  const vinylMat = new THREE.MeshStandardMaterial({
    color: 0x111317,
    roughness: 0.24,
    metalness: 0.28,
  });
  const labelMat = new THREE.MeshStandardMaterial({
    color: 0x8f1d28,
    emissive: 0x260609,
    emissiveIntensity: 0.25,
    roughness: 0.55,
  });
  const indicatorMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    emissive: 0x111827,
    emissiveIntensity: 0.2,
    roughness: 0.22,
    metalness: 0.35,
  });
  mats.push(vinylMat, labelMat, indicatorMat);

  const turntableGroup = new THREE.Group();
  turntableGroup.position.set(x, 1.012, z);
  parent.add(turntableGroup);

  addCyl(turntableGroup, 0.155, 0.16, 0.014, 24, 0, 0, 0, brassMat, geos);
  addCyl(turntableGroup, 0.145, 0.145, 0.008, 24, 0, 0.010, 0, vinylMat, geos);
  addCyl(turntableGroup, 0.048, 0.048, 0.010, 18, 0, 0.011, 0, labelMat, geos);
  addCyl(turntableGroup, 0.006, 0.006, 0.032, 8, 0, 0.022, 0, brassMat, geos);
  // Small white/gold radial strobe mark on label so platter rotation reads unmistakably
  addBox(turntableGroup, 0.032, 0.004, 0.007, 0.024, 0.017, 0, brassMat, geos);

  // Articulated brass tonearm & stylus head
  const tonearmGroup = new THREE.Group();
  tonearmGroup.position.set(x + 0.14, 1.05, z + 0.11);
  parent.add(tonearmGroup);
  addCyl(tonearmGroup, 0.016, 0.02, 0.06, 10, 0, -0.02, 0, brassMat, geos);
  const armMeshGeo = new THREE.BoxGeometry(0.17, 0.012, 0.012);
  geos.push(armMeshGeo);
  const armMesh = new THREE.Mesh(armMeshGeo, brassMat);
  armMesh.position.set(-0.085, 0.01, -0.02);
  armMesh.rotation.y = 0.22;
  tonearmGroup.add(armMesh);

  // Subtle amber power jewel on the front face of the cabinet (-Z facing aisle)
  const jewelGeo = new THREE.SphereGeometry(0.016, 12, 10);
  geos.push(jewelGeo);
  const jewel = new THREE.Mesh(jewelGeo, indicatorMat);
  jewel.position.set(x - 0.11, 0.91, z - 0.205);
  parent.add(jewel);

  // Flared brass acoustic horn angled gracefully toward the Car 2 lounge
  const hornGeo = new THREE.ConeGeometry(0.25, 0.48, 18, 1, true);
  geos.push(hornGeo);
  const hornMatDouble = brassMat.clone();
  hornMatDouble.side = THREE.DoubleSide;
  mats.push(hornMatDouble);
  const horn = new THREE.Mesh(hornGeo, hornMatDouble);
  horn.position.set(x + 0.07, 1.34, z - 0.08);
  horn.rotation.set(0.45, 0.35, -0.82);
  parent.add(horn);

  return { turntableGroup, tonearmGroup, indicatorMat };
}

/** Draped Velvet Curtains & Brass Wall Sconces framing Panoramic Passenger Windows */
function buildLavishPassengerWindowsAndDrapes(
  parent: THREE.Object3D,
  length: number,
  halfWidth: number,
  height: number,
  cabinHalfLength: number,
  woodMat: THREE.Material,
  brassMat: THREE.Material,
  velvetDrapeMat: THREE.Material,
  glassMat: THREE.Material,
  sconceGlowMat: THREE.MeshStandardMaterial,
  geos: THREE.BufferGeometry[],
  withLuggageRacks: boolean,
  hasStarboardFrontSideDoor: boolean,
): void {
  const sillY = 0.94;
  const headerY = 2.34;
  const winH = headerY - sillY;

  ([-1, 1] as const).forEach((side) => {
    const wz = side * (halfWidth + 0.045);
    const carveDoor = hasStarboardFrontSideDoor && side === 1;
    // Mahogany paneled wainscoting below windows + sculpted brass sill ledge
    if (carveDoor) {
      // Leave clean 1.56m operational side doorway cutout at X = +10.42..+11.98
      const segALen = 10.42 - -length / 2;
      addBox(parent, segALen, sillY, 0.09, -length / 2 + segALen / 2, sillY / 2, wz, woodMat, geos);
      addBox(parent, segALen, 0.05, 0.14, -length / 2 + segALen / 2, sillY + 0.01, side * (halfWidth - 0.02), brassMat, geos);
      const segBLen = length / 2 - 11.98;
      addBox(parent, segBLen, sillY, 0.09, 11.98 + segBLen / 2, sillY / 2, wz, woodMat, geos);
      addBox(parent, segBLen, 0.05, 0.14, 11.98 + segBLen / 2, sillY + 0.01, side * (halfWidth - 0.02), brassMat, geos);
      // Solid vestibule cheek fillers flanking the doorway
      addBox(parent, 0.42, winH, 0.1, 10.21, sillY + winH / 2, wz, woodMat, geos);
      addBox(parent, 0.52, winH, 0.1, 12.24, sillY + winH / 2, wz, woodMat, geos);
    } else {
      addBox(parent, length, sillY, 0.09, 0, sillY / 2, wz, woodMat, geos);
      addBox(parent, length, 0.05, 0.14, 0, sillY + 0.01, side * (halfWidth - 0.02), brassMat, geos);
    }
    // Upper mahogany frieze header & gilded cornice
    addBox(parent, length, height - headerY, 0.09, 0, headerY + (height - headerY) / 2, wz, woodMat, geos);
    addBox(parent, length, 0.05, 0.12, 0, headerY - 0.01, side * (halfWidth - 0.02), brassMat, geos);

    // 8 wide panoramic window bays framed with mahogany mullions, pleated velvet drapes, & warm brass sconces
    const bayCount = 8;
    const baySpan = (cabinHalfLength * 2) / bayCount; // 2.5m wide lavish bays!
    for (let i = 0; i <= bayCount; i++) {
      const mx = -cabinHalfLength + i * baySpan;
      addBox(parent, 0.24, winH, 0.12, mx, sillY + winH / 2, wz, woodMat, geos);

      // Pleated velvet curtain swag flanking each mullion
      const drapeZ = side * (halfWidth - 0.055);
      addCyl(parent, 0.075, 0.095, winH - 0.08, 8, mx - 0.16, sillY + winH / 2, drapeZ, velvetDrapeMat, geos);
      addCyl(parent, 0.075, 0.095, winH - 0.08, 8, mx + 0.16, sillY + winH / 2, drapeZ, velvetDrapeMat, geos);
      // Golden brass tie-back rings
      addCyl(parent, 0.085, 0.085, 0.035, 8, mx - 0.16, sillY + 0.42, drapeZ, brassMat, geos);
      addCyl(parent, 0.085, 0.085, 0.035, 8, mx + 0.16, sillY + 0.42, drapeZ, brassMat, geos);

      // Art Deco fluted-glass brass wall sconce centered on each wood pier
      if (i > 0 && i < bayCount) {
        const scZ = side * (halfWidth - 0.08);
        addBox(parent, 0.08, 0.22, 0.04, mx, 1.88, scZ, brassMat, geos);
        addCyl(parent, 0.042, 0.026, 0.18, 8, mx, 1.94, scZ - side * 0.04, sconceGlowMat, geos);
      }
    }

    // Overhead brass luggage racks with vintage leather suitcases (Car 1 Pullman)
    if (withLuggageRacks) {
      addBox(parent, cabinHalfLength * 1.9, 0.035, 0.42, 0, 2.42, side * (halfWidth - 0.23), brassMat, geos);
      [-7.2, -2.2, 3.2].forEach((lx) => {
        addBox(parent, 0.68, 0.24, 0.34, lx, 2.56, side * (halfWidth - 0.22), woodMat, geos);
        addBox(parent, 0.05, 0.26, 0.36, lx - 0.18, 2.56, side * (halfWidth - 0.22), brassMat, geos);
        addBox(parent, 0.05, 0.26, 0.36, lx + 0.18, 2.56, side * (halfWidth - 0.22), brassMat, geos);
      });
    }

    const gGeo = new THREE.PlaneGeometry(cabinHalfLength * 2, winH);
    geos.push(gGeo);
    const gm = new THREE.Mesh(gGeo, glassMat);
    gm.position.set(0, sillY + winH / 2, side * (halfWidth + 0.01));
    gm.renderOrder = 2;
    parent.add(gm);
  });
}

/**
 * Car 1 Plush Pullman Winged Velvet Armchair Pair + Round Brass Parlour Table
 */
function buildPullmanSeatingBay(
  parent: THREE.Object3D,
  centerX: number,
  side: -1 | 1,
  halfWidth: number,
  velvetMat: THREE.Material,
  woodMat: THREE.Material,
  brassMat: THREE.Material,
  marbleMat: THREE.Material,
  lampGlowMat: THREE.MeshStandardMaterial,
  geos: THREE.BufferGeometry[],
  colliders: BoxCollider[],
): void {
  const seatZ = side * (halfWidth - 0.55);

  ([-1, 1] as const).forEach((dir) => {
    const chairX = centerX + dir * 0.88;
    const ch = new THREE.Group();
    ch.position.set(chairX, 0, seatZ);
    ch.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    parent.add(ch);

    // Mahogany plinth & plush emerald tufted velvet seat
    addBox(ch, 0.72, 0.14, 0.68, 0, 0.07, 0, woodMat, geos);
    addBox(ch, 0.7, 0.28, 0.66, 0, 0.28, 0, velvetMat, geos);
    // High winged backrest with brass finial trim
    addBox(ch, 0.7, 0.76, 0.16, 0, 0.78, -0.26, velvetMat, geos);
    addBox(ch, 0.74, 0.05, 0.19, 0, 1.18, -0.26, brassMat, geos);
    // Curved velvet armrests
    addBox(ch, 0.1, 0.32, 0.62, -0.34, 0.52, -0.02, velvetMat, geos);
    addBox(ch, 0.1, 0.32, 0.62, 0.34, 0.52, -0.02, velvetMat, geos);
  });

  // Round marble & brass parlour table centered between the facing armchairs
  addRoundMarbleTable(
    parent,
    centerX,
    side * (halfWidth - 0.76),
    0.38,
    marbleMat,
    brassMat,
    lampGlowMat,
    geos,
    true,
  );

  // Compact bay collider leaving a generous 1.44m center aisle completely unobstructed!
  colliders.push({
    minX: centerX - 1.25,
    maxX: centerX + 1.25,
    minZ: side < 0 ? -halfWidth : halfWidth - 1.12,
    maxZ: side < 0 ? -halfWidth + 1.12 : halfWidth,
  });
}

/**
 * Hollowed-out X-facing train bulkhead door leaf with a real see-through square window opening,
 * perimeter sash molding, subtle horizontal brass safety bar, and clear reflective glass pane.
 */
function buildWindowedDoorLeafX(
  parent: THREE.Object3D,
  thicknessX: number,
  doorH: number,
  doorW: number,
  winCenterY: number,
  winW: number,
  winH: number,
  bodyMat: THREE.Material,
  trimMat: THREE.Material,
  glassMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  const winBottom = winCenterY - winH / 2;
  const winTop = winCenterY + winH / 2;
  const topH = Math.max(0.08, doorH - winTop);
  const stileW = Math.max(0.08, (doorW - winW) / 2);

  // 4 solid perimeter pieces leaving a genuine transparent square hole in the center
  addBox(parent, thicknessX, winBottom, doorW, 0, winBottom / 2, 0, bodyMat, geos);
  addBox(parent, thicknessX, topH, doorW, 0, winTop + topH / 2, 0, bodyMat, geos);
  addBox(parent, thicknessX, winH, stileW, 0, winCenterY, -(winW / 2 + stileW / 2), bodyMat, geos);
  addBox(parent, thicknessX, winH, stileW, 0, winCenterY, winW / 2 + stileW / 2, bodyMat, geos);

  // 4 thin perimeter brass/steel window sash strips (never blocking the glass cutout)
  const sashT = thicknessX + 0.016;
  const sashB = 0.036;
  addBox(parent, sashT, sashB, winW + sashB * 2, 0, winBottom + sashB / 2, 0, trimMat, geos);
  addBox(parent, sashT, sashB, winW + sashB * 2, 0, winTop - sashB / 2, 0, trimMat, geos);
  addBox(parent, sashT, winH, sashB, 0, winCenterY, -(winW / 2 - sashB / 2), trimMat, geos);
  addBox(parent, sashT, winH, sashB, 0, winCenterY, winW / 2 - sashB / 2, trimMat, geos);

  // Classic sleeper-train lower safety rail across the window pane & brass kick-plate strip
  addBox(parent, sashT + 0.008, 0.018, winW - 0.04, 0, winBottom + 0.14, 0, trimMat, geos);
  addBox(parent, thicknessX + 0.008, 0.12, doorW - 0.04, 0, 0.06, 0, trimMat, geos);

  // Single see-through glass plane spanning the hollowed-out opening
  const paneGeo = new THREE.PlaneGeometry(winW - 0.04, winH - 0.04);
  geos.push(paneGeo);
  const pane = new THREE.Mesh(paneGeo, glassMat);
  pane.position.set(0, winCenterY, 0);
  pane.rotation.y = Math.PI / 2;
  pane.renderOrder = 3;
  parent.add(pane);
}

/**
 * Hollowed-out Z-facing sliding train door leaf (Car 4 sleeper cabins & Car 2/3 lateral doors)
 * with a genuine see-through square window cutout + brass/rubber sash frame.
 */
function buildWindowedDoorLeafZ(
  parent: THREE.Object3D,
  doorW: number,
  doorH: number,
  thicknessZ: number,
  winCenterY: number,
  winW: number,
  winH: number,
  bodyMat: THREE.Material,
  trimMat: THREE.Material,
  glassMat: THREE.Material,
  geos: THREE.BufferGeometry[],
): void {
  const winBottom = winCenterY - winH / 2;
  const winTop = winCenterY + winH / 2;
  const topH = Math.max(0.08, doorH - winTop);
  const stileW = Math.max(0.08, (doorW - winW) / 2);

  // 4 solid perimeter pieces framing a genuine transparent square window opening
  addBox(parent, doorW, winBottom, thicknessZ, 0, winBottom / 2, 0, bodyMat, geos);
  addBox(parent, doorW, topH, thicknessZ, 0, winTop + topH / 2, 0, bodyMat, geos);
  addBox(parent, stileW, winH, thicknessZ, -(winW / 2 + stileW / 2), winCenterY, 0, bodyMat, geos);
  addBox(parent, stileW, winH, thicknessZ, winW / 2 + stileW / 2, winCenterY, 0, bodyMat, geos);

  // 4 thin inner sash molding strips around the square opening
  const sashT = thicknessZ + 0.014;
  const sashB = 0.034;
  addBox(parent, winW + sashB * 2, sashB, sashT, 0, winBottom + sashB / 2, 0, trimMat, geos);
  addBox(parent, winW + sashB * 2, sashB, sashT, 0, winTop - sashB / 2, 0, trimMat, geos);
  addBox(parent, sashB, winH, sashT, -(winW / 2 - sashB / 2), winCenterY, 0, trimMat, geos);
  addBox(parent, sashB, winH, sashT, winW / 2 - sashB / 2, winCenterY, 0, trimMat, geos);

  // Clear transparent glass pane spanning the cutout
  const paneGeo = new THREE.PlaneGeometry(winW - 0.04, winH - 0.04);
  geos.push(paneGeo);
  const pane = new THREE.Mesh(paneGeo, glassMat);
  pane.position.set(0, winCenterY, 0);
  pane.renderOrder = 3;
  parent.add(pane);
}

/**
 * Car 4 Opulent Enterable Sliding-Door Sleeper Compartment (Damask walls, Brass bunk, Under-Bed Crawl!)
 */
function buildCar4SleeperCabin(
  parent: THREE.Object3D,
  cabinId: CabinId,
  centerX: number,
  halfWidth: number,
  disturbed: boolean,
  initialOpen: boolean,
  woodMat: THREE.Material,
  damaskMat: THREE.Material,
  brassMat: THREE.Material,
  velvetMat: THREE.Material,
  linenMat: THREE.Material,
  mirrorMat: THREE.Material,
  doorGlassMat: THREE.Material,
  lampGlowMat: THREE.MeshStandardMaterial,
  flickerLightMats: THREE.MeshStandardMaterial[],
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  colliders: BoxCollider[],
  underBerthZones: UnderBerthZone[],
  height: number,
): BuiltCabinDoorRig {
  const cabinW = 3.5;
  const frontPartitionZ = 0.85;
  const cabinDepth = halfWidth + frontPartitionZ;

  // Wainscoted dividing bulkheads (mahogany lower + damask wallpaper upper)
  ([-1, 1] as const).forEach((s) => {
    const bx = centerX + s * (cabinW / 2);
    addBox(parent, 0.08, 1.05, cabinDepth, bx, 0.525, -halfWidth + cabinDepth / 2, woodMat, geos);
    addBox(parent, 0.08, height - 1.05, cabinDepth, bx, 1.05 + (height - 1.05) / 2, -halfWidth + cabinDepth / 2, damaskMat, geos);
    addBox(parent, 0.1, 0.045, cabinDepth, bx, 1.06, -halfWidth + cabinDepth / 2, brassMat, geos);
  });

  // Ornate mahogany corridor partition (Z = +0.85) with wide 1.34m sliding doorway!
  addBox(parent, 1.08, height, 0.07, centerX - 1.21, height / 2, frontPartitionZ, woodMat, geos);
  addBox(parent, 1.08, height, 0.07, centerX + 1.21, height / 2, frontPartitionZ, woodMat, geos);
  addBox(parent, 1.36, height - 2.26, 0.07, centerX, 2.26 + (height - 2.26) / 2, frontPartitionZ, woodMat, geos);
  addBox(parent, 2.5, 0.055, 0.09, centerX + 0.25, 2.26, frontPartitionZ + 0.05, brassMat, geos);
  // Decorative brass cabin plaque centered above the doorway
  addBox(parent, 0.34, 0.12, 0.03, centerX, 2.46, frontPartitionZ + 0.045, brassMat, geos);

  // Animated Mahogany & Brass Sliding Door Panel with TRUE see-through square train window!
  // First cabin (cabin_01) starts open; Cabins 02–04 start closed so players peer through the glass & slide them open.
  const closedX = centerX;
  const openX = centerX + 1.18;
  const startX = initialOpen ? openX : closedX;
  const doorGroup = new THREE.Group();
  doorGroup.position.set(startX, 0, frontPartitionZ + 0.045);
  buildWindowedDoorLeafZ(
    doorGroup,
    1.3,
    2.22,
    0.048,
    1.54,
    0.68,
    0.7,
    woodMat,
    brassMat,
    doorGlassMat,
    geos,
  );
  // Subtle brass window cross-bar & vertical pull handles on both sides
  addBox(doorGroup, 0.64, 0.016, 0.06, 0, 1.32, 0, brassMat, geos);
  addBox(doorGroup, 0.045, 0.28, 0.095, -0.5, 1.08, 0.01, brassMat, geos);
  parent.add(doorGroup);

  // Recessed snag-free partition colliders + dynamic closed-door gate
  colliders.push(
    { minX: centerX - cabinW / 2 - 0.05, maxX: centerX - cabinW / 2 + 0.05, minZ: -halfWidth, maxZ: frontPartitionZ + 0.04 },
    { minX: centerX + cabinW / 2 - 0.05, maxX: centerX + cabinW / 2 + 0.05, minZ: -halfWidth, maxZ: frontPartitionZ + 0.04 },
    { minX: centerX - cabinW / 2, maxX: centerX - 0.72, minZ: frontPartitionZ - 0.05, maxZ: frontPartitionZ + 0.05 },
    { minX: centerX + 0.72, maxX: centerX + cabinW / 2, minZ: frontPartitionZ - 0.05, maxZ: frontPartitionZ + 0.05 },
    { minX: centerX - 0.68, maxX: centerX + 0.68, minZ: frontPartitionZ - 0.05, maxZ: frontPartitionZ + 0.08, cabinDoorId: cabinId },
  );

  // RAISED BRASS & MAHOGANY LOWER BUNK BED WITH 0.74m CRAWLABLE UNDER-BED CLEARANCE
  const bedCenterX = centerX - 0.25;
  const bedW = 2.1;
  const bedD = 0.92;
  const bedZ = -halfWidth + bedD / 2 + 0.04;
  addBox(parent, bedW, 0.1, bedD, bedCenterX, 0.79, bedZ, woodMat, geos);
  addBox(parent, bedW - 0.06, 0.13, bedD - 0.06, bedCenterX, 0.9, bedZ, linenMat, geos);
  // Tufted velvet headboard
  addBox(parent, 0.1, 0.65, bedD, bedCenterX - bedW / 2 + 0.04, 1.15, bedZ, velvetMat, geos);
  // 4 slender turned brass bed legs (open floor beneath for hiding!)
  [
    [-bedW / 2 + 0.06, -bedD / 2 + 0.06],
    [bedW / 2 - 0.06, -bedD / 2 + 0.06],
    [-bedW / 2 + 0.06, bedD / 2 - 0.06],
    [bedW / 2 - 0.06, bedD / 2 - 0.06],
  ].forEach(([lx, lz]) => {
    addCyl(parent, 0.028, 0.024, 0.74, 8, bedCenterX + lx, 0.37, bedZ + lz, brassMat, geos);
  });

  // Upper folded sleeper berth + brass safety rail
  addBox(parent, bedW, 0.12, 0.82, bedCenterX, 2.0, -halfWidth + 0.45, woodMat, geos);
  addBox(parent, bedW - 0.2, 0.035, 0.035, bedCenterX, 2.15, -halfWidth + 0.84, brassMat, geos);

  // Sculpted Linen Pillow & Deep Crimson Velvet Quilted Throw Blanket
  const pillowMesh = addBox(
    parent,
    0.46,
    0.13,
    0.58,
    centerX - 0.82,
    1.03,
    bedZ + (disturbed ? 0.08 : 0),
    linenMat,
    geos,
  );
  pillowMesh.rotation.y = disturbed ? 0.34 : 0.02;

  const blanketMesh = addBox(
    parent,
    1.26,
    0.075,
    0.78,
    centerX + 0.08,
    1.0,
    bedZ + (disturbed ? 0.14 : 0),
    velvetMat,
    geos,
  );
  blanketMesh.rotation.y = disturbed ? -0.18 : 0;

  underBerthZones.push({
    cabinId,
    minX: bedCenterX - bedW / 2 + 0.08,
    maxX: bedCenterX + bedW / 2 - 0.08,
    minZ: -halfWidth + 0.06,
    maxZ: bedZ + bedD / 2 + 0.06,
  });

  // Compact Mahogany Fold-Down Desk + Flickering Brass Reading Lamp + Framed Vanity Mirror
  const deskX = centerX + 1.24;
  const deskZ = -0.45;
  addBox(parent, 0.62, 0.055, 0.88, deskX, 0.78, deskZ, woodMat, geos);
  addBox(parent, 0.64, 0.025, 0.9, deskX, 0.75, deskZ, brassMat, geos);
  addCyl(parent, 0.022, 0.02, 0.76, 8, deskX - 0.24, 0.38, deskZ - 0.34, brassMat, geos);
  addCyl(parent, 0.022, 0.02, 0.76, 8, deskX - 0.24, 0.38, deskZ + 0.34, brassMat, geos);

  // Dedicated cabin lamp material so disturbed & closed sleeper cabins visibly flicker through their square windows!
  const cabinLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: disturbed ? 0xffb85c : 0xffcf7d,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  mats.push(cabinLampMat);
  flickerLightMats.push(cabinLampMat);
  addArtDecoTableLamp(parent, deskX + 0.12, 0.81, deskZ - 0.24, brassMat, cabinLampMat, geos);
  // Subtle overhead cabin ceiling dome light visible through the closed sliding door's square window
  addBox(parent, 0.34, 0.04, 0.34, centerX, height - 0.06, -0.32, disturbed ? cabinLampMat : lampGlowMat, geos);

  // Framed Brass Vanity Mirror above desk
  addBox(parent, 0.04, 0.72, 0.56, centerX + cabinW / 2 - 0.06, 1.56, deskZ, brassMat, geos);
  addBox(parent, 0.05, 0.64, 0.48, centerX + cabinW / 2 - 0.065, 1.56, deskZ, mirrorMat, geos);

  return {
    cabinId,
    doorGroup,
    closedX,
    openX,
    currentX: startX,
  };
}

/**
 * Car 4 Aft Half-Moon Corner Bar & Round Velvet Banquette (Walkable behind counter!)
 */
function buildCar4CurvedCornerBar(
  parent: THREE.Object3D,
  halfWidth: number,
  woodMat: THREE.Material,
  marbleMat: THREE.Material,
  brassMat: THREE.Material,
  velvetMat: THREE.Material,
  lampGlowMat: THREE.MeshStandardMaterial,
  geos: THREE.BufferGeometry[],
  colliders: BoxCollider[],
): void {
  const barCenterX = -7.0;
  const barCenterZ = -1.18;
  const arcRadius = 1.02;
  const segCount = 7;

  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const angle = Math.PI * 0.12 + t * Math.PI * 0.76;
    const sx = barCenterX + Math.cos(angle) * arcRadius;
    const sz = barCenterZ + Math.sin(angle) * (arcRadius * 0.78);

    const segGroup = new THREE.Group();
    segGroup.position.set(sx, 0, sz);
    segGroup.rotation.y = angle - Math.PI / 2;
    addBox(segGroup, 0.42, 1.04, 0.26, 0, 0.52, 0, woodMat, geos);
    addBox(segGroup, 0.46, 0.06, 0.38, 0, 1.07, 0, marbleMat, geos);
    addBox(segGroup, 0.44, 0.035, 0.035, 0, 0.18, 0.19, brassMat, geos);
    parent.add(segGroup);
  }

  colliders.push({
    minX: barCenterX - 0.82,
    maxX: barCenterX + 0.82,
    minZ: -0.78,
    maxZ: -0.32,
  });

  // Slim backlit wood shelf flush against port wall (keeps 0.85m behind-bar walkway!)
  addBox(parent, 2.2, 1.15, 0.18, barCenterX, 1.54, -halfWidth + 0.11, woodMat, geos);
  addBox(parent, 2.1, 0.04, 0.18, barCenterX, 1.48, -halfWidth + 0.14, brassMat, geos);

  // Opposite Round Semicircular Velvet Booth & Small Round Marble Table!
  buildRoundVelvetBooth(
    parent,
    -7.0,
    1,
    halfWidth,
    velvetMat,
    woodMat,
    brassMat,
    marbleMat,
    lampGlowMat,
    geos,
    colliders,
    true,
  );
}

/** Builds a 3-tier THREE.LOD spoked Steam Relief Valve + volumetric rising steam plume */
function buildSteamValveRigLOD(
  parent: THREE.Object3D,
  valveId: ValveId,
  pos: [number, number, number],
  facingSide: -1 | 1,
  steamTex: THREE.CanvasTexture,
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  lodNodes: THREE.LOD[],
): BuiltValveRig {
  const root = new THREE.Group();
  root.position.set(pos[0], pos[1], pos[2]);
  parent.add(root);

  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.4, metalness: 0.68 });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x5c1111,
    emissiveIntensity: 0.38,
    roughness: 0.34,
    metalness: 0.36,
  });
  const gaugeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  mats.push(pipeMat, wheelMat, gaugeMat);

  const stemGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.32, 12);
  stemGeo.rotateX(Math.PI / 2);
  geos.push(stemGeo);
  const stem = new THREE.Mesh(stemGeo, pipeMat);
  stem.position.set(0, 0, facingSide * 0.16);
  root.add(stem);

  const gGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.05, 14);
  gGeo.rotateX(Math.PI / 2);
  geos.push(gGeo);
  const gauge = new THREE.Mesh(gGeo, gaugeMat);
  gauge.position.set(0, 0.26, facingSide * 0.1);
  root.add(gauge);

  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0, 0, -facingSide * 0.04);

  const heroGroup = new THREE.Group();
  const rimHero = new THREE.TorusGeometry(0.17, 0.022, 12, 24);
  const spokeHero = new THREE.CylinderGeometry(0.012, 0.012, 0.33, 8);
  geos.push(rimHero, spokeHero);
  heroGroup.add(new THREE.Mesh(rimHero, wheelMat));
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Mesh(spokeHero, wheelMat);
    sp.rotation.z = (i * Math.PI) / 3;
    heroGroup.add(sp);
  }

  const midRim = new THREE.TorusGeometry(0.17, 0.024, 6, 10);
  geos.push(midRim);
  const midMesh = new THREE.Mesh(midRim, wheelMat);

  const bgDisc = new THREE.CylinderGeometry(0.17, 0.17, 0.04, 6);
  bgDisc.rotateX(Math.PI / 2);
  geos.push(bgDisc);
  const bgMesh = new THREE.Mesh(bgDisc, wheelMat);

  const wheelLod = createThreeTierLOD(heroGroup, midMesh, bgMesh);
  lodNodes.push(wheelLod);
  wheelGroup.add(wheelLod);
  root.add(wheelGroup);

  const plumeGroup = new THREE.Group();
  plumeGroup.position.set(0, 0.06, -facingSide * 0.14);
  plumeGroup.visible = false;
  root.add(plumeGroup);

  const puffs: SteamPuff[] = [];
  for (let i = 0; i < 14; i++) {
    const sMat = new THREE.SpriteMaterial({
      map: steamTex,
      color: 0xe6edf5,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    mats.push(sMat);
    const sp = new THREE.Sprite(sMat);
    plumeGroup.add(sp);
    puffs.push({
      sprite: sp,
      phase: i / 14,
      speed: 0.42 + (i % 4) * 0.08,
      driftX: ((i % 5) - 2) * 0.25,
      driftZ: -facingSide * (0.28 + (i % 3) * 0.28),
      maxHeight: valveId === 'valve_mid_lower' ? 1.0 : 1.75,
    });
  }

  return { valveId, wheelGroup, gaugeMat, plumeGroup, puffs, currentSpin: 0 };
}

/**
 * Ribbed flexible rubber Inter-Car Bellows Tunnel (3.4m wide-body coupling airlock)
 * + Illuminated Adjacent-Car Corridor Preview Diorama (or Rear Observation Tail Balcony)
 * visible right through every bulkhead door's real square glass window!
 */
function buildWideBellowsTunnel(
  parent: THREE.Object3D,
  endSign: 1 | -1,
  halfLength: number,
  bellowsLen: number,
  adjCarId: CarNodeId | null,
  plateMat: THREE.Material,
  brassMat: THREE.Material,
  doorGlassMat: THREE.Material,
  flickerLightMats: THREE.MeshStandardMaterial[],
  bellowsSilhouettes: THREE.Object3D[],
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
): void {
  const bGroup = new THREE.Group();
  bGroup.position.set(endSign * (halfLength + bellowsLen / 2), 0, 0);
  parent.add(bGroup);

  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.9, metalness: 0.12 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.62, metalness: 0.55 });
  mats.push(rubberMat, ironMat);

  if (adjCarId === null) {
    // Car 1 Rear Tail Door: Open wrought-iron rear observation platform + twin glowing crimson railway tail lanterns overlooking the rushing night tracks!
    addBox(bGroup, 1.8, 0.08, 2.35, -endSign * (bellowsLen / 2 - 0.9), -0.02, 0, plateMat, geos);
    const tailX = -endSign * (bellowsLen / 2 - 1.72);
    addBox(bGroup, 0.06, 0.06, 2.3, tailX, 1.06, 0, brassMat, geos);
    addBox(bGroup, 0.05, 0.05, 2.3, tailX, 0.55, 0, ironMat, geos);
    [-1.08, -0.54, 0, 0.54, 1.08].forEach((rz) => {
      addBox(bGroup, 0.045, 1.08, 0.045, tailX, 0.54, rz, ironMat, geos);
    });
    ([-1, 1] as const).forEach((s) => {
      addBox(bGroup, 1.75, 0.05, 0.05, -endSign * (bellowsLen / 2 - 0.88), 1.06, s * 1.12, brassMat, geos);
    });
    const tailRedMat = new THREE.MeshStandardMaterial({
      color: 0xff3b3b,
      emissive: 0xdc2626,
      emissiveIntensity: 2.2,
      roughness: 0.25,
    });
    mats.push(tailRedMat);
    flickerLightMats.push(tailRedMat);
    ([-0.82, 0.82] as const).forEach((lz) => {
      addCyl(bGroup, 0.08, 0.09, 0.24, 10, tailX, 1.24, lz, ironMat, geos);
      const lensGeo = new THREE.SphereGeometry(0.065, 10, 8);
      geos.push(lensGeo);
      const lens = new THREE.Mesh(lensGeo, tailRedMat);
      lens.position.set(tailX - endSign * 0.05, 1.24, lz);
      bGroup.add(lens);
    });
    return;
  }

  // Ribbed rubber bellows gangway floor, roof, accordion pleats, and brass coupling grab rails
  addBox(bGroup, bellowsLen, 0.08, 2.0, 0, -0.02, 0, plateMat, geos);
  addBox(bGroup, bellowsLen, 0.08, 2.04, 0, 2.52, 0, rubberMat, geos);

  for (let i = 0; i < 8; i++) {
    const rx = -bellowsLen / 2 + ((i + 0.5) / 8) * bellowsLen;
    const zOff = i % 2 === 0 ? 1.0 : 0.91;
    ([-1, 1] as const).forEach((s) => {
      addBox(bGroup, 0.24, 2.5, 0.12, rx, 1.25, s * zOff, rubberMat, geos);
    });
    addBox(bGroup, 0.2, 0.12, zOff * 2, rx, 2.44, 0, rubberMat, geos);
  }
  ([-0.84, 0.84] as const).forEach((hz) => {
    addBox(bGroup, bellowsLen - 0.35, 0.032, 0.032, 0, 1.04, hz, brassMat, geos);
  });

  // Flickering caged bellows bulkhead bulb (classic Shinkansen 0 / Resident Evil 0 gangway light)
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe8a3,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.65,
    roughness: 0.25,
  });
  mats.push(bulbMat);
  flickerLightMats.push(bulbMat);
  addBox(bGroup, 0.52, 0.06, 0.22, 0, 2.38, 0, bulbMat, geos);
  addBox(bGroup, 0.58, 0.03, 0.26, 0, 2.42, 0, ironMat, geos);

  // =========================================================================
  // ILLUMINATED ADJACENT-CART PREVIEW DIORAMA (Visible right through the square door window!)
  // =========================================================================
  const adjIsIndustrial = adjCarId === 'car_03';
  const adjIsSubway = adjCarId === 'car_05';
  const adjWallHex =
    adjCarId === 'car_03'
      ? 0x262d36
      : adjIsSubway
        ? 0xcbd2da
        : adjCarId === 'car_04'
          ? 0x3b221a
          : 0x452418;
  const adjFloorHex =
    adjCarId === 'car_01'
      ? 0x16382b
      : adjCarId === 'car_02'
        ? 0x4c171f
        : adjCarId === 'car_04'
          ? 0x1e2638
          : adjIsSubway
            ? 0x7b828b
            : 0x1e242b;
  const adjGlowHex =
    adjCarId === 'car_03'
      ? 0xf97316
      : adjIsSubway
        ? 0xeef7ff
        : adjCarId === 'car_02'
          ? 0xfbbf24
          : 0xffd58a;

  const adjWallMat = new THREE.MeshStandardMaterial({
    color: adjWallHex,
    emissive: adjWallHex,
    emissiveIntensity: adjIsSubway ? 0.32 : 0.22,
    roughness: adjIsIndustrial ? 0.58 : adjIsSubway ? 0.36 : 0.45,
    metalness: adjIsIndustrial ? 0.55 : adjIsSubway ? 0.22 : 0.12,
  });
  const adjFloorMat = new THREE.MeshStandardMaterial({
    color: adjFloorHex,
    emissive: adjFloorHex,
    emissiveIntensity: adjIsSubway ? 0.22 : 0.18,
    roughness: 0.78,
  });
  const adjTrimMat = new THREE.MeshStandardMaterial({
    color: adjIsIndustrial ? 0xa36c45 : adjIsSubway ? 0x9aa5b2 : 0xd1a85a,
    emissive: adjIsIndustrial ? 0x5c361d : adjIsSubway ? 0x3c4654 : 0x6b5022,
    emissiveIntensity: 0.25,
    roughness: 0.32,
    metalness: 0.82,
  });
  const adjLightMat = new THREE.MeshStandardMaterial({
    color: adjIsSubway ? 0xffffff : 0xfff6dc,
    emissive: adjGlowHex,
    emissiveIntensity: adjIsSubway ? 2.15 : 1.85,
    roughness: 0.2,
  });
  mats.push(adjWallMat, adjFloorMat, adjTrimMat, adjLightMat);
  flickerLightMats.push(adjLightMat);

  // Far end of the bellows meets the adjacent car's opposing bulkhead + windowed door!
  const oppBulkX = endSign * (bellowsLen / 2 + 0.08);
  const oppGroup = new THREE.Group();
  oppGroup.position.set(oppBulkX, 0, 0);
  bGroup.add(oppGroup);

  // Opposing car bulkhead piers + header + hollowed-out square-windowed opposing train door
  addBox(oppGroup, 0.14, 3.0, 1.05, 0, 1.5, -1.32, adjWallMat, geos);
  addBox(oppGroup, 0.14, 3.0, 1.05, 0, 1.5, 1.32, adjWallMat, geos);
  addBox(oppGroup, 0.14, 0.66, 1.58, 0, 2.67, 0, adjWallMat, geos);
  buildWindowedDoorLeafX(
    oppGroup,
    0.08,
    2.3,
    1.52,
    1.56,
    0.66,
    0.72,
    adjWallMat,
    adjTrimMat,
    doorGlassMat,
    geos,
  );

  // 6.6m Deep Illuminated Adjacent Car Corridor Shell extending past the opposing door
  const previewLen = 6.6;
  const previewMidX = endSign * (previewLen / 2 + 0.08);
  addBox(oppGroup, previewLen, 0.08, 3.6, previewMidX, -0.02, 0, adjFloorMat, geos);
  addBox(oppGroup, previewLen, 0.1, 3.6, previewMidX, 2.96, 0, adjWallMat, geos);
  ([-1, 1] as const).forEach((s) => {
    addBox(oppGroup, previewLen, 0.98, 0.1, previewMidX, 0.49, s * 1.78, adjWallMat, geos);
    addBox(oppGroup, previewLen, 0.64, 0.1, previewMidX, 2.64, s * 1.78, adjWallMat, geos);
    // Window mullions along adjacent car side walls so you glimpse the exterior night beyond them too!
    for (let k = 0; k < 3; k++) {
      const mx = endSign * (1.2 + k * 2.1);
      addBox(oppGroup, 0.28, 1.4, 0.12, mx, 1.66, s * 1.78, adjWallMat, geos);
      if (!adjIsSubway) {
        addBox(oppGroup, 0.05, 0.16, 0.08, mx, 1.88, s * 1.68, adjLightMat, geos);
      }
    }
  });
  // Far backstop bulkhead inside adjacent car preview
  addBox(oppGroup, 0.14, 3.0, 3.6, endSign * (previewLen + 0.08), 1.5, 0, adjWallMat, geos);

  // Illuminated ceiling chandeliers / caged strip lamps / dual subway LED strips receding down the adjacent cart
  if (adjIsSubway) {
    ([-1.14, 1.14] as const).forEach((sz) => {
      addBox(oppGroup, previewLen - 0.2, 0.06, 0.14, previewMidX, 2.74, sz, adjLightMat, geos);
    });
  } else {
    [1.4, 3.6, 5.6].forEach((dist) => {
      const lx = endSign * dist;
      if (adjIsIndustrial) {
        addBox(oppGroup, 0.82, 0.07, 0.22, lx, 2.86, 0, adjLightMat, geos);
      } else {
        const gGeo = new THREE.SphereGeometry(0.15, 10, 8);
        geos.push(gGeo);
        const globe = new THREE.Mesh(gGeo, adjLightMat);
        globe.position.set(lx, 2.66, adjCarId === 'car_04' ? 0.72 : 0);
        oppGroup.add(globe);
      }
    });
  }

  // Car-specific recognizable interior silhouette anchor inside the adjacent cart preview!
  if (adjCarId === 'car_03') {
    // Glowing industrial boiler drum & orange furnace firebox slit visible straight down Car 3
    addBox(oppGroup, 2.8, 1.85, 1.12, endSign * 4.2, 1.0, 0, ironMat, geos);
    const fireboxMat = new THREE.MeshStandardMaterial({
      color: 0xff9a3c,
      emissive: 0xf97316,
      emissiveIntensity: 2.3,
      roughness: 0.3,
    });
    mats.push(fireboxMat);
    addBox(oppGroup, 0.08, 0.42, 0.68, endSign * 2.78, 1.05, 0, fireboxMat, geos);
  } else if (adjCarId === 'car_02') {
    // Amber backlit bar-shelf silhouette & bistro table lamp glow
    addBox(oppGroup, 2.2, 1.9, 0.18, endSign * 4.5, 1.45, -1.52, adjLightMat, geos);
    addCyl(oppGroup, 0.34, 0.34, 0.05, 12, endSign * 3.1, 0.78, 0.82, adjTrimMat, geos);
  } else if (adjCarId === 'car_04') {
    // Sleeper corridor partition wall + glowing cabin door windows on the port side
    addBox(oppGroup, 5.4, 2.9, 0.08, endSign * 3.5, 1.45, 0.28, adjWallMat, geos);
    addBox(oppGroup, 0.62, 0.62, 0.1, endSign * 2.4, 1.56, 0.28, adjLightMat, geos);
    addBox(oppGroup, 0.62, 0.62, 0.1, endSign * 4.8, 1.56, 0.28, adjLightMat, geos);
  } else if (adjCarId === 'car_05') {
    // Commuter subway car preview: parallel weathered transit-blue bench seats & vertical steel stanchions!
    const previewBlueMat = new THREE.MeshStandardMaterial({
      color: 0x284e78,
      emissive: 0x102238,
      emissiveIntensity: 0.25,
      roughness: 0.7,
    });
    mats.push(previewBlueMat);
    ([-1, 1] as const).forEach((s) => {
      addBox(oppGroup, 5.4, 0.44, 0.5, endSign * 3.4, 0.22, s * 1.48, previewBlueMat, geos);
      addBox(oppGroup, 5.4, 0.45, 0.12, endSign * 3.4, 0.66, s * 1.68, previewBlueMat, geos);
      [1.8, 4.4].forEach((px) => {
        addCyl(oppGroup, 0.022, 0.022, 2.8, 8, endSign * px, 1.4, s * 1.12, adjTrimMat, geos);
      });
    });
  } else {
    // Car 1 Pullman paired velvet lounge seats along the aisle
    ([2.4, 4.4] as const).forEach((dx) => {
      ([-1.05, 1.05] as const).forEach((sz) => {
        addBox(oppGroup, 0.72, 1.12, 0.78, endSign * dx, 0.56, sz, adjWallMat, geos);
      });
    });
  }

  // Uncanny Train-Horror Silhouette (Shinkansen 0 / Platform 8 influence):
  // Faint dark motionless passenger figure deep down the adjacent cart corridor that blinks during voltage dips!
  const silMat = new THREE.MeshBasicMaterial({
    color: 0x05070b,
    transparent: true,
    opacity: 0.76,
  });
  mats.push(silMat);
  const silGroup = new THREE.Group();
  silGroup.position.set(endSign * 4.35, 0, adjCarId === 'car_04' ? 0.92 : adjCarId === 'car_03' ? 0.95 : 0.12);
  addCyl(silGroup, 0.17, 0.22, 1.38, 10, 0, 0.72, 0, silMat, geos);
  const headGeo = new THREE.SphereGeometry(0.145, 10, 8);
  geos.push(headGeo);
  const head = new THREE.Mesh(headGeo, silMat);
  head.position.set(0, 1.62, 0);
  silGroup.add(head);
  // Wide trench-coat shoulders
  addBox(silGroup, 0.16, 0.24, 0.5, 0, 1.32, 0, silMat, geos);
  silGroup.visible = false;
  oppGroup.add(silGroup);
  bellowsSilhouettes.push(silGroup);
}

export function buildWideBodyCar3D(
  carId: CarNodeId,
  budget: LODBudgetConfig,
  maxAnisotropy: number,
  collectedInventory: string[],
): BuiltCar3D {
  const spec = CAR_NODES[carId];
  const chassis = getCarChassis(carId);
  const { length, width, halfLength, halfWidth, height, cabinHalfLength, bellowsLength } = chassis;
  const isSubwayCar5 = carId === 'car_05';
  const isIndustrial = carId === 'car_03';

  const group = new THREE.Group();
  group.name = `widebody_${carId}`;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const colliders: BoxCollider[] = [];
  const underBerthZones: UnderBerthZone[] = [];
  const hotspots: BuiltHotspot[] = [];
  const lodNodes: THREE.LOD[] = [];
  const valves: Partial<Record<ValveId, BuiltValveRig>> = {};
  const cabinDoors: Partial<Record<CabinId, BuiltCabinDoorRig>> = {};
  const ceilingLightMats: THREE.MeshStandardMaterial[] = [];
  const flickerLightMats: THREE.MeshStandardMaterial[] = [];
  const bellowsSilhouettes: THREE.Object3D[] = [];
  let finaleRig: BuiltFinaleRig | null = null;
  let car5HorrorRig: Car5HorrorRig | null = null;
  let gramophoneRig: BuiltGramophoneRig | null = null;

  // Full Lavish Horror-Cinema Procedural PBR Texture Suite
  const pbr = createTrainPBRTextureSet(budget, maxAnisotropy);

  const accentHex =
    carId === 'car_01'
      ? '#d4af6a'
      : carId === 'car_02'
        ? '#e5b869'
        : carId === 'car_03'
          ? '#f59e0b'
          : carId === 'car_04'
            ? '#c9a662'
            : '#f87171';

  // Rich PBR Materials
  const mahoganyMat = new THREE.MeshStandardMaterial({
    map: pbr.mahoganyMap,
    bumpMap: pbr.mahoganyBump,
    bumpScale: 0.022,
    roughness: 0.44,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd1a85a,
    roughness: 0.26,
    metalness: 0.84,
  });
  const marbleTileMat = new THREE.MeshStandardMaterial({
    map: pbr.marbleTileMap,
    roughness: 0.22,
    metalness: 0.08,
  });
  const marbleWhiteMat = new THREE.MeshStandardMaterial({
    map: pbr.marbleWhiteMap,
    roughness: 0.18,
    metalness: 0.06,
  });
  const velvetCrimsonMat = new THREE.MeshStandardMaterial({
    map: pbr.velvetCrimsonMap,
    bumpMap: pbr.velvetBump,
    bumpScale: 0.032,
    roughness: 0.88,
    metalness: 0.04,
  });
  const velvetEmeraldMat = new THREE.MeshStandardMaterial({
    map: pbr.velvetEmeraldMap,
    bumpMap: pbr.velvetBump,
    bumpScale: 0.032,
    roughness: 0.88,
    metalness: 0.04,
  });
  const damaskMat = new THREE.MeshStandardMaterial({
    map: pbr.damaskWallMap,
    roughness: 0.78,
    metalness: 0.08,
  });
  const linenMat = new THREE.MeshStandardMaterial({
    color: 0xeae2d2,
    roughness: 0.92,
    metalness: 0.02,
  });
  const mirrorMat = new THREE.MeshStandardMaterial({
    color: 0xdbe6f2,
    roughness: 0.06,
    metalness: 0.92,
  });
  const tinCeilingMat = new THREE.MeshStandardMaterial({
    map: pbr.tinCeilingMap,
    bumpMap: pbr.tinCeilingBump,
    bumpScale: 0.028,
    roughness: 0.42,
    metalness: 0.56,
  });
  const rivetedIronMat = new THREE.MeshStandardMaterial({
    map: pbr.rivetedIronMap,
    bumpMap: pbr.rivetedIronBump,
    bumpScale: 0.035,
    roughness: 0.54,
    metalness: 0.68,
  });
  const diamondPlateMat = new THREE.MeshStandardMaterial({
    map: pbr.diamondPlateMap,
    bumpMap: pbr.diamondPlateBump,
    bumpScale: 0.025,
    roughness: 0.48,
    metalness: 0.72,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0x9c623e,
    roughness: 0.36,
    metalness: 0.76,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: carId === 'car_02' ? 0xc2ddf5 : 0xa5bacd,
    transparent: true,
    opacity: carId === 'car_02' ? 0.15 : 0.08,
    roughness: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  // Crisp reflective train door window glass (distinct subtle specular edge while remaining 100% see-through)
  const doorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcfe2f5,
    transparent: true,
    opacity: 0.2,
    roughness: 0.08,
    metalness: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const warmLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: 0xffc66d,
    emissiveIntensity: 1.45,
    roughness: 0.25,
  });
  const frontDoorIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.2,
    roughness: 0.3,
  });
  ceilingLightMats.push(warmLampMat);

  mats.push(
    mahoganyMat,
    brassMat,
    marbleTileMat,
    marbleWhiteMat,
    velvetCrimsonMat,
    velvetEmeraldMat,
    damaskMat,
    linenMat,
    mirrorMat,
    tinCeilingMat,
    rivetedIronMat,
    diamondPlateMat,
    copperMat,
    glassMat,
    doorGlassMat,
    warmLampMat,
    frontDoorIndicatorMat,
  );

  const steamTex = createSteamPuffTexture();
  texs.push(steamTex);

  // Shared Subway Car 5 Architectural Materials (only populated/used in Car 5)
  const subwayWallWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xdce2e8,
    roughness: 0.36,
    metalness: 0.1,
  });
  const subwayBrushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xa4aeb8,
    roughness: 0.26,
    metalness: 0.86,
  });
  const subwayRubberGasketMat = new THREE.MeshStandardMaterial({
    color: 0x12151a,
    roughness: 0.92,
    metalness: 0.06,
  });
  const subwayDarkCabMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    roughness: 0.68,
    metalness: 0.45,
  });
  mats.push(subwayWallWhiteMat, subwayBrushedSteelMat, subwayRubberGasketMat, subwayDarkCabMat);

  // =========================================================================
  // 1. FLOORING (SMOOTH GRAY SUBWAY LINOLEUM FOR CAR 5 · DIAMOND PLATE C3 · MARBLE/CARPET C1-2-4)
  // =========================================================================
  if (isSubwayCar5) {
    // Smooth gray concrete/linoleum commuter floor from rear (-12.5) to cab bulkhead (+9.2)
    const subwayFloorTex = createSubwayFloorTexture(maxAnisotropy);
    texs.push(subwayFloorTex);
    const subwayFloorMat = new THREE.MeshStandardMaterial({
      map: subwayFloorTex,
      roughness: 0.72,
      metalness: 0.05,
    });
    mats.push(subwayFloorMat);

    const corridorLen = 21.7; // X = -12.5 to +9.2
    const corrFloorGeo = new THREE.PlaneGeometry(corridorLen, width);
    geos.push(corrFloorGeo);
    const corrFloor = new THREE.Mesh(corrFloorGeo, subwayFloorMat);
    corrFloor.rotation.x = -Math.PI / 2;
    corrFloor.position.set(-halfLength + corridorLen / 2, 0, 0);
    corrFloor.receiveShadow = true;
    group.add(corrFloor);

    // Dark matte steel floor inside the dark conductor cab room (X = +9.2 to +12.5, completely level!)
    const cabLen = length - corridorLen; // 3.3m
    const cabFloorGeo = new THREE.PlaneGeometry(cabLen, width);
    geos.push(cabFloorGeo);
    const cabFloor = new THREE.Mesh(cabFloorGeo, subwayDarkCabMat);
    cabFloor.rotation.x = -Math.PI / 2;
    cabFloor.position.set(9.2 + cabLen / 2, 0, 0);
    cabFloor.receiveShadow = true;
    group.add(cabFloor);
  } else if (isIndustrial) {
    const floorGeo = new THREE.PlaneGeometry(length, width);
    geos.push(floorGeo);
    const floor = new THREE.Mesh(floorGeo, diamondPlateMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);
  } else {
    // Checkered Art Deco Marble Base across entire car + Vestibules
    const baseFloorGeo = new THREE.PlaneGeometry(length, width);
    geos.push(baseFloorGeo);
    const baseFloor = new THREE.Mesh(baseFloorGeo, marbleTileMat);
    baseFloor.rotation.x = -Math.PI / 2;
    baseFloor.receiveShadow = true;
    group.add(baseFloor);

    // Rich Woven Orient-Express Carpet Overlay in Cabin
    const carpetTex =
      carId === 'car_01'
        ? pbr.carpetEmeraldMap
        : carId === 'car_02'
          ? pbr.carpetCrimsonMap
          : pbr.carpetMidnightMap;
    const carpetMat = new THREE.MeshStandardMaterial({
      map: carpetTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    mats.push(carpetMat);

    const carpetW = carId === 'car_02' ? 14.2 : 19.6;
    const carpetX = carId === 'car_02' ? -2.6 : 0; // Leaves glossy checkered marble around Car 2's Fore Corner Bar!
    const carpetGeo = new THREE.PlaneGeometry(carpetW, width - 0.16);
    geos.push(carpetGeo);
    const carpet = new THREE.Mesh(carpetGeo, carpetMat);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(carpetX, 0.008, 0);
    carpet.receiveShadow = true;
    group.add(carpet);
  }

  // =========================================================================
  // 2. CEILING & LIGHTING FIXTURES (CLEAN CURVED SUBWAY CEILING + DUAL WHITE LED STRIPS FOR CAR 5)
  // =========================================================================
  if (isSubwayCar5) {
    const subwayCeilMat = new THREE.MeshStandardMaterial({
      color: 0xe2e7ec,
      roughness: 0.34,
      metalness: 0.08,
      side: THREE.BackSide,
    });
    const cabCeilMat = new THREE.MeshStandardMaterial({
      color: 0x151920,
      roughness: 0.72,
      metalness: 0.35,
      side: THREE.BackSide,
    });
    mats.push(subwayCeilMat, cabCeilMat);

    // Clean curved vaulted commuter subway ceiling (passenger corridor X = -12.5..+9.2)
    // After rotateZ(PI/2): newY = R*sin(theta), newZ = R*cos(theta) -> centered at theta = PI/2 (+Y crown at 2.98m, edges meet side walls at Z=±1.86, Y=2.17m!)
    const archRadius = 2.55;
    const archCenterY = 0.43;
    const archSpan = 1.64; // ~94 deg arc spanning Z = -1.86..+1.86
    const thetaStart = Math.PI / 2 - archSpan / 2;
    const corrCeilLen = 21.7;
    const corrArchGeo = new THREE.CylinderGeometry(
      archRadius,
      archRadius,
      corrCeilLen,
      28,
      1,
      true,
      thetaStart,
      archSpan,
    );
    corrArchGeo.rotateZ(Math.PI / 2);
    geos.push(corrArchGeo);
    const corrArch = new THREE.Mesh(corrArchGeo, subwayCeilMat);
    corrArch.position.set(-halfLength + corrCeilLen / 2, archCenterY, 0);
    group.add(corrArch);

    // Dark vaulted ceiling inside the dark forward conductor cab (X = +9.2..+12.5)
    const cabCeilLen = length - corrCeilLen;
    const cabArchGeo = new THREE.CylinderGeometry(
      archRadius,
      archRadius,
      cabCeilLen,
      18,
      1,
      true,
      thetaStart,
      archSpan,
    );
    cabArchGeo.rotateZ(Math.PI / 2);
    geos.push(cabArchGeo);
    const cabArch = new THREE.Mesh(cabArchGeo, cabCeilMat);
    cabArch.position.set(9.2 + cabCeilLen / 2, archCenterY, 0);
    group.add(cabArch);

    // Outer dark roof cap above the curved arch to seal off sky light completely
    addBox(group, length + 0.1, 0.08, width + 0.1, 0, height + 0.06, 0, subwayDarkCabMat, geos);

    // Sleek brushed-aluminum transverse ceiling panel seams flush along the curved passenger corridor
    const ribGeo = new THREE.TorusGeometry(archRadius - 0.015, 0.014, 6, 24, archSpan);
    ribGeo.rotateZ(Math.PI / 2 - archSpan / 2);
    ribGeo.rotateY(Math.PI / 2);
    geos.push(ribGeo);
    for (let rx = -10.5; rx <= 8.5; rx += 3.15) {
      const rib = new THREE.Mesh(ribGeo, subwayBrushedSteelMat);
      rib.position.set(rx, archCenterY, 0);
      group.add(rib);
    }

    // Dark matte brushed-steel cove rails along outer curved ceiling edges (keeping side alcoves plunged in deep shadow;
    // primary illumination comes from the 5 sectioned sparking center-corridor fluorescent banks!)
    const coveStartX = -12.15;
    const coveEndX = 8.95;
    ([-1, 1] as const).forEach((side) => {
      const lz = side * 1.24;
      const ly = 2.66;
      const tilt = side * 0.48;
      const coveGroup = new THREE.Group();
      coveGroup.position.set((coveStartX + coveEndX) / 2, ly, lz);
      coveGroup.rotation.x = tilt;
      addBox(coveGroup, coveEndX - coveStartX + 0.12, 0.05, 0.22, 0, 0, 0, subwayDarkCabMat, geos);
      group.add(coveGroup);
    });
  } else {
    const ceilGeo = new THREE.BoxGeometry(length, 0.09, width);
    geos.push(ceilGeo);
    const ceil = new THREE.Mesh(ceilGeo, isIndustrial ? rivetedIronMat : tinCeilingMat);
    ceil.position.set(0, height + 0.045, 0);
    group.add(ceil);

    for (let x = -10; x <= 10; x += 2.5) {
      addBox(group, 0.11, 0.14, width - 0.06, x, height - 0.07, 0, isIndustrial ? rivetedIronMat : mahoganyMat, geos);
      if (!isIndustrial) {
        addBox(group, 0.04, 0.03, width - 0.1, x, height - 0.145, 0, brassMat, geos);
      }
    }

    [-11.2, -7.2, -2.4, 2.4, 7.2, 11.2].forEach((lx) => {
      const isVestibuleLamp = Math.abs(lx) > 10.0;
      const isCar4CorridorFlicker = carId === 'car_04' && (lx === -2.4 || lx === 2.4 || lx === 7.2);
      const fMat = new THREE.MeshStandardMaterial({
        color: 0xfff2d6,
        emissive: carId === 'car_03' ? 0xf59e0b : 0xffd28a,
        emissiveIntensity: 1.35,
        roughness: 0.2,
      });
      mats.push(fMat);
      if (isVestibuleLamp || isCar4CorridorFlicker) {
        flickerLightMats.push(fMat);
      } else {
        ceilingLightMats.push(fMat);
      }
      const lz = carId === 'car_04' && lx > -4 && lx < 10 ? 1.32 : 0;

      if (isIndustrial) {
        addBox(group, 0.9, 0.06, 0.18, lx, height - 0.05, lz, fMat, geos);
      } else {
        // Lavish Art Deco Hanging Brass & Frosted-Glass Globe Chandelier
        addCyl(group, 0.06, 0.1, 0.05, 12, lx, height - 0.025, lz, brassMat, geos);
        addCyl(group, 0.014, 0.014, 0.24, 8, lx, height - 0.15, lz, brassMat, geos);
        const globeGeo = new THREE.SphereGeometry(0.14, 14, 10);
        geos.push(globeGeo);
        const globe = new THREE.Mesh(globeGeo, fMat);
        globe.position.set(lx, height - 0.3, lz);
        group.add(globe);
        // Brass equatorial ring around frosted globe
        const ringGeo = new THREE.TorusGeometry(0.15, 0.012, 8, 18);
        ringGeo.rotateX(Math.PI / 2);
        geos.push(ringGeo);
        const ring = new THREE.Mesh(ringGeo, brassMat);
        ring.position.set(lx, height - 0.3, lz);
        group.add(ring);
      }
    });
  }

  // =========================================================================
  // 3. SIDE WALLS, PANORAMIC WINDOWS, DRAPES & SCONCES
  // =========================================================================
  const hasOperationalSideDoor = carId === 'car_02' || carId === 'car_03';
  let stationSideDoorPanel: THREE.Group | null = null;
  let stationDoorIndicatorMat: THREE.MeshStandardMaterial | null = null;

  if (isSubwayCar5) {
    // Car 5 Brushed-Metal & Matte-White Subway Commuter Side Walls with Dark Rectangular Side Windows!
    const sillY = 1.04;
    const headerY = 2.06;
    const winH = headerY - sillY;
    const corrEndX = 9.2;
    const corrSpan = corrEndX - -halfLength; // 21.7m
    const cabSpan = halfLength - corrEndX; // 3.3m

    ([-1, 1] as const).forEach((side) => {
      const wz = side * (halfWidth + 0.045);
      // Lower brushed-stainless wainscot panel & matte-white window surround along passenger corridor
      addBox(group, corrSpan, sillY, 0.09, -halfLength + corrSpan / 2, sillY / 2, wz, subwayBrushedSteelMat, geos);
      addBox(group, corrSpan, height - headerY, 0.09, -halfLength + corrSpan / 2, headerY + (height - headerY) / 2, wz, subwayWallWhiteMat, geos);
      // Crisp stainless belt rail right below the windows
      addBox(group, corrSpan, 0.045, 0.11, -halfLength + corrSpan / 2, sillY, wz - side * 0.01, subwayBrushedSteelMat, geos);

      // Solid white end-piers + 6 dark-gasketed rectangular side window bays overlooking the night parallax outside!
      addBox(group, 1.5, winH, 0.09, -11.75, sillY + winH / 2, wz, subwayWallWhiteMat, geos);
      addBox(group, 0.85, winH, 0.09, 8.78, sillY + winH / 2, wz, subwayWallWhiteMat, geos);

      const bayStart = -11.0;
      const bayEnd = 8.35;
      const bayCount = 6;
      const bayStep = (bayEnd - bayStart) / bayCount;
      for (let i = 0; i < bayCount; i++) {
        const bx0 = bayStart + i * bayStep;
        const bxMid = bx0 + bayStep / 2;
        const mullionW = 0.42;
        if (i > 0) {
          addBox(group, mullionW, winH, 0.1, bx0, sillY + winH / 2, wz, subwayWallWhiteMat, geos);
        }
        // Thick black vulcanized rubber rectangular window gasket around each subway window opening
        const openW = bayStep - mullionW;
        const gThick = 0.045;
        addBox(group, openW, gThick, 0.11, bxMid, sillY + gThick / 2, wz - side * 0.005, subwayRubberGasketMat, geos);
        addBox(group, openW, gThick, 0.11, bxMid, headerY - gThick / 2, wz - side * 0.005, subwayRubberGasketMat, geos);
        addBox(group, gThick, winH, 0.11, bxMid - openW / 2 + gThick / 2, sillY + winH / 2, wz - side * 0.005, subwayRubberGasketMat, geos);
        addBox(group, gThick, winH, 0.11, bxMid + openW / 2 - gThick / 2, sillY + winH / 2, wz - side * 0.005, subwayRubberGasketMat, geos);
      }

      // Dark tinted transparent window glass pane along passenger corridor
      const gGeo = new THREE.PlaneGeometry(bayEnd - bayStart, winH);
      geos.push(gGeo);
      const gm = new THREE.Mesh(gGeo, glassMat);
      gm.position.set((bayStart + bayEnd) / 2, sillY + winH / 2, side * (halfWidth + 0.01));
      gm.renderOrder = 2;
      group.add(gm);

      // Dark charcoal steel side walls inside the dark conductor cab room (X = +9.2..+12.5) with small cab drop-window
      addBox(group, cabSpan, sillY, 0.09, corrEndX + cabSpan / 2, sillY / 2, wz, subwayDarkCabMat, geos);
      addBox(group, cabSpan, height - headerY, 0.09, corrEndX + cabSpan / 2, headerY + (height - headerY) / 2, wz, subwayDarkCabMat, geos);
      addBox(group, 0.85, winH, 0.1, 9.62, sillY + winH / 2, wz, subwayDarkCabMat, geos);
      addBox(group, 0.85, winH, 0.1, 12.08, sillY + winH / 2, wz, subwayDarkCabMat, geos);
      // Rubber gasket on dark cab side window
      addBox(group, 1.62, 0.05, 0.11, 10.85, sillY + 0.025, wz, subwayRubberGasketMat, geos);
      addBox(group, 1.62, 0.05, 0.11, 10.85, headerY - 0.025, wz, subwayRubberGasketMat, geos);
      const cabWinGeo = new THREE.PlaneGeometry(1.6, winH);
      geos.push(cabWinGeo);
      const cabWin = new THREE.Mesh(cabWinGeo, glassMat);
      cabWin.position.set(10.85, sillY + winH / 2, side * (halfWidth + 0.01));
      cabWin.renderOrder = 2;
      group.add(cabWin);
    });
  } else if (isIndustrial) {
    const sillY = 0.96;
    const headerY = 2.34;
    const winH = headerY - sillY;
    ([-1, 1] as const).forEach((side) => {
      const wz = side * (halfWidth + 0.045);
      const carveDoor = hasOperationalSideDoor && side === 1;
      if (carveDoor) {
        const segALen = 10.42 - -length / 2;
        addBox(group, segALen, sillY, 0.09, -length / 2 + segALen / 2, sillY / 2, wz, rivetedIronMat, geos);
        const segBLen = length / 2 - 11.98;
        addBox(group, segBLen, sillY, 0.09, 11.98 + segBLen / 2, sillY / 2, wz, rivetedIronMat, geos);
        addBox(group, 0.42, winH, 0.1, 10.21, sillY + winH / 2, wz, rivetedIronMat, geos);
        addBox(group, 0.52, winH, 0.1, 12.24, sillY + winH / 2, wz, rivetedIronMat, geos);
      } else {
        addBox(group, length, sillY, 0.09, 0, sillY / 2, wz, rivetedIronMat, geos);
      }
      addBox(group, length, height - headerY, 0.09, 0, headerY + (height - headerY) / 2, wz, rivetedIronMat, geos);
      const bayCount = 10;
      const baySpan = (cabinHalfLength * 2) / bayCount;
      for (let i = 0; i <= bayCount; i++) {
        addBox(group, 0.18, winH, 0.12, -cabinHalfLength + i * baySpan, sillY + winH / 2, wz, rivetedIronMat, geos);
      }
      const gGeo = new THREE.PlaneGeometry(cabinHalfLength * 2, winH);
      geos.push(gGeo);
      const gm = new THREE.Mesh(gGeo, glassMat);
      gm.position.set(0, sillY + winH / 2, side * (halfWidth + 0.01));
      gm.renderOrder = 2;
      group.add(gm);
    });
  } else {
    const drapeMat = carId === 'car_01' ? velvetEmeraldMat : velvetCrimsonMat;
    buildLavishPassengerWindowsAndDrapes(
      group,
      length,
      halfWidth,
      height,
      cabinHalfLength,
      mahoganyMat,
      brassMat,
      drapeMat,
      glassMat,
      warmLampMat,
      geos,
      carId === 'car_01',
      hasOperationalSideDoor,
    );
  }

  // Operational Sliding Side Door Assembly (STRICTLY Cars 2 & 3 starboard forward end!)
  if (hasOperationalSideDoor) {
    const isCar3Subway = carId === 'car_03';
    const brushedSteelMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4ae,
      roughness: 0.28,
      metalness: 0.86,
    });
    const rubberSealMat = new THREE.MeshStandardMaterial({
      color: 0x111317,
      roughness: 0.92,
      metalness: 0.05,
    });
    mats.push(brushedSteelMat, rubberSealMat);
    const portalMat = isCar3Subway ? brushedSteelMat : isIndustrial ? copperMat : brassMat;
    const leafMat = isCar3Subway ? brushedSteelMat : isIndustrial ? rivetedIronMat : mahoganyMat;
    const doorZ = halfWidth + 0.03;

    // Flush wall-frame jambs, upper pocket header track & aluminum floor threshold tread plate
    addBox(group, 0.09, 2.34, 0.14, 10.42, 1.17, doorZ, portalMat, geos);
    addBox(group, 0.09, 2.34, 0.14, 11.98, 1.17, doorZ, portalMat, geos);
    addBox(group, 1.66, 0.1, 0.16, 11.2, 2.37, doorZ, portalMat, geos);
    addBox(group, 1.58, 0.025, 0.22, 11.2, 0.015, halfWidth - 0.06, brushedSteelMat, geos);

    // Subtle diegetic door-lock lamp (Car 3 stays dark/locked while moving; no UI banner)
    stationDoorIndicatorMat = new THREE.MeshStandardMaterial({
      color: isCar3Subway ? 0x7f1d1d : 0x34d399,
      emissive: isCar3Subway ? 0x7f1d1d : 0x34d399,
      emissiveIntensity: isCar3Subway ? 0.45 : 1.35,
      roughness: 0.28,
    });
    mats.push(stationDoorIndicatorMat);
    addBox(
      group,
      isCar3Subway ? 0.22 : 0.72,
      0.055,
      0.06,
      11.2,
      2.46,
      halfWidth - 0.03,
      stationDoorIndicatorMat,
      geos,
    );

    // Animated Sliding Door Leaf with TRUE hollowed-out see-through square train windows!
    const leaf = new THREE.Group();
    leaf.position.set(11.2, 0, isCar3Subway ? halfWidth + 0.045 : halfWidth + 0.075);

    if (isCar3Subway) {
      // Flush-mounted industrial subway sliding door with hollowed-out twin see-through vertical window cutouts
      const doorH = 2.3;
      const doorW = 1.54;
      const tZ = 0.065;
      const winBot = 0.98;
      const winTop = 1.98;
      const winH = winTop - winBot;
      const winCenterY = (winBot + winTop) / 2;
      // Solid lower kick-body, upper header, outer stiles, and center mullion (zero solid backing behind windows!)
      addBox(leaf, doorW, winBot, tZ, 0, winBot / 2, 0, rivetedIronMat, geos);
      addBox(leaf, doorW, doorH - winTop, tZ, 0, winTop + (doorH - winTop) / 2, 0, rivetedIronMat, geos);
      addBox(leaf, 0.28, winH, tZ, -0.63, winCenterY, 0, rivetedIronMat, geos);
      addBox(leaf, 0.28, winH, tZ, 0.63, winCenterY, 0, rivetedIronMat, geos);
      addBox(leaf, 0.14, winH, tZ, 0, winCenterY, 0, rivetedIronMat, geos);
      // Lower brushed stainless kick-plate & upper header trim
      addBox(leaf, doorW, 0.52, tZ + 0.008, 0, 0.27, 0, brushedSteelMat, geos);
      addBox(leaf, doorW, 0.06, tZ + 0.01, 0, 2.27, 0, brushedSteelMat, geos);
      // Leading-edge black vulcanized rubber subway door bumper strip
      addBox(leaf, 0.08, doorH, tZ + 0.014, 0.75, 1.15, 0, rubberSealMat, geos);
      // Twin genuine transparent subway window panes with 4-piece rubber gaskets
      ([-0.28, 0.28] as const).forEach((wx) => {
        const wSpan = 0.42;
        const gB = 0.032;
        addBox(leaf, wSpan, gB, tZ + 0.012, wx, winBot + gB / 2, 0, rubberSealMat, geos);
        addBox(leaf, wSpan, gB, tZ + 0.012, wx, winTop - gB / 2, 0, rubberSealMat, geos);
        addBox(leaf, gB, winH, tZ + 0.012, wx - wSpan / 2 + gB / 2, winCenterY, 0, rubberSealMat, geos);
        addBox(leaf, gB, winH, tZ + 0.012, wx + wSpan / 2 - gB / 2, winCenterY, 0, rubberSealMat, geos);
        const subPaneGeo = new THREE.PlaneGeometry(wSpan - gB * 2, winH - gB * 2);
        geos.push(subPaneGeo);
        const subPane = new THREE.Mesh(subPaneGeo, doorGlassMat);
        subPane.position.set(wx, winCenterY, 0);
        subPane.renderOrder = 3;
        leaf.add(subPane);
      });
      // Recessed vertical brushed steel subway grab handle
      addBox(leaf, 0.05, 0.42, 0.09, -0.58, 1.18, -0.045, brushedSteelMat, geos);
    } else {
      // Art Deco Car 2 side exit door with hollowed-out see-through square brass window!
      buildWindowedDoorLeafZ(
        leaf,
        1.56,
        2.32,
        0.065,
        1.58,
        0.78,
        0.74,
        leafMat,
        portalMat,
        doorGlassMat,
        geos,
      );
      addBox(leaf, 0.74, 0.018, 0.08, 0, 1.36, 0, portalMat, geos);
      addBox(leaf, 0.06, 0.34, 0.09, -0.56, 1.12, -0.05, portalMat, geos);
      addBox(leaf, 1.5, 0.06, 0.075, 0, 0.06, 0, portalMat, geos);
    }
    group.add(leaf);
    stationSideDoorPanel = leaf;
  }

  // =========================================================================
  // 4. WIDE 2.0m SNAG-FREE INTERIOR VESTIBULE ARCHWAYS
  // =========================================================================
  const archWallMat = isSubwayCar5 ? subwayWallWhiteMat : isIndustrial ? rivetedIronMat : mahoganyMat;
  const archTrimMat = isSubwayCar5 ? subwayBrushedSteelMat : isIndustrial ? copperMat : brassMat;

  const buildInteriorVestibuleArch = (bx: number, offsetCorridor: boolean) => {
    const openMinZ = offsetCorridor ? -0.35 : -1.0;
    const openMaxZ = offsetCorridor ? halfWidth : 1.0;
    const leftPierW = openMinZ - -halfWidth;
    const rightPierW = halfWidth - openMaxZ;

    if (leftPierW > 0.1) {
      addBox(group, 0.12, height, leftPierW, bx, height / 2, -halfWidth + leftPierW / 2, archWallMat, geos);
      addBox(group, 0.14, height, 0.05, bx, height / 2, openMinZ, archTrimMat, geos);
      colliders.push({
        minX: bx - 0.06,
        maxX: bx + 0.06,
        minZ: -halfWidth,
        maxZ: openMinZ - 0.08,
      });
    }
    if (rightPierW > 0.1) {
      addBox(group, 0.12, height, rightPierW, bx, height / 2, openMaxZ + rightPierW / 2, archWallMat, geos);
      addBox(group, 0.14, height, 0.05, bx, height / 2, openMaxZ, archTrimMat, geos);
      colliders.push({
        minX: bx - 0.06,
        maxX: bx + 0.06,
        minZ: openMaxZ + 0.08,
        maxZ: halfWidth,
      });
    }
    addBox(
      group,
      0.12,
      height - 2.38,
      openMaxZ - openMinZ,
      bx,
      2.38 + (height - 2.38) / 2,
      (openMinZ + openMaxZ) / 2,
      archWallMat,
      geos,
    );
    addBox(
      group,
      0.15,
      0.06,
      openMaxZ - openMinZ + 0.08,
      bx,
      2.38,
      (openMinZ + openMaxZ) / 2,
      archTrimMat,
      geos,
    );
  };

  // Car 4 has the starboard offset sleeper corridor; Car 5 is an open continuous subway commuter car!
  const isOffsetCar = carId === 'car_04';
  if (!isSubwayCar5) {
    buildInteriorVestibuleArch(-cabinHalfLength, isOffsetCar);
    buildInteriorVestibuleArch(cabinHalfLength, isOffsetCar);
  }

  // =========================================================================
  // 5. END BULKHEADS (1.56m WIDE DOORS WITH TRUE SQUARE WINDOWS + ADJACENT CAR PREVIEW)
  // =========================================================================
  const endDoorHalf = 0.78;
  const endPierW = halfWidth - endDoorHalf;
  const buildEndBulkhead = (sign: 1 | -1): THREE.Group => {
    const ex = sign * halfLength;
    addBox(group, 0.12, height, endPierW, ex, height / 2, -(endDoorHalf + endPierW / 2), archWallMat, geos);
    addBox(group, 0.12, height, endPierW, ex, height / 2, endDoorHalf + endPierW / 2, archWallMat, geos);
    addBox(group, 0.12, height - 2.34, endDoorHalf * 2, ex, 2.34 + (height - 2.34) / 2, 0, archWallMat, geos);

    // Brass / brushed-steel bulkhead jamb trim framing the inter-car doorway
    addBox(group, 0.15, 2.34, 0.045, ex, 1.17, -endDoorHalf, archTrimMat, geos);
    addBox(group, 0.15, 2.34, 0.045, ex, 1.17, endDoorHalf, archTrimMat, geos);
    addBox(group, 0.15, 0.05, endDoorHalf * 2 + 0.06, ex, 2.34, 0, archTrimMat, geos);

    const panel = new THREE.Group();
    panel.position.set(ex - sign * 0.04, 0, 0);
    // True hollowed-out square train bulkhead window looking straight through the bellows into the adjacent cart!
    buildWindowedDoorLeafX(
      panel,
      0.08,
      2.3,
      endDoorHalf * 2 - 0.04,
      1.56,
      0.68,
      0.72,
      isSubwayCar5 ? subwayBrushedSteelMat : isIndustrial ? rivetedIronMat : mahoganyMat,
      isSubwayCar5 ? subwayRubberGasketMat : brassMat,
      doorGlassMat,
      geos,
    );
    // Horizontal push/pull lever handle on both faces of the bulkhead door
    const handleMat = isSubwayCar5 ? subwayBrushedSteelMat : brassMat;
    addBox(panel, 0.06, 0.055, 0.34, -sign * 0.06, 1.08, 0.44, handleMat, geos);
    addBox(panel, 0.06, 0.055, 0.34, sign * 0.06, 1.08, 0.44, handleMat, geos);
    group.add(panel);

    const adjCarId: CarNodeId | null = sign === 1 ? spec.nextNodeId : spec.prevNodeId;
    buildWideBellowsTunnel(
      group,
      sign,
      halfLength,
      bellowsLength,
      adjCarId,
      diamondPlateMat,
      brassMat,
      doorGlassMat,
      flickerLightMats,
      bellowsSilhouettes,
      geos,
      mats,
    );
    return panel;
  };

  const rearDoorPanel = buildEndBulkhead(-1);
  let frontDoorPanel: THREE.Group | null = null;

  if (carId !== 'car_05') {
    frontDoorPanel = buildEndBulkhead(1);

    const indGeo = new THREE.BoxGeometry(0.06, 0.07, 1.24);
    geos.push(indGeo);
    const ind = new THREE.Mesh(indGeo, frontDoorIndicatorMat);
    ind.position.set(halfLength - 0.08, 2.42, 0);
    group.add(ind);

    const frontSignTex = createMidTierSignTexture(
      budget,
      spec.nextNodeId ? `CAR 0${spec.index + 1} · ${CAR_NODES[spec.nextNodeId].name.toUpperCase()}` : 'TERMINAL BULKHEAD',
      carId === 'car_03' ? 'BLEED 2/3 VALVES · [E] OR DOUBLE-CLICK' : 'SCORE ≥ 50 · [E] OR DOUBLE-CLICK',
      accentHex,
      maxAnisotropy,
    );
    texs.push(frontSignTex);
    const fsMat = new THREE.MeshBasicMaterial({ map: frontSignTex });
    mats.push(fsMat);
    const fsGeo = new THREE.PlaneGeometry(1.85, 0.42);
    geos.push(fsGeo);
    const fSign = new THREE.Mesh(fsGeo, fsMat);
    fSign.position.set(halfLength - 0.07, 2.7, 0);
    fSign.rotation.y = -Math.PI / 2;
    group.add(fSign);
  }

  // Transition Bellows Steam Burst Group
  const bellowsSteamGroup = new THREE.Group();
  bellowsSteamGroup.position.set(halfLength + 1.2, 1.2, 0);
  bellowsSteamGroup.visible = false;
  group.add(bellowsSteamGroup);
  const bellowsSteamPuffs: SteamPuff[] = [];
  for (let i = 0; i < 16; i++) {
    const sMat = new THREE.SpriteMaterial({
      map: steamTex,
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    mats.push(sMat);
    const sp = new THREE.Sprite(sMat);
    bellowsSteamGroup.add(sp);
    bellowsSteamPuffs.push({
      sprite: sp,
      phase: i / 16,
      speed: 0.65 + (i % 3) * 0.14,
      driftX: ((i % 4) - 1.5) * 0.45,
      driftZ: ((i % 5) - 2) * 0.35,
      maxHeight: 1.8,
    });
  }

  // =========================================================================
  // 6. LAVISH CINEMA-GRADE REORGANIZED CAR INTERIORS (CARS 1–5)
  // =========================================================================
  if (carId === 'car_01') {
    // CAR 1: GRAND FIRST-CLASS PULLMAN SALOON & PARLOUR
    // 6 plush facing emerald velvet armchair bays with round marble/brass parlour tables & lamps!
    [-6.6, -2.4, 1.8].forEach((bx) => {
      buildPullmanSeatingBay(group, bx, -1, halfWidth, velvetEmeraldMat, mahoganyMat, brassMat, marbleWhiteMat, warmLampMat, geos, colliders);
      buildPullmanSeatingBay(group, bx, 1, halfWidth, velvetEmeraldMat, mahoganyMat, brassMat, marbleWhiteMat, warmLampMat, geos, colliders);
    });

    // Fore Tea Credenza / Sideboard on Port (-Z) with brass samovar & tea service
    addBox(group, 3.2, 1.02, 0.74, 6.8, 0.51, -halfWidth + 0.42, mahoganyMat, geos);
    addBox(group, 3.3, 0.06, 0.82, 6.8, 1.05, -halfWidth + 0.42, marbleWhiteMat, geos);
    addCyl(group, 0.14, 0.16, 0.36, 12, 5.8, 1.26, -halfWidth + 0.44, brassMat, geos);
    addArtDecoTableLamp(group, 7.8, 1.08, -halfWidth + 0.44, brassMat, warmLampMat, geos);
    colliders.push({ minX: 5.15, maxX: 8.45, minZ: -halfWidth, maxZ: -halfWidth + 0.86 });

    // Opposite Emerald Velvet Parlour Chaise Settee & Round Marble Tea Table on Starboard (+Z)
    buildRoundVelvetBooth(group, 6.8, 1, halfWidth, velvetEmeraldMat, mahoganyMat, brassMat, marbleWhiteMat, warmLampMat, geos, colliders, true);
  } else if (carId === 'car_02') {
    // CAR 2: GRAND CORNER BAR & VELVET CABARET LOUNGE
    // 1. Dramatic Curved Art Deco Corner Bar in Port-Fore Corner (walkable behind!)
    buildGrandCornerBarCar2(
      group,
      halfWidth,
      mahoganyMat,
      marbleWhiteMat,
      brassMat,
      velvetCrimsonMat,
      mirrorMat,
      warmLampMat,
      geos,
      mats,
      colliders,
    );

    // 2. Three Lavish Round Semicircular Tufted-Crimson Velvet Booths + Round Marble Tables!
    buildRoundVelvetBooth(group, -7.2, -1, halfWidth, velvetCrimsonMat, mahoganyMat, brassMat, marbleWhiteMat, warmLampMat, geos, colliders, true);
    buildRoundVelvetBooth(group, -1.6, -1, halfWidth, velvetCrimsonMat, mahoganyMat, brassMat, marbleWhiteMat, warmLampMat, geos, colliders, true);
    buildRoundVelvetBooth(group, -4.6, 1, halfWidth, velvetCrimsonMat, mahoganyMat, brassMat, marbleWhiteMat, warmLampMat, geos, colliders, false); // holds collectible Gimbal Brass Lamp!

    // 3. Round Small Bistro Cocktail Tables + Curved Velvet Chairs along Starboard Window Wall
    [1.8, 6.6].forEach((tx) => {
      addRoundMarbleTable(group, tx, halfWidth - 0.72, 0.44, marbleWhiteMat, brassMat, warmLampMat, geos, true);
      addBistroChair(group, tx - 0.64, halfWidth - 0.72, Math.PI / 2, velvetCrimsonMat, brassMat, mahoganyMat, geos);
      addBistroChair(group, tx + 0.64, halfWidth - 0.72, -Math.PI / 2, velvetCrimsonMat, brassMat, mahoganyMat, geos);
      colliders.push({ minX: tx - 0.9, maxX: tx + 0.9, minZ: halfWidth - 1.18, maxZ: halfWidth });
    });

    // 4. Vintage Interactive Brass-Horn Gramophone in Rear Starboard Corner (Right Side)
    gramophoneRig = addBrassGramophone(
      group,
      -8.8,
      halfWidth - 0.42,
      mahoganyMat,
      brassMat,
      geos,
      mats,
    );
  } else if (carId === 'car_03') {
    // CAR 3: GOTHIC-INDUSTRIAL CAST-IRON BOILER & FURNACE CAR (3.6m WIDE)
    const fireboxMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.65,
    });
    mats.push(fireboxMat);

    const boilerGroup = new THREE.Group();
    group.add(boilerGroup);
    [-4.0, -1.4, 1.4, 4.0].forEach((cx) => {
      addBox(boilerGroup, 0.4, 0.68, 1.16, cx, 0.34, 0, rivetedIronMat, geos);
    });

    const drumHeroGeo = new THREE.CylinderGeometry(0.62, 0.62, 9.6, 32);
    drumHeroGeo.rotateZ(Math.PI / 2);
    const drumMidGeo = new THREE.CylinderGeometry(0.62, 0.62, 9.6, 12);
    drumMidGeo.rotateZ(Math.PI / 2);
    const drumBgGeo = new THREE.CylinderGeometry(0.62, 0.62, 9.6, 6);
    drumBgGeo.rotateZ(Math.PI / 2);
    geos.push(drumHeroGeo, drumMidGeo, drumBgGeo);

    const drumLod = createThreeTierLOD(
      new THREE.Mesh(drumHeroGeo, rivetedIronMat),
      new THREE.Mesh(drumMidGeo, rivetedIronMat),
      new THREE.Mesh(drumBgGeo, rivetedIronMat),
    );
    drumLod.position.set(0, 1.24, 0);
    lodNodes.push(drumLod);
    boilerGroup.add(drumLod);

    // Brass boiler compression bands encircling the cast-iron pressure drum
    [-3.8, -1.9, 0, 1.9, 3.8].forEach((bx) => {
      const bandGeo = new THREE.TorusGeometry(0.635, 0.025, 8, 24);
      bandGeo.rotateY(Math.PI / 2);
      geos.push(bandGeo);
      const band = new THREE.Mesh(bandGeo, brassMat);
      band.position.set(bx, 1.24, 0);
      boilerGroup.add(band);
    });

    addBox(boilerGroup, 0.3, 1.88, 1.22, -4.9, 1.05, 0, rivetedIronMat, geos);
    addBox(boilerGroup, 0.3, 1.88, 1.22, 4.9, 1.05, 0, rivetedIronMat, geos);

    // Glowing coal furnace firebox grate facing aft
    addBox(boilerGroup, 0.06, 0.36, 0.74, -5.06, 0.76, 0, fireboxMat, geos);
    for (let gz = -0.28; gz <= 0.28; gz += 0.14) {
      addBox(boilerGroup, 0.08, 0.38, 0.025, -5.08, 0.76, gz, rivetedIronMat, geos);
    }

    // Backlit analog boiler pressure dials on aft & fore bulkheads
    const dialMat = new THREE.MeshStandardMaterial({
      map: pbr.dialBankMap,
      emissive: 0xffd28a,
      emissiveMap: pbr.dialBankMap,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    mats.push(dialMat);
    const dGeo = new THREE.PlaneGeometry(1.12, 0.56);
    geos.push(dGeo);
    const dAft = new THREE.Mesh(dGeo, dialMat);
    dAft.position.set(-5.07, 1.56, 0);
    dAft.rotation.y = -Math.PI / 2;
    boilerGroup.add(dAft);
    const dFore = new THREE.Mesh(dGeo, dialMat);
    dFore.position.set(5.07, 1.56, 0);
    dFore.rotation.y = Math.PI / 2;
    boilerGroup.add(dFore);

    colliders.push({ minX: -5.05, maxX: 5.05, minZ: -0.62, maxZ: 0.62 });

    // Raised Diamond-Plate Steel Catwalk (Z = +1.05) + Brass/Iron Safety Rail
    addBox(group, 12.0, 0.16, 1.04, 0, 0.08, 1.2, diamondPlateMat, geos);
    addBox(group, 0.6, 0.08, 1.04, -6.3, 0.04, 1.2, diamondPlateMat, geos);
    addBox(group, 0.6, 0.08, 1.04, 6.3, 0.04, 1.2, diamondPlateMat, geos);
    addBox(group, 10.4, 0.045, 0.045, 0, 1.12, 0.7, brassMat, geos);
    [-5.0, -2.5, 0, 2.5, 5.0].forEach((px) => {
      addBox(group, 0.045, 1.0, 0.045, px, 0.62, 0.7, rivetedIronMat, geos);
    });

    // Overhead Braided Copper Steam Pipes forming the Z = -1.05 Pipe Crawlspace
    const pipeLong = new THREE.CylinderGeometry(0.12, 0.12, 11.4, 14);
    pipeLong.rotateZ(Math.PI / 2);
    geos.push(pipeLong);
    [
      [-0.92, 1.44],
      [-1.24, 1.42],
      [-1.52, 1.46],
      [-1.12, 1.82],
    ].forEach(([pz, py]) => {
      const pMesh = new THREE.Mesh(pipeLong, copperMat);
      pMesh.position.set(0, py, pz);
      group.add(pMesh);
    });
    [-5.5, -2.0, 2.0, 5.5].forEach((bx) => {
      addBox(group, 0.16, 0.16, 1.08, bx, 1.38, -1.2, rivetedIronMat, geos);
    });

    valves.valve_rear = buildSteamValveRigLOD(group, 'valve_rear', [-7.2, 1.35, 1.56], 1, steamTex, geos, mats, lodNodes);
    valves.valve_mid_lower = buildSteamValveRigLOD(group, 'valve_mid_lower', [0.0, 0.88, -1.58], -1, steamTex, geos, mats, lodNodes);
    valves.valve_front = buildSteamValveRigLOD(group, 'valve_front', [7.0, 1.35, 1.56], 1, steamTex, geos, mats, lodNodes);
  } else if (carId === 'car_04') {
    // CAR 4: OPULENT ORIENT-EXPRESS SLEEPER BERTHS & AFT CURVED CORNER BAR
    buildCar4CurvedCornerBar(
      group,
      halfWidth,
      mahoganyMat,
      marbleWhiteMat,
      brassMat,
      velvetCrimsonMat,
      warmLampMat,
      geos,
      colliders,
    );

    const cabins: { id: CabinId; cx: number; disturbed: boolean }[] = [
      { id: 'cabin_01', cx: -2.35, disturbed: true },
      { id: 'cabin_02', cx: 1.15, disturbed: false },
      { id: 'cabin_03', cx: 4.65, disturbed: true },
      { id: 'cabin_04', cx: 8.15, disturbed: false },
    ];
    for (const c of cabins) {
      cabinDoors[c.id] = buildCar4SleeperCabin(
        group,
        c.id,
        c.cx,
        halfWidth,
        c.disturbed,
        c.id === 'cabin_01',
        mahoganyMat,
        damaskMat,
        brassMat,
        velvetCrimsonMat,
        linenMat,
        mirrorMat,
        doorGlassMat,
        warmLampMat,
        flickerLightMats,
        geos,
        mats,
        colliders,
        underBerthZones,
        height,
      );
    }

    // Polished brass corridor window handrail along Z = +1.05..+1.85 sprint lane
    addBox(group, 14.4, 0.04, 0.04, 2.8, 1.02, halfWidth - 0.06, brassMat, geos);
  } else {
    // =========================================================================
    // CAR 5: REAL SUBWAY COMMUTER CORRIDOR -> FORCED-OPEN DESTROYED CAB DOORWAY -> DARK 3D CONDUCTOR CAB
    // (100% 3D in-world architecture — zero 2D bottom HUD bar, zero red chair, zero floating dais!)
    // =========================================================================
    const seatBlueTex = createTransitBlueSeatTexture(maxAnisotropy);
    texs.push(seatBlueTex);
    const transitBlueSeatMat = new THREE.MeshStandardMaterial({
      map: seatBlueTex,
      roughness: 0.72,
      metalness: 0.04,
    });
    const underBenchSteelMat = new THREE.MeshStandardMaterial({
      color: 0x6f7985,
      roughness: 0.36,
      metalness: 0.78,
    });
    const bentMetalDarkMat = new THREE.MeshStandardMaterial({
      color: 0x3b424c,
      roughness: 0.48,
      metalness: 0.82,
    });
    const consoleSteelMat = new THREE.MeshStandardMaterial({
      color: 0x1e242d,
      roughness: 0.44,
      metalness: 0.68,
    });
    const leverRedMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.55,
      roughness: 0.28,
      metalness: 0.25,
    });
    const consoleStatusMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const cautionYellowMat = new THREE.MeshStandardMaterial({
      color: 0xd4a12a,
      roughness: 0.52,
      metalness: 0.1,
    });
    mats.push(
      transitBlueSeatMat,
      underBenchSteelMat,
      bentMetalDarkMat,
      consoleSteelMat,
      leverRedMat,
      consoleStatusMat,
      cautionYellowMat,
    );

    // 1. LONG PARALLEL CUSHIONED BENCH SEATS ALONG BOTH WALLS (leaving X = 3.55..6.50 open for the darkened neon alcoves!)
    const benchSegments: [number, number][] = [
      [-11.0, -5.0],
      [-4.2, 2.0],
      [2.35, 3.45],
      [6.6, 8.5],
    ];
    ([-1, 1] as const).forEach((side) => {
      const benchCenterZ = side * (halfWidth - 0.28);
      const backZ = side * (halfWidth - 0.08);

      for (const [x0, x1] of benchSegments) {
        const segLen = x1 - x0;
        const segMid = (x0 + x1) / 2;
        // Brushed-steel recessed under-seat heater plinth
        addBox(group, segLen - 0.06, 0.36, 0.42, segMid, 0.18, benchCenterZ + side * 0.04, underBenchSteelMat, geos);
        // Contoured weathered transit-blue seat cushion deck
        addBox(group, segLen, 0.11, 0.52, segMid, 0.42, benchCenterZ, transitBlueSeatMat, geos);
        // Rounded front cushion lip
        const lipGeo = new THREE.CylinderGeometry(0.052, 0.052, segLen, 10);
        lipGeo.rotateZ(Math.PI / 2);
        geos.push(lipGeo);
        const lip = new THREE.Mesh(lipGeo, transitBlueSeatMat);
        lip.position.set(segMid, 0.42, benchCenterZ - side * 0.255);
        group.add(lip);

        // Angled weathered transit-blue backrest cushion mounted cleanly beneath the dark side windows
        const backGeo = new THREE.BoxGeometry(segLen, 0.46, 0.1);
        geos.push(backGeo);
        const backMesh = new THREE.Mesh(backGeo, transitBlueSeatMat);
        backMesh.position.set(segMid, 0.72, backZ);
        backMesh.rotation.x = side * 0.12;
        group.add(backMesh);

        // Brushed-steel end divider panels / armrests at both ends of each bench bank
        ([x0, x1] as const).forEach((ex) => {
          addBox(group, 0.04, 0.48, 0.52, ex, 0.62, benchCenterZ, subwayBrushedSteelMat, geos);
          addBox(group, 0.045, 0.032, 0.54, ex, 0.87, benchCenterZ, subwayBrushedSteelMat, geos);
        });
      }

      // Snag-free side bench colliders leaving the center aisle AND darkened alcove bays unobstructed!
      colliders.push(
        {
          minX: -11.1,
          maxX: 3.5,
          minZ: side < 0 ? -halfWidth : 1.24,
          maxZ: side < 0 ? -1.24 : halfWidth,
        },
        {
          minX: 6.55,
          maxX: 8.55,
          minZ: side < 0 ? -halfWidth : 1.24,
          maxZ: side < 0 ? -1.24 : halfWidth,
        },
      );
    });

    // 2. VERTICAL BRUSHED-STEEL HANDRAILS / STANCHION POLES & OVERHEAD GRAB RAILS DOWN THE CORRIDOR
    const poleXs = [-8.2, -4.6, -1.0, 2.4, 5.8, 8.2];
    ([-1, 1] as const).forEach((side) => {
      const poleZ = side * 1.15;
      // Overhead longitudinal brushed-steel handrail bar
      addCyl(group, 0.017, 0.017, 19.2, 10, -1.2, 2.22, poleZ, subwayBrushedSteelMat, geos).rotation.z = Math.PI / 2;

      for (const px of poleXs) {
        // Floor-to-ceiling vertical brushed-steel stanchion pole right in front of the transit-blue benches
        addCyl(group, 0.021, 0.021, 2.74, 12, px, 1.37, poleZ, subwayBrushedSteelMat, geos);
        // Floor flange & curved ceiling socket collar
        addCyl(group, 0.055, 0.062, 0.03, 12, px, 0.015, poleZ, subwayBrushedSteelMat, geos);
        addCyl(group, 0.045, 0.04, 0.05, 10, px, 2.68, poleZ, subwayBrushedSteelMat, geos);
      }

      // Hanging rubber commuter grab straps spaced neatly along the overhead bars
      for (let sx = -9.6; sx <= 7.2; sx += 1.65) {
        addBox(group, 0.018, 0.22, 0.03, sx, 2.1, poleZ, subwayRubberGasketMat, geos);
        const loopGeo = new THREE.TorusGeometry(0.052, 0.011, 6, 12);
        loopGeo.rotateY(Math.PI / 2);
        geos.push(loopGeo);
        const loop = new THREE.Mesh(loopGeo, subwayRubberGasketMat);
        loop.position.set(sx, 1.95, poleZ);
        group.add(loop);
      }
    });

    // 3. DESTROYED / FORCED-OPEN SUBWAY CAB BULKHEAD DOORWAY (X = +9.2m, STATIC & NON-INTERACTIVE!)
    const cabBulkX = 9.2;
    const gapHalfZ = 0.46; // Clear ~0.92m twisted gap straight into the dark cab room!
    const cabPierW = halfWidth - gapHalfZ;

    // Port & Starboard white/brushed-steel subway cab bulkhead walls
    addBox(group, 0.14, height, cabPierW, cabBulkX, height / 2, -(gapHalfZ + cabPierW / 2), subwayWallWhiteMat, geos);
    addBox(group, 0.14, height, cabPierW, cabBulkX, height / 2, gapHalfZ + cabPierW / 2, subwayWallWhiteMat, geos);
    addBox(group, 0.14, height - 2.24, gapHalfZ * 2, cabBulkX, 2.24 + (height - 2.24) / 2, 0, subwayWallWhiteMat, geos);
    // Lower brushed-steel kick-plates & dark caution stripes on the corridor-facing side of the cab bulkhead
    addBox(group, 0.16, 0.92, cabPierW - 0.04, cabBulkX - 0.01, 0.46, -(gapHalfZ + cabPierW / 2), subwayBrushedSteelMat, geos);
    addBox(group, 0.16, 0.92, cabPierW - 0.04, cabBulkX - 0.01, 0.46, gapHalfZ + cabPierW / 2, subwayBrushedSteelMat, geos);
    addBox(group, 0.17, 0.07, cabPierW - 0.12, cabBulkX - 0.015, 0.94, -(gapHalfZ + cabPierW / 2), cautionYellowMat, geos);
    addBox(group, 0.17, 0.07, cabPierW - 0.12, cabBulkX - 0.015, 0.94, gapHalfZ + cabPierW / 2, cautionYellowMat, geos);

    // Bent, warped brushed-steel doorway frame — visibly forced & pried apart!
    const leftJamb = addBox(group, 0.18, 2.26, 0.07, cabBulkX, 1.13, -gapHalfZ, bentMetalDarkMat, geos);
    leftJamb.rotation.x = -0.055;
    leftJamb.rotation.z = 0.03;

    const rightJamb = addBox(group, 0.18, 2.26, 0.07, cabBulkX + 0.04, 1.14, gapHalfZ + 0.03, bentMetalDarkMat, geos);
    rightJamb.rotation.x = 0.085;
    rightJamb.rotation.z = -0.065;

    // Buckled overhead door track rail sagging at an angle
    const bentTrack = addBox(group, 0.2, 0.075, 1.65, cabBulkX - 0.02, 2.22, 0.24, bentMetalDarkMat, geos);
    bentTrack.rotation.x = 0.07;
    bentTrack.rotation.y = 0.05;

    // Curled, torn brushed-steel floor threshold strip & sheared lock bolt hanging from left jamb
    const tornSill = addBox(group, 0.22, 0.03, 0.94, cabBulkX - 0.02, 0.035, 0.02, bentMetalDarkMat, geos);
    tornSill.rotation.z = 0.14;
    tornSill.rotation.x = -0.05;
    const shearedBolt = addBox(group, 0.14, 0.055, 0.12, cabBulkX - 0.08, 1.06, -gapHalfZ + 0.05, subwayBrushedSteelMat, geos);
    shearedBolt.rotation.x = 0.42;
    shearedBolt.rotation.z = -0.28;

    // STATIC JAMMED HALFWAY-OPEN SUBWAY CAB DOOR LEAF (twisted off its top roller track & wedged permanently open!)
    const jammedCabDoor = new THREE.Group();
    jammedCabDoor.position.set(cabBulkX + 0.06, 0.03, 0.62);
    jammedCabDoor.rotation.set(0.065, 0.16, 0.075);
    buildWindowedDoorLeafX(
      jammedCabDoor,
      0.075,
      2.22,
      0.92,
      1.52,
      0.48,
      0.66,
      subwayBrushedSteelMat,
      subwayRubberGasketMat,
      doorGlassMat,
      geos,
    );
    // Twisted vertical stainless grab handle & scraped pry gouge marks on the forced door edge
    addBox(jammedCabDoor, 0.09, 0.34, 0.04, -0.04, 1.06, -0.34, bentMetalDarkMat, geos);
    addBox(jammedCabDoor, 0.085, 0.48, 0.03, -0.02, 1.02, -0.44, subwayRubberGasketMat, geos);
    group.add(jammedCabDoor);

    // Colliders on the left & right cab bulkhead piers — leaves the center forced-open gap walkable!
    colliders.push(
      { minX: cabBulkX - 0.1, maxX: cabBulkX + 0.12, minZ: -halfWidth, maxZ: -gapHalfZ + 0.02 },
      { minX: cabBulkX - 0.1, maxX: cabBulkX + 0.18, minZ: gapHalfZ - 0.02, maxZ: halfWidth },
    );

    // 4. DARK 3D CONDUCTOR CAB ROOM BEYOND THE FORCED-OPEN DOORWAY (X = +9.2..+12.5)
    // Forward Dark Subway Windshield (X = +12.5) overlooking the rushing night tracks
    const noseX = halfLength;
    addBox(group, 0.16, 1.06, width, noseX, 0.53, 0, subwayDarkCabMat, geos);
    addBox(group, 0.16, 0.74, width, noseX, height - 0.37, 0, subwayDarkCabMat, geos);
    addBox(group, 0.16, 1.24, 0.22, noseX, 1.66, -halfWidth + 0.11, subwayDarkCabMat, geos);
    addBox(group, 0.16, 1.24, 0.22, noseX, 1.66, halfWidth - 0.11, subwayDarkCabMat, geos);
    addBox(group, 0.14, 1.24, 0.1, noseX, 1.66, 0, subwayRubberGasketMat, geos);
    // Windshield rubber surround & twin static steel wiper blades
    addBox(group, 0.18, 0.055, width - 0.38, noseX - 0.01, 1.08, 0, subwayRubberGasketMat, geos);
    addBox(group, 0.18, 0.055, width - 0.38, noseX - 0.01, 2.24, 0, subwayRubberGasketMat, geos);
    ([-0.55, 0.55] as const).forEach((wz) => {
      const wiper = addBox(group, 0.03, 0.58, 0.025, noseX + 0.05, 1.42, wz, subwayRubberGasketMat, geos);
      wiper.rotation.x = 0.26;
    });

    const wGeo = new THREE.PlaneGeometry(width - 0.38, 1.18);
    geos.push(wGeo);
    const wPane = new THREE.Mesh(wGeo, glassMat);
    wPane.position.set(noseX - 0.02, 1.66, 0);
    wPane.rotation.y = -Math.PI / 2;
    wPane.renderOrder = 2;
    group.add(wPane);

    // Faint twin exterior subway headlight beams cutting into the night tracks ahead
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    mats.push(beamMat);
    const beamGeo = new THREE.ConeGeometry(2.3, 24, 16, 1, true);
    beamGeo.rotateZ(Math.PI / 2);
    geos.push(beamGeo);
    ([-0.82, 0.82] as const).forEach((hz) => {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(noseX + 12.0, 0.52, hz);
      group.add(beam);
    });

    // PHYSICAL 3D TRAIN CONDUCTOR CONTROL CONSOLE BUILT DIRECTLY INTO THE DARK CAB ROOM
    // (Aligned dead-center with the forced-open doorway so you see the glowing 3D gauges & levers from down the corridor!)
    const deskBaseX = 11.75;
    // Heavy riveted/gunmetal lower control cabinet anchored flush to the dark cab floor & front bulkhead
    addBox(group, 1.25, 0.94, 2.7, deskBaseX, 0.47, 0, consoleSteelMat, geos);
    // Horizontal operator control shelf (Y = 0.96)
    addBox(group, 1.32, 0.055, 2.76, deskBaseX - 0.04, 0.96, 0, bentMetalDarkMat, geos);

    // Sloped dark steel upper instrument binnacle housing the 4 physical 3D analog gauges
    const hoodGroup = new THREE.Group();
    hoodGroup.position.set(11.76, 1.16, 0);
    hoodGroup.rotation.z = -0.46; // Slopes ergonomically back toward the windshield, facing down the corridor!
    addBox(hoodGroup, 0.34, 0.52, 2.52, 0, 0, 0, consoleSteelMat, geos);
    group.add(hoodGroup);

    // 4 PHYSICAL 3D RECESSED ANALOG GAUGES (Speedometer, Air Brake PSI, Main Res PSI, Traction Ammeter)
    const gaugeSpecs: { z: number; label: string; unit: string; accent: string; needle: number }[] = [
      { z: -0.74, label: 'SPEED', unit: 'KM/H', accent: '#f59e0b', needle: -0.45 },
      { z: -0.25, label: 'BRAKE', unit: 'PSI', accent: '#ef4444', needle: -1.1 },
      { z: 0.24, label: 'MAIN', unit: 'PSI', accent: '#fbbf24', needle: 0.4 },
      { z: 0.73, label: 'LOAD', unit: 'AMP', accent: '#38bdf8', needle: 0.85 },
    ];
    for (const gs of gaugeSpecs) {
      const dialTex = createCabDialFaceTexture(gs.label, gs.unit, gs.accent, gs.needle, maxAnisotropy);
      texs.push(dialTex);
      const faceMat = new THREE.MeshStandardMaterial({
        map: dialTex,
        emissive: 0xffd7a1,
        emissiveMap: dialTex,
        emissiveIntensity: 0.92,
        roughness: 0.22,
      });
      mats.push(faceMat);

      const gMount = new THREE.Group();
      gMount.position.set(11.55, 1.24, gs.z);
      gMount.rotation.set(0, -Math.PI / 2, 0);
      gMount.rotation.x = -0.46; // Matches the sloped instrument hood facing down the corridor!

      // Cylindrical brass/steel bezel housing + outer ring
      const bezelGeo = new THREE.CylinderGeometry(0.165, 0.175, 0.06, 20);
      bezelGeo.rotateX(Math.PI / 2);
      geos.push(bezelGeo);
      const bezel = new THREE.Mesh(bezelGeo, subwayBrushedSteelMat);
      gMount.add(bezel);

      const rimGeo = new THREE.TorusGeometry(0.162, 0.015, 8, 22);
      geos.push(rimGeo);
      const rim = new THREE.Mesh(rimGeo, brassMat);
      rim.position.z = 0.032;
      gMount.add(rim);

      // Glowing recessed analog dial plate
      const faceGeo = new THREE.CircleGeometry(0.148, 22);
      geos.push(faceGeo);
      const face = new THREE.Mesh(faceGeo, faceMat);
      face.position.z = 0.031;
      gMount.add(face);

      group.add(gMount);
    }

    // Glowing cab annunciator status strip & tactile toggle switch row on the 3D steel panel
    const statusStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 1.6), consoleStatusMat);
    geos.push(statusStrip.geometry);
    statusStrip.position.set(11.68, 1.38, 0);
    group.add(statusStrip);

    // PHYSICAL 3D EMERGENCY BRAKE LEVER (left quadrant, crimson steel handle)
    addBox(group, 0.34, 0.14, 0.14, 11.34, 1.03, -0.42, consoleSteelMat, geos);
    addBox(group, 0.36, 0.025, 0.04, 11.34, 1.1, -0.42, subwayRubberGasketMat, geos);
    const brakeLeverGroup = new THREE.Group();
    brakeLeverGroup.position.set(11.34, 1.05, -0.42);
    addCyl(brakeLeverGroup, 0.02, 0.022, 0.42, 10, 0, 0.21, 0, leverRedMat, geos);
    addCyl(brakeLeverGroup, 0.032, 0.032, 0.2, 10, 0, 0.43, 0, leverRedMat, geos).rotation.x = Math.PI / 2;
    brakeLeverGroup.rotation.z = 0.32;
    group.add(brakeLeverGroup);

    // PHYSICAL 3D THROTTLE / MASTER CONTROLLER LEVER (right quadrant, brushed steel & brass T-grip)
    addBox(group, 0.34, 0.14, 0.16, 11.34, 1.03, 0.42, consoleSteelMat, geos);
    addBox(group, 0.36, 0.025, 0.04, 11.34, 1.1, 0.42, subwayRubberGasketMat, geos);
    const throttleLeverGroup = new THREE.Group();
    throttleLeverGroup.position.set(11.34, 1.05, 0.42);
    addCyl(throttleLeverGroup, 0.018, 0.02, 0.38, 10, 0, 0.19, 0, subwayBrushedSteelMat, geos);
    addCyl(throttleLeverGroup, 0.03, 0.03, 0.18, 10, 0, 0.39, 0, brassMat, geos).rotation.x = Math.PI / 2;
    throttleLeverGroup.rotation.z = -0.34;
    group.add(throttleLeverGroup);

    // PHYSICAL 3D EMERGENCY STOP CODE KEYPAD PANEL RIGHT BETWEEN THE TWO LEVERS (z = 0.0)
    const centerKeypadGroup = new THREE.Group();
    centerKeypadGroup.position.set(11.34, 1.06, 0.0);
    centerKeypadGroup.rotation.z = 0.36; // Angled up toward the conductor's hands
    // Brushed steel housing & brass bezel between brake (-0.42) and throttle (+0.42)
    addBox(centerKeypadGroup, 0.32, 0.07, 0.44, 0, 0, 0, consoleSteelMat, geos);
    addBox(centerKeypadGroup, 0.33, 0.015, 0.45, 0, 0.035, 0, brassMat, geos);
    // Recessed dark glass 3-slot LED readout window
    const kpScreenMat = new THREE.MeshStandardMaterial({
      color: 0x090c10,
      emissive: 0xd97706,
      emissiveIntensity: 0.72,
      roughness: 0.18,
    });
    mats.push(kpScreenMat);
    addBox(centerKeypadGroup, 0.068, 0.018, 0.34, 0.095, 0.042, 0, kpScreenMat, geos);
    // 3x4 tactile metallic keypad buttons
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        const bx = 0.025 - row * 0.042;
        const bz = (col - 1) * 0.072;
        addBox(centerKeypadGroup, 0.026, 0.02, 0.046, bx, 0.046, bz, subwayBrushedSteelMat, geos);
      }
    }
    // Illuminated crimson Emergency Stop engagement bar at the lower edge of the keypad
    const kpStopMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });
    mats.push(kpStopMat);
    addBox(centerKeypadGroup, 0.032, 0.022, 0.24, -0.135, 0.046, 0, kpStopMat, geos);
    group.add(centerKeypadGroup);

    // Console collider so the player can walk right up to X = 10.8 inside the dark cab!
    colliders.push({ minX: 11.05, maxX: 12.5, minZ: -1.45, maxZ: 1.45 });

    finaleRig = {
      brakeLeverGroup,
      throttleLeverGroup,
      consoleStatusMat,
      currentBrakeAngle: 0.32,
    };

    // Add Car 5 Bayer-dithered floor blood drag-smear, darkened side alcoves (Left "10" / Right "5"),
    // and sectioned sparking overhead center-corridor fluorescent fixtures!
    car5HorrorRig = buildCar5EnvironmentalHorrorLayer(
      group,
      halfWidth,
      height,
      geos,
      mats,
      texs,
      maxAnisotropy,
    );
  }

  // =========================================================================
  // 6B. SUBTLE ESCALATING ENVIRONMENTAL DETAILS & CAR 3 BREAKER PANEL
  // (Layers small physical changes cleanly without replacing train textures)
  // =========================================================================
  let anomalyRig: BuiltAnomalyRig | null = null;

  if (carId === 'car_01' || carId === 'car_02') {
    // 1. Subtle shifted table setting (tipped crystal wine glass + displaced silver knife appearing on revisit)
    const tableShiftGroup = new THREE.Group();
    const tx = carId === 'car_01' ? 1.8 : -1.6;
    const tz = carId === 'car_01' ? halfWidth - 0.85 : -halfWidth + 0.85;
    const ty = carId === 'car_01' ? 0.78 : 0.82;
    tableShiftGroup.position.set(tx, ty, tz);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.14,
      metalness: 0.15,
      transparent: true,
      opacity: 0.72,
    });
    const spillMat = new THREE.MeshStandardMaterial({
      color: 0x450a0a,
      roughness: 0.22,
      metalness: 0.08,
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.92,
    });
    mats.push(crystalMat, spillMat, silverMat);

    // Tipped goblet resting on its side on the marble tabletop
    const cupGeo = new THREE.CylinderGeometry(0.036, 0.022, 0.085, 10);
    const stemGeo = new THREE.CylinderGeometry(0.005, 0.006, 0.07, 8);
    const spillGeo = new THREE.CircleGeometry(0.09, 14);
    const knifeGeo = new THREE.BoxGeometry(0.18, 0.006, 0.016);
    geos.push(cupGeo, stemGeo, spillGeo, knifeGeo);

    const goblet = new THREE.Group();
    goblet.position.set(0.08, 0.036, -0.04);
    goblet.rotation.z = Math.PI * 0.47;
    goblet.rotation.y = 0.42;
    const cupMesh = new THREE.Mesh(cupGeo, crystalMat);
    cupMesh.position.y = 0.04;
    const stemMesh = new THREE.Mesh(stemGeo, crystalMat);
    stemMesh.position.y = -0.035;
    goblet.add(cupMesh, stemMesh);
    tableShiftGroup.add(goblet);

    const spill = new THREE.Mesh(spillGeo, spillMat);
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(0.02, 0.004, -0.02);
    tableShiftGroup.add(spill);

    const knife = new THREE.Mesh(knifeGeo, silverMat);
    knife.position.set(-0.12, 0.006, 0.1);
    knife.rotation.y = 0.65;
    tableShiftGroup.add(knife);

    tableShiftGroup.visible = false;
    group.add(tableShiftGroup);

    // 2. Crisp folded white linen napkin resting unexpectedly on an empty velvet booth seat
    const napkinMat = new THREE.MeshStandardMaterial({
      color: 0xf5f0e6,
      roughness: 0.85,
      metalness: 0.02,
    });
    mats.push(napkinMat);
    const napkinGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.018, 3);
    geos.push(napkinGeo);
    const foldedNapkinMesh = new THREE.Mesh(napkinGeo, napkinMat);
    foldedNapkinMesh.position.set(carId === 'car_01' ? -6.05 : -7.15, 0.51, -halfWidth + 0.65);
    foldedNapkinMesh.rotation.y = 0.35;
    foldedNapkinMesh.visible = false;
    group.add(foldedNapkinMesh);

    // 3. Subtle phantom passenger silhouette faintly reflected in dark side window beside an empty booth
    const refCanvas = document.createElement('canvas');
    refCanvas.width = 256;
    refCanvas.height = 256;
    const rctx = refCanvas.getContext('2d')!;
    rctx.clearRect(0, 0, 256, 256);
    const rGrad = rctx.createRadialGradient(128, 92, 8, 128, 118, 98);
    rGrad.addColorStop(0, 'rgba(210, 224, 240, 0.65)');
    rGrad.addColorStop(0.5, 'rgba(145, 165, 190, 0.32)');
    rGrad.addColorStop(1, 'rgba(20, 30, 45, 0.0)');
    rctx.fillStyle = rGrad;
    // Head + tilted shoulders sitting motionless in the window glass
    rctx.beginPath();
    rctx.ellipse(128, 76, 26, 33, -0.06, 0, Math.PI * 2);
    rctx.fill();
    rctx.beginPath();
    rctx.ellipse(128, 178, 68, 78, 0, Math.PI, Math.PI * 2);
    rctx.fill();
    // Two faint pale eye catchlights
    rctx.fillStyle = 'rgba(235, 244, 255, 0.72)';
    rctx.beginPath();
    rctx.arc(118, 74, 2.5, 0, Math.PI * 2);
    rctx.arc(138, 74, 2.5, 0, Math.PI * 2);
    rctx.fill();

    const refTex = new THREE.CanvasTexture(refCanvas);
    refTex.colorSpace = THREE.SRGBColorSpace;
    texs.push(refTex);
    const phantomReflectionMat = new THREE.MeshBasicMaterial({
      map: refTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    mats.push(phantomReflectionMat);
    const refGeo = new THREE.PlaneGeometry(0.95, 0.95);
    geos.push(refGeo);
    const phantomReflectionMesh = new THREE.Mesh(refGeo, phantomReflectionMat);
    phantomReflectionMesh.position.set(carId === 'car_01' ? -2.4 : -4.6, 1.48, -halfWidth + 0.09);
    phantomReflectionMesh.visible = false;
    group.add(phantomReflectionMesh);

    anomalyRig = {
      tableSettingShiftGroup: tableShiftGroup,
      foldedNapkinMesh,
      phantomReflectionMesh,
      phantomReflectionMat,
      breakerLeverGroup: null,
      breakerLedMat: null,
    };
  } else if (carId === 'car_03') {
    // Physical wall-mounted Car 3 Electrical Breaker Panel right beside Note 03
    const panelGroup = new THREE.Group();
    panelGroup.position.set(-8.35, 1.52, halfWidth - 0.1);
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0x262c34,
      roughness: 0.62,
      metalness: 0.76,
    });
    const breakerLedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    });
    const handleRedMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.42,
      metalness: 0.48,
    });
    mats.push(boxMat, breakerLedMat, handleRedMat);

    addBox(panelGroup, 0.48, 0.62, 0.14, 0, 0, 0, boxMat, geos);
    addBox(panelGroup, 0.42, 0.54, 0.02, 0, 0, -0.075, subwayBrushedSteelMat, geos);
    const ledMesh = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), breakerLedMat);
    geos.push(ledMesh.geometry);
    ledMesh.position.set(0.12, 0.18, -0.09);
    panelGroup.add(ledMesh);

    const breakerLeverGroup = new THREE.Group();
    breakerLeverGroup.position.set(-0.08, -0.04, -0.085);
    addBox(breakerLeverGroup, 0.035, 0.18, 0.035, 0, -0.07, -0.04, subwayBrushedSteelMat, geos);
    addBox(breakerLeverGroup, 0.14, 0.036, 0.036, 0, -0.15, -0.06, handleRedMat, geos);
    breakerLeverGroup.rotation.x = 0.52; // Starts thrown DOWN (disconnected)
    panelGroup.add(breakerLeverGroup);

    group.add(panelGroup);
    anomalyRig = {
      tableSettingShiftGroup: null,
      foldedNapkinMesh: null,
      phantomReflectionMesh: null,
      phantomReflectionMat: null,
      breakerLeverGroup,
      breakerLedMat,
    };
  }

  // =========================================================================
  // 7. DIEGETIC INTERACTIVE HOTSPOTS & 3-TIER LOD PROP MARKERS
  // =========================================================================
  spec.hotspots.forEach((hs) => {
    const isCollectedItem =
      hs.kind === 'item' && hs.itemId && collectedInventory.includes(hs.itemId);
    if (isCollectedItem) return;

    const hsGroup = new THREE.Group();
    hsGroup.position.set(hs.position[0], hs.position[1], hs.position[2]);

    // LAYER 1 (CAR 1) PROP REPLACEMENT: Replace all 3 placeholder orbs with grounded/realistic 3D assets
    if (
      carId === 'car_01' &&
      hs.kind === 'item' &&
      (hs.itemId === 'flashlight' ||
        hs.itemId === 'master_key' ||
        hs.itemId === 'conductor_id')
    ) {
      let propGroup: THREE.Group;
      let animationMode: 'grounded' | 'floating_key' = 'grounded';

      if (hs.itemId === 'flashlight') {
        propGroup = buildRealisticFlashlightProp(geos, mats, texs, maxAnisotropy);
      } else if (hs.itemId === 'master_key') {
        propGroup = buildRealisticMasterKeyProp(geos, mats, texs, maxAnisotropy);
        animationMode = 'floating_key';
      } else {
        propGroup = buildConductorIdCardAndLanyardProp(geos, mats, texs, maxAnisotropy);
      }

      hsGroup.add(propGroup);

      // Dedicated raycast proxy volume tightly hugging the prop for crisp gaze/click interaction
      const hitW = hs.itemId === 'conductor_id' ? 0.62 : 0.56;
      const hitH = animationMode === 'floating_key' ? 0.54 : 0.42;
      const hitD = hs.itemId === 'conductor_id' ? 0.56 : 0.54;
      const hitGeo = new THREE.BoxGeometry(hitW, hitH, hitD);
      geos.push(hitGeo);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      mats.push(hitMat);
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.y = animationMode === 'floating_key' ? 0.0 : 0.14;
      hitMesh.userData.hotspotId = hs.id;
      hsGroup.add(hitMesh);

      // Hidden dummy meshes for type compatibility without rendering any placeholder orb or floor ring
      const dummyGeo = new THREE.BufferGeometry();
      geos.push(dummyGeo);
      const dummyMesh = new THREE.Mesh(dummyGeo, hitMat);
      dummyMesh.visible = false;

      group.add(hsGroup);
      hotspots.push({
        def: hs,
        group: hsGroup,
        hitMesh,
        coreMesh: dummyMesh,
        ringMesh: dummyMesh,
        baseY: 0,
        propAnimationMode: animationMode,
        propRoot: propGroup,
      });
      return;
    }

    // CAR 2 INTERACTIVE GRAMOPHONE PLAYER HOTSPOT (Right side of Car 2 — invisible hit proxy over 3D gramophone)
    if (hs.kind === 'gramophone_player') {
      const hitGeo = new THREE.BoxGeometry(0.86, 1.35, 0.86);
      geos.push(hitGeo);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      mats.push(hitMat);
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.y = 0.08;
      hitMesh.userData.hotspotId = hs.id;
      hsGroup.add(hitMesh);

      const dummyGeo = new THREE.BufferGeometry();
      geos.push(dummyGeo);
      const dummyMesh = new THREE.Mesh(dummyGeo, hitMat);
      dummyMesh.visible = false;

      group.add(hsGroup);
      hotspots.push({
        def: hs,
        group: hsGroup,
        hitMesh,
        coreMesh: dummyMesh,
        ringMesh: dummyMesh,
        baseY: 0,
        propAnimationMode: 'grounded',
      });
      return;
    }

    // CAR 2 PROP REPLACEMENTS: Replace orbs with 1 realistic Master Key, 2 clearly visible light-brown leather-bound journals, and a crystal decanter
    if (
      carId === 'car_02' &&
      hs.kind === 'item' &&
      (hs.itemId === 'oil_lamp_c2' ||
        hs.itemId === 'gramophone_note_c2' ||
        hs.itemId === 'bar_ledger_c2' ||
        hs.itemId === 'spirit_decanter_c2')
    ) {
      let propGroup: THREE.Group;
      let animationMode: 'grounded' | 'floating_key' = 'grounded';

      if (hs.itemId === 'oil_lamp_c2') {
        propGroup = buildRealisticMasterKeyProp(geos, mats, texs, maxAnisotropy);
        animationMode = 'floating_key';
      } else if (hs.itemId === 'gramophone_note_c2') {
        propGroup = buildLeatherBoundJournalProp(
          geos,
          mats,
          texs,
          maxAnisotropy,
          'NOTE 02',
        );
      } else if (hs.itemId === 'bar_ledger_c2') {
        propGroup = buildLeatherBoundJournalProp(
          geos,
          mats,
          texs,
          maxAnisotropy,
          'INTERCEPTED',
        );
      } else {
        propGroup = buildCrystalDecanterProp(geos, mats);
      }

      hsGroup.add(propGroup);

      const hitW = 0.64;
      const hitH = animationMode === 'floating_key' ? 0.56 : 0.46;
      const hitD = 0.64;
      const hitGeo = new THREE.BoxGeometry(hitW, hitH, hitD);
      geos.push(hitGeo);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      mats.push(hitMat);
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.y = animationMode === 'floating_key' ? 0.0 : 0.16;
      hitMesh.userData.hotspotId = hs.id;
      hsGroup.add(hitMesh);

      const dummyGeo = new THREE.BufferGeometry();
      geos.push(dummyGeo);
      const dummyMesh = new THREE.Mesh(dummyGeo, hitMat);
      dummyMesh.visible = false;

      group.add(hsGroup);
      hotspots.push({
        def: hs,
        group: hsGroup,
        hitMesh,
        coreMesh: dummyMesh,
        ringMesh: dummyMesh,
        baseY: 0,
        propAnimationMode: animationMode,
        propRoot: propGroup,
      });
      return;
    }

    // CAR 4 SLEEPER MASTER KEY PROP REPLACEMENT: Replace Cabin 02 desk orb with realistic gleaming brass Master Key
    if (hs.kind === 'item' && hs.itemId === 'dining_key_c4') {
      const propGroup = buildRealisticMasterKeyProp(geos, mats, texs, maxAnisotropy);
      hsGroup.add(propGroup);

      const hitGeo = new THREE.BoxGeometry(0.62, 0.56, 0.62);
      geos.push(hitGeo);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      mats.push(hitMat);
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.y = 0.0;
      hitMesh.userData.hotspotId = hs.id;
      hsGroup.add(hitMesh);

      const dummyGeo = new THREE.BufferGeometry();
      geos.push(dummyGeo);
      const dummyMesh = new THREE.Mesh(dummyGeo, hitMat);
      dummyMesh.visible = false;

      group.add(hsGroup);
      hotspots.push({
        def: hs,
        group: hsGroup,
        hitMesh,
        coreMesh: dummyMesh,
        ringMesh: dummyMesh,
        baseY: 0,
        propAnimationMode: 'floating_key',
        propRoot: propGroup,
      });
      return;
    }

    // ALL TRAIN NOTES ACROSS CARS 1–5 (Notes 01–05, Manifest, Boiler, Lounge, Timetable 24, Route Log, Cab Note):
    // Render every single note pickup as a clearly visible light-brown leather-bound journal (zero orbs!)
    if (hs.kind === 'item' && hs.itemId && NOTE_CATALOG[hs.itemId]) {
      const noteEntry = NOTE_CATALOG[hs.itemId];
      const journalGroup = buildLeatherBoundJournalProp(
        geos,
        mats,
        texs,
        maxAnisotropy,
        noteEntry.code,
      );

      // For wall-side placements without furniture beneath them, mount a compact walnut/brass ledge directly underneath
      const needsWallLedge =
        hs.itemId === 'note_03_maintenance' ||
        hs.itemId === 'pressure_gauge_c3' ||
        hs.itemId === 'timetable_card_24' ||
        hs.itemId === 'note_05_final';
      if (needsWallLedge) {
        const ledgeMat = new THREE.MeshStandardMaterial({
          color: 0x3d2415,
          roughness: 0.55,
          metalness: 0.25,
        });
        mats.push(ledgeMat);
        const ledgeGeo = new THREE.BoxGeometry(0.38, 0.024, 0.36);
        geos.push(ledgeGeo);
        const ledge = new THREE.Mesh(ledgeGeo, ledgeMat);
        ledge.position.set(0, -0.012, 0);
        hsGroup.add(ledge);
      }

      hsGroup.add(journalGroup);

      const hitGeo = new THREE.BoxGeometry(0.7, 0.62, 0.7);
      geos.push(hitGeo);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      mats.push(hitMat);
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.y = 0.12;
      hitMesh.userData.hotspotId = hs.id;
      hsGroup.add(hitMesh);

      const dummyGeo = new THREE.BufferGeometry();
      geos.push(dummyGeo);
      const dummyMesh = new THREE.Mesh(dummyGeo, hitMat);
      dummyMesh.visible = false;

      group.add(hsGroup);
      hotspots.push({
        def: hs,
        group: hsGroup,
        hitMesh,
        coreMesh: dummyMesh,
        ringMesh: dummyMesh,
        baseY: 0,
        propAnimationMode: 'grounded',
        propRoot: journalGroup,
      });
      return;
    }

    const itemDef = hs.itemId ? ITEM_CATALOG[hs.itemId] : undefined;
    const colorHex =
      hs.kind === 'valve' || hs.kind === 'breaker_panel'
        ? 0xf97316
        : hs.kind === 'finale_console'
          ? 0xf87171
          : hs.kind === 'cabin_door'
            ? 0xd4af6a
            : hs.kind === 'pillow'
              ? 0xc4b5fd
              : hs.kind === 'item'
                ? itemDef?.tag === 'item_key'
                  ? 0xfbbf24
                  : itemDef?.tag === 'item_tool'
                    ? 0x38bdf8
                    : 0x34d399
                : hs.kind === 'station_door'
                  ? 0x2dd4bf
                  : hs.kind === 'door_front'
                    ? 0x38bdf8
                    : 0xd4af6a;

    const coreMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.85,
      wireframe: hs.kind !== 'item' && hs.kind !== 'finale_console',
      roughness: 0.25,
      metalness: 0.45,
    });
    mats.push(coreMat);

    const markerRadius =
      hs.kind === 'finale_console' ? 0.15 : hs.kind === 'item' ? 0.11 : 0.08;
    const heroGeo = new THREE.OctahedronGeometry(markerRadius, 2);
    const midGeo = new THREE.OctahedronGeometry(markerRadius, 1);
    const bgGeo = new THREE.OctahedronGeometry(markerRadius, 0);
    geos.push(heroGeo, midGeo, bgGeo);

    const coreHero = new THREE.Mesh(heroGeo, coreMat);
    const coreMid = new THREE.Mesh(midGeo, coreMat);
    const coreBg = new THREE.Mesh(bgGeo, coreMat);
    const coreLod = createThreeTierLOD(coreHero, coreMid, coreBg);
    if (hs.kind === 'valve') coreLod.position.y = 0.38;
    // Keep pitch-black horror darkness clean — hide glowing neon wireframe orbs & floor rings on doors/valves/pillows
    coreLod.visible = false;
    lodNodes.push(coreLod);
    hsGroup.add(coreLod);

    const ringGeo = new THREE.RingGeometry(0.14, 0.18, 24);
    geos.push(ringGeo);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    });
    mats.push(ringMat);
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = -hs.position[1] + 0.03;
    ringMesh.visible = false;
    hsGroup.add(ringMesh);

    const hitSize = hs.kind === 'finale_console' ? 1.5 : hs.kind === 'cabin_door' ? 0.85 : 0.95;
    const hitGeo = new THREE.BoxGeometry(hitSize, 1.4, hitSize);
    geos.push(hitGeo);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    mats.push(hitMat);
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.userData.hotspotId = hs.id;
    hsGroup.add(hitMesh);

    group.add(hsGroup);
    hotspots.push({
      def: hs,
      group: hsGroup,
      hitMesh,
      coreMesh: coreHero,
      ringMesh,
      baseY: hs.kind === 'valve' ? 0.38 : 0,
      propAnimationMode: 'grounded',
    });
  });

  return {
    carId,
    group,
    colliders,
    underBerthZones,
    hotspots,
    lodNodes,
    valves,
    cabinDoors,
    finaleRig,
    car5HorrorRig,
    anomalyRig,
    gramophoneRig,
    ceilingLightMats,
    flickerLightMats,
    bellowsSilhouettes,
    frontDoorPanel,
    rearDoorPanel,
    frontDoorIndicatorMat,
    stationSideDoorPanel,
    stationDoorIndicatorMat,
    bellowsSteamPuffs,
    bellowsSteamGroup,
    dispose: () => {
      pbr.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
