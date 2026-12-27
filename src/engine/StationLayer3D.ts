import * as THREE from 'three';
import type { CarHotspotDef, StationCarId, StationPhase } from './gameReducer';
import { buildLeatherBoundJournalProp } from './Car1PropsBuilder';

export interface StationHotspotVisual {
  def: CarHotspotDef;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
}

interface FloorSteamSprite {
  sprite: THREE.Sprite;
  baseX: number;
  baseZ: number;
  phase: number;
  speed: number;
  driftX: number;
  scale: number;
}

function createStoneTileTextures(texSize: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = texSize;
  c.height = texSize;
  const ctx = c.getContext('2d');

  const b = document.createElement('canvas');
  b.width = texSize;
  b.height = texSize;
  const bctx = b.getContext('2d');

  if (ctx && bctx) {
    ctx.fillStyle = '#1b2026';
    ctx.fillRect(0, 0, texSize, texSize);
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, 0, texSize, texSize);

    const cols = 4;
    const rows = 4;
    const tw = texSize / cols;
    const th = texSize / rows;
    const mortar = Math.max(2, Math.floor(texSize / 96));

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (tw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * tw + offset;
        const y = r * th;
        const hash = ((r * 31 + (col + 7) * 17) * 2654435761) >>> 0;
        const tone = 38 + (hash % 18);
        const damp = (hash >>> 8) % 10 > 6 ? -8 : 4;
        ctx.fillStyle = `rgb(${tone + damp}, ${tone + 4 + damp}, ${tone + 9 + damp})`;
        ctx.fillRect(x + mortar, y + mortar, tw - mortar * 2, th - mortar * 2);

        // Subtle mineral speckles & damp puddle sheen
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fillRect(x + mortar + 2, y + mortar + 2, tw - mortar * 2 - 4, 3);

        bctx.fillStyle = `rgb(${180 + (hash % 36)}, ${180 + (hash % 36)}, ${180 + (hash % 36)})`;
        bctx.fillRect(x + mortar, y + mortar, tw - mortar * 2, th - mortar * 2);
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(7, 4.5);
  map.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(7, 4.5);

  return { map, bump };
}

function createStationSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0d1418';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#9db7b2';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.fillStyle = '#dff7ee';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 256, 62);

    ctx.fillStyle = '#7da69c';
    ctx.font = '600 18px monospace';
    ctx.fillText(subtitle, 256, 98);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftSteamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(215, 232, 236, 0.55)');
    g.addColorStop(0.5, 'rgba(170, 198, 206, 0.22)');
    g.addColorStop(1, 'rgba(140, 168, 178, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Additive 3D Station Layer overlaid on the exact same scene matrix outside Car 2 & Car 3's
 * operational starboard front exit door (X = +11.2, Z = +1.85).
 * - Train mesh remains 100% intact underneath/beside it at (0,0,0).
 * - Opens onto a dark void shroud that swiftly resolves into a wet stone-tiled station platform
 *   with flickering fluorescent strips, drifting floor steam, composite 3D payphone booth,
 *   illuminated return doorway, and an eerie closing-door silhouette figure.
 */
export class StationLayer3D {
  public readonly group = new THREE.Group();
  public readonly hotspots: StationHotspotVisual[] = [];

  private platformRoot = new THREE.Group();
  private voidCurtainMat: THREE.MeshBasicMaterial;
  private voidCurtainMesh: THREE.Mesh;

  private signMat: THREE.MeshStandardMaterial;
  private signTexC2: THREE.CanvasTexture;
  private signTexC3: THREE.CanvasTexture;

  private fluorescentMats: THREE.MeshStandardMaterial[] = [];
  private doorwayArcTubeMat: THREE.MeshStandardMaterial;
  private doorwayArcLight: THREE.PointLight;
  private platformLightA: THREE.PointLight;
  private platformLightB: THREE.PointLight;
  private returnBeaconLight: THREE.PointLight;
  private returnThresholdGroup = new THREE.Group();
  private payphoneLedMat: THREE.MeshStandardMaterial;
  private sprintShoesGroup = new THREE.Group();

  private steamSprites: FloorSteamSprite[] = [];
  private silhouetteGroup = new THREE.Group();

  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private texs: THREE.Texture[] = [];

  private activeCarId: StationCarId = 'car_02';
  private sprintShoesCollected = false;
  private simTime = 0;

  constructor(isSoftwareGl: boolean) {
    this.group.visible = false;
    this.group.add(this.platformRoot);

    const texSize = isSoftwareGl ? 256 : 512;
    const stone = createStoneTileTextures(texSize);
    const steamTex = createSoftSteamTexture();
    this.signTexC2 = createStationSignTexture('ASHEN JUNCTION', 'PLATFORM 02 · EMERGENCY LINE');
    this.signTexC3 = createStationSignTexture('CINDER SIDING', 'PLATFORM 03 · BOILER DISPATCH');
    this.texs.push(stone.map, stone.bump, steamTex, this.signTexC2, this.signTexC3);

    const stoneFloorMat = new THREE.MeshStandardMaterial({
      map: stone.map,
      bumpMap: stone.bump,
      bumpScale: 0.032,
      roughness: 0.48,
      metalness: 0.08,
    });
    const concreteWallMat = new THREE.MeshStandardMaterial({
      color: 0x262c32,
      bumpMap: stone.bump,
      bumpScale: 0.02,
      roughness: 0.88,
      metalness: 0.05,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x1d2329,
      roughness: 0.46,
      metalness: 0.72,
    });
    const warningStripeMat = new THREE.MeshStandardMaterial({
      color: 0xd4a438,
      roughness: 0.65,
      metalness: 0.08,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x1a1f25,
      roughness: 0.78,
      metalness: 0.25,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x8d9aa6,
      roughness: 0.28,
      metalness: 0.82,
    });
    const amberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffd782,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    this.payphoneLedMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x34d399,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    this.signMat = new THREE.MeshStandardMaterial({
      map: this.signTexC2,
      emissive: 0x79b8a8,
      emissiveMap: this.signTexC2,
      emissiveIntensity: 0.65,
      roughness: 0.4,
    });
    this.doorwayArcTubeMat = new THREE.MeshStandardMaterial({
      color: 0xe6fff9,
      emissive: 0xa7f3d0,
      emissiveIntensity: 1.85,
      roughness: 0.18,
    });
    this.mats.push(
      stoneFloorMat,
      concreteWallMat,
      ironMat,
      warningStripeMat,
      canopyMat,
      steelMat,
      amberGlowMat,
      this.payphoneLedMat,
      this.signMat,
      this.doorwayArcTubeMat,
    );

    const addBox = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
    ) => {
      const g = new THREE.BoxGeometry(w, h, d);
      this.geos.push(g);
      const m = new THREE.Mesh(g, mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // 1. Wet Stone-Tiled Station Platform Slab (X = +4.4..+18.0, Z = +1.92..+10.2, Y = 0.0)
    // Seamless 0.0m floor flush with the train vestibule so players step straight out!
    addBox(this.platformRoot, 13.6, 0.96, 8.28, 11.2, -0.48, 6.06, stoneFloorMat);
    // Yellow tactile safety edge & iron curb facing the stationary train
    addBox(this.platformRoot, 13.6, 0.025, 0.24, 11.2, 0.014, 2.12, warningStripeMat);
    addBox(this.platformRoot, 13.6, 0.14, 0.08, 11.2, -0.05, 1.92, ironMat);

    // 2. Damp Concrete Back Retaining Wall + Architectural Pilasters (Z = +10.15)
    addBox(this.platformRoot, 13.8, 3.85, 0.24, 11.2, 1.92, 10.15, concreteWallMat);
    for (let px = 5.0; px <= 17.4; px += 3.1) {
      addBox(this.platformRoot, 0.28, 3.85, 0.34, px, 1.92, 9.98, concreteWallMat);
    }

    // Backlit Enamel Station Destination Sign mounted on rear wall facing the train door
    const signGeo = new THREE.PlaneGeometry(3.4, 0.85);
    this.geos.push(signGeo);
    const signMesh = new THREE.Mesh(signGeo, this.signMat);
    signMesh.position.set(11.2, 2.55, 9.96);
    signMesh.rotation.y = Math.PI;
    this.platformRoot.add(signMesh);

    // 3. Cast-Iron Platform Pillars, End Railings & Overhead Station Canopy (Y = 3.65m)
    [5.8, 11.2, 16.6].forEach((cx) => {
      const colGeo = new THREE.CylinderGeometry(0.11, 0.14, 3.6, 10);
      this.geos.push(colGeo);
      const col = new THREE.Mesh(colGeo, ironMat);
      col.position.set(cx, 1.8, 5.2);
      this.platformRoot.add(col);
      // Base plinth & upper capital bracket
      addBox(this.platformRoot, 0.36, 0.24, 0.36, cx, 0.12, 5.2, ironMat);
      addBox(this.platformRoot, 0.34, 0.16, 0.34, cx, 3.52, 5.2, ironMat);
    });

    // Overhead canopy roof & iron girders
    addBox(this.platformRoot, 13.8, 0.18, 8.6, 11.2, 3.74, 6.0, canopyMat);
    addBox(this.platformRoot, 13.8, 0.22, 0.18, 11.2, 3.56, 2.05, ironMat);

    // End safety guardrails framing the platform ends cleanly
    ([4.55, 17.85] as const).forEach((ex) => {
      addBox(this.platformRoot, 0.08, 1.05, 8.0, ex, 0.52, 6.0, ironMat);
      addBox(this.platformRoot, 0.12, 0.08, 8.1, ex, 1.06, 6.0, steelMat);
    });

    // 4. Three Flickering Overhead Fluorescent Light Strips (Y = 3.56m)
    [7.4, 11.2, 15.0].forEach((fx) => {
      const fMat = new THREE.MeshStandardMaterial({
        color: 0xdffef5,
        emissive: 0x9ef7df,
        emissiveIntensity: 1.65,
        roughness: 0.2,
      });
      this.mats.push(fMat);
      this.fluorescentMats.push(fMat);

      // Industrial metal troffer housing + twin glowing fluorescent tubes
      addBox(this.platformRoot, 2.2, 0.07, 0.36, fx, 3.61, 6.2, ironMat);
      addBox(this.platformRoot, 2.05, 0.045, 0.07, fx, 3.55, 6.12, fMat);
      addBox(this.platformRoot, 2.05, 0.045, 0.07, fx, 3.55, 6.28, fMat);
    });

    // Single stark flickering fluorescent/arc fixture right outside the Car 3 doorway edge
    addBox(this.platformRoot, 1.35, 0.08, 0.24, 11.2, 3.16, 3.18, ironMat);
    addBox(this.platformRoot, 1.18, 0.045, 0.07, 11.2, 3.1, 3.18, this.doorwayArcTubeMat);
    this.doorwayArcLight = new THREE.PointLight(0xd4fff2, 2.8, 7.5, 1.65);
    this.doorwayArcLight.position.set(11.2, 2.92, 3.18);
    this.platformRoot.add(this.doorwayArcLight);

    // Dedicated Station Platform PointLights (cold flickering fluorescent + warm return beacon)
    this.platformLightA = new THREE.PointLight(0xb8f5e6, 3.2, 14, 1.35);
    this.platformLightA.position.set(11.2, 3.25, 6.2);
    this.platformRoot.add(this.platformLightA);

    this.platformLightB = new THREE.PointLight(0xa5e6d8, 2.2, 12, 1.4);
    this.platformLightB.position.set(13.8, 2.95, 7.4);
    this.platformRoot.add(this.platformLightB);

    this.returnBeaconLight = new THREE.PointLight(0xffca6b, 2.6, 8.5, 1.45);
    this.returnBeaconLight.position.set(11.2, 2.35, 2.45);
    this.platformRoot.add(this.returnBeaconLight);

    // 5. Return Doorway Threshold Markers (hidden during Car 3 initial doorway peek so no visual clutter/signs!)
    addBox(this.returnThresholdGroup, 1.66, 0.03, 0.32, 11.2, 0.018, 2.38, amberGlowMat);
    addBox(this.returnThresholdGroup, 1.72, 0.14, 0.14, 11.2, 2.48, 2.02, ironMat);
    addBox(this.returnThresholdGroup, 1.48, 0.07, 0.06, 11.2, 2.46, 2.1, amberGlowMat);
    this.platformRoot.add(this.returnThresholdGroup);

    // 5b. Concrete Station Bench + Composite 3D Track-Runner Sprint Shoes Pickup (X = 8.4, Z = 6.4)
    const woodSlatMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c20,
      roughness: 0.78,
      metalness: 0.06,
    });
    const shoeUpperMat = new THREE.MeshStandardMaterial({
      color: 0x9e2a2b,
      roughness: 0.56,
      metalness: 0.08,
    });
    const shoeSoleMat = new THREE.MeshStandardMaterial({
      color: 0xe6dec8,
      roughness: 0.84,
      metalness: 0.02,
    });
    const shoeAccentMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.32,
      metalness: 0.25,
    });
    const journalLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x4b2e1a,
      roughness: 0.72,
      metalness: 0.08,
    });
    const journalPaperMat = new THREE.MeshStandardMaterial({
      color: 0xeadfc2,
      roughness: 0.9,
      metalness: 0.02,
    });
    this.mats.push(
      woodSlatMat,
      shoeUpperMat,
      shoeSoleMat,
      shoeAccentMat,
      journalLeatherMat,
      journalPaperMat,
    );

    // Weathered platform bench for Sprint Shoes (X = 8.4, Z = 6.4)
    addBox(this.platformRoot, 1.75, 0.08, 0.58, 8.4, 0.48, 6.4, woodSlatMat);
    addBox(this.platformRoot, 0.12, 0.46, 0.48, 7.72, 0.23, 6.4, ironMat);
    addBox(this.platformRoot, 0.12, 0.46, 0.48, 9.08, 0.23, 6.4, ironMat);

    // Composite 8-part pair of Sprint Shoes resting flush on top of the bench (Y = 0.52m)
    this.sprintShoesGroup.position.set(8.4, 0.52, 6.4);
    ([-0.14, 0.14] as const).forEach((sx, idx) => {
      const shoe = new THREE.Group();
      shoe.position.set(sx, 0, idx === 0 ? -0.02 : 0.04);
      shoe.rotation.y = idx === 0 ? 0.18 : -0.14;
      // Cushioned white rubber outsole + heel wedge
      addBox(shoe, 0.11, 0.035, 0.29, 0, 0.0175, 0, shoeSoleMat);
      // Crimson canvas/leather runner body + raised ankle collar
      addBox(shoe, 0.1, 0.07, 0.25, 0, 0.068, -0.01, shoeUpperMat);
      addBox(shoe, 0.095, 0.045, 0.11, 0, 0.11, -0.07, shoeUpperMat);
      // Toe cap & twin amber sprint-stripe accents + white laces
      addBox(shoe, 0.095, 0.04, 0.08, 0, 0.055, 0.1, shoeSoleMat);
      addBox(shoe, 0.106, 0.02, 0.13, 0, 0.072, 0.01, shoeAccentMat);
      addBox(shoe, 0.055, 0.015, 0.1, 0, 0.106, 0.03, shoeSoleMat);
      this.sprintShoesGroup.add(shoe);
    });
    this.platformRoot.add(this.sprintShoesGroup);

    // 5c. Weathered Station Writing Table + Open Survival Journal Prop (X = 7.2, Z = 8.35)
    addBox(this.platformRoot, 1.35, 0.07, 0.68, 7.2, 0.84, 8.35, woodSlatMat);
    addBox(this.platformRoot, 0.09, 0.82, 0.56, 6.62, 0.41, 8.35, ironMat);
    addBox(this.platformRoot, 0.09, 0.82, 0.56, 7.78, 0.41, 8.35, ironMat);
    // Light-brown leather-bound Survival Journal resting flush on the station table (no floating orb!)
    const stationJournal = buildLeatherBoundJournalProp(
      this.geos,
      this.mats,
      this.texs,
      4,
      'SURVIVAL LOG',
    );
    stationJournal.position.set(7.2, 0.875, 8.35);
    this.platformRoot.add(stationJournal);
    addBox(this.platformRoot, 0.18, 0.016, 0.016, 7.49, 0.888, 8.28, shoeAccentMat);

    // 6. Composite 8-Part Vintage Railway Payphone Booth (X = +13.6, Z = +8.15, facing -Z!)
    const phoneBooth = new THREE.Group();
    phoneBooth.position.set(13.6, 0, 8.15);
    this.platformRoot.add(phoneBooth);

    // Cast-iron pedestal base + column
    addBox(phoneBooth, 0.68, 0.14, 0.64, 0, 0.07, 0, ironMat);
    addBox(phoneBooth, 0.22, 1.05, 0.22, 0, 0.62, 0.12, ironMat);
    // Acoustic hood shell (sides, back, canopy roof)
    addBox(phoneBooth, 0.78, 1.18, 0.08, 0, 1.65, 0.28, ironMat);
    addBox(phoneBooth, 0.07, 1.18, 0.56, -0.36, 1.65, 0.02, ironMat);
    addBox(phoneBooth, 0.07, 1.18, 0.56, 0.36, 1.65, 0.02, ironMat);
    addBox(phoneBooth, 0.82, 0.08, 0.62, 0, 2.24, 0.02, ironMat);
    // Overhead booth light strip
    addBox(phoneBooth, 0.58, 0.04, 0.16, 0, 2.18, 0.02, amberGlowMat);
    // Steel payphone chassis, keypad faceplate, coin chute & handset
    addBox(phoneBooth, 0.36, 0.52, 0.18, 0, 1.48, 0.14, steelMat);
    addBox(phoneBooth, 0.22, 0.18, 0.04, 0.02, 1.44, 0.04, ironMat); // keypad
    addBox(phoneBooth, 0.12, 0.08, 0.05, 0.02, 1.26, 0.04, ironMat); // coin return chute
    addBox(phoneBooth, 0.07, 0.28, 0.07, -0.13, 1.52, 0.02, ironMat); // handset
    addBox(phoneBooth, 0.05, 0.05, 0.05, 0.12, 1.66, 0.04, this.payphoneLedMat); // ringing status LED

    // 7. Drifting Floor Steam Sprites across the stone tiles
    for (let i = 0; i < 16; i++) {
      const sMat = new THREE.SpriteMaterial({
        map: steamTex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      });
      this.mats.push(sMat);
      const sp = new THREE.Sprite(sMat);
      const bx = 5.8 + (i % 6) * 2.15 + ((i * 17) % 5) * 0.18;
      const bz = 2.8 + Math.floor(i / 6) * 2.4 + ((i * 13) % 4) * 0.28;
      const sc = 1.9 + (i % 4) * 0.55;
      sp.position.set(bx, 0.38 + (i % 3) * 0.18, bz);
      sp.scale.set(sc * 1.4, sc * 0.72, 1);
      this.platformRoot.add(sp);
      this.steamSprites.push({
        sprite: sp,
        baseX: bx,
        baseZ: bz,
        phase: (i * 0.19) % 1,
        speed: 0.08 + (i % 4) * 0.025,
        driftX: (i % 2 === 0 ? 1 : -1) * 0.9,
        scale: sc,
      });
    }

    // 8. Eerie Platform Silhouette Figure (appears right as the doors close for atmospheric horror hook!)
    const silMat = new THREE.MeshBasicMaterial({ color: 0x050709 });
    this.mats.push(silMat);
    const torsoGeo = new THREE.CylinderGeometry(0.18, 0.26, 1.32, 10);
    const headGeo = new THREE.SphereGeometry(0.145, 10, 10);
    const brimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.03, 12);
    const crownGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.14, 10);
    this.geos.push(torsoGeo, headGeo, brimGeo, crownGeo);

    const torso = new THREE.Mesh(torsoGeo, silMat);
    torso.position.set(0, 0.78, 0);
    const head = new THREE.Mesh(headGeo, silMat);
    head.position.set(0, 1.62, 0);
    const brim = new THREE.Mesh(brimGeo, silMat);
    brim.position.set(0, 1.72, 0);
    const crown = new THREE.Mesh(crownGeo, silMat);
    crown.position.set(0, 1.79, 0);
    this.silhouetteGroup.add(torso, head, brim, crown);
    this.silhouetteGroup.position.set(11.2, 0.0, 6.25);
    this.silhouetteGroup.visible = false;
    this.platformRoot.add(this.silhouetteGroup);

    // 9. Brief Dark Void Shroud outside the open doorway (dissolves smoothly into the stone platform!)
    const voidGeo = new THREE.BoxGeometry(10.5, 4.2, 7.6);
    this.geos.push(voidGeo);
    this.voidCurtainMat = new THREE.MeshBasicMaterial({
      color: 0x020305,
      transparent: true,
      opacity: 0.0,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.mats.push(this.voidCurtainMat);
    this.voidCurtainMesh = new THREE.Mesh(voidGeo, this.voidCurtainMat);
    this.voidCurtainMesh.position.set(11.2, 1.85, 5.75);
    this.voidCurtainMesh.renderOrder = 6;
    this.group.add(this.voidCurtainMesh);

    // 10. Interactive Station Hotspots (Payphone Riddle, Sprint Shoes, Survival Journal, Return Doorway)
    this.addHotspot(
      {
        id: 'hs_station_payphone',
        label: 'Platform Emergency Payphone (Riddle)',
        actionHint: 'Double-click or press [E] to Lift Handset',
        position: [13.6, 1.48, 7.82],
        kind: 'station_payphone',
      },
      0x34d399,
    );

    this.addHotspot(
      {
        id: 'hs_station_sprint_shoes',
        label: 'Track-Runner Sprint Shoes (Double Speed · 2×)',
        actionHint: 'Double-click or press [E] to Equip',
        position: [8.4, 0.72, 6.4],
        kind: 'station_sprint_shoes',
      },
      0xf59e0b,
    );

    this.addHotspot(
      {
        id: 'hs_station_journal',
        label: 'Weathered Survival Journal (Editable Notes)',
        actionHint: 'Double-click or press [E] to Open & Write',
        position: [7.2, 1.05, 8.35],
        kind: 'station_journal',
      },
      0x38bdf8,
    );

    this.addHotspot(
      {
        id: 'hs_station_return',
        label: 'Board Train · Close Side Door',
        actionHint: 'Double-click or press [E]',
        position: [11.2, 1.35, 2.42],
        kind: 'station_return',
      },
      0xfbbf24,
    );
  }

  private addHotspot(def: CarHotspotDef, colorHex: number): void {
    const hsGroup = new THREE.Group();
    hsGroup.position.set(def.position[0], def.position[1], def.position[2]);

    const isStationJournal = def.kind === 'station_journal';
    const coreGeo = new THREE.OctahedronGeometry(0.11, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.9,
      wireframe: true,
      roughness: 0.25,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    if (isStationJournal) coreMesh.visible = false;
    hsGroup.add(coreMesh);

    const ringGeo = new THREE.RingGeometry(0.15, 0.2, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = -def.position[1] + 0.04;
    if (isStationJournal) ringMesh.visible = false;
    hsGroup.add(ringMesh);

    const hitGeo = new THREE.BoxGeometry(1.15, 1.6, 1.15);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.userData.hotspotId = def.id;
    hsGroup.add(hitMesh);

    this.geos.push(coreGeo, ringGeo, hitGeo);
    this.mats.push(coreMat, ringMat, hitMat);
    this.platformRoot.add(hsGroup);
    this.hotspots.push({ def, group: hsGroup, hitMesh, coreMesh, ringMesh });
  }

  public configureForCar(
    carId: StationCarId,
    payphoneSolved: boolean,
    sprintShoesCollected = false,
  ): void {
    this.activeCarId = carId;
    this.sprintShoesCollected = sprintShoesCollected;
    const tex = carId === 'car_02' ? this.signTexC2 : this.signTexC3;
    this.signMat.map = tex;
    this.signMat.emissiveMap = tex;
    this.signMat.needsUpdate = true;

    this.sprintShoesGroup.visible = !sprintShoesCollected;

    const ledHex = payphoneSolved ? 0x64748b : 0x34d399;
    this.payphoneLedMat.color.setHex(ledHex);
    this.payphoneLedMat.emissive.setHex(ledHex);
    this.payphoneLedMat.emissiveIntensity = payphoneSolved ? 0.35 : 1.6;
  }

  public setSprintShoesCollected(collected: boolean): void {
    this.sprintShoesCollected = collected;
    this.sprintShoesGroup.visible = !collected;
  }

  /**
   * Updates darkness + single flickering arc light doorway peek (before stepping out of Car 3),
   * full additive Station Platform reveal upon stepping out, flickering fluorescent tubes,
   * drifting floor steam, and closing-door silhouette figure.
   */
  public update(
    dt: number,
    phase: StationPhase,
    phaseProgress: number,
    payphoneSolved: boolean,
    playerOnPlatform = true,
  ): void {
    this.simTime += dt;

    if (phase === 'closed') {
      this.group.visible = false;
      this.silhouetteGroup.visible = false;
      return;
    }

    this.group.visible = true;

    const car3DoorwayPeek =
      this.activeCarId === 'car_03' && phase !== 'closing' && !playerOnPlatform;

    // 1. Darkness-to-Platform Reveal Curve:
    // On Car 3 before stepping out: keep surrounding darkness stark with a single flickering
    // fluorescent/arc light illuminating the concrete platform edge right outside the open door.
    let voidAlpha = 0;
    let platformVis = true;
    if (car3DoorwayPeek) {
      voidAlpha = phase === 'opening' ? 0.82 - phaseProgress * 0.18 : 0.64;
      platformVis = true;
    } else if (phase === 'opening') {
      if (phaseProgress < 0.38) {
        voidAlpha = 0.96;
        platformVis = false;
      } else {
        const resolveT = (phaseProgress - 0.38) / 0.62;
        voidAlpha = (1 - resolveT) * 0.96;
        platformVis = true;
      }
    } else if (phase === 'closing') {
      voidAlpha = Math.max(0, (phaseProgress - 0.55) / 0.45) * 0.92;
      platformVis = phaseProgress < 0.96;
    }

    this.platformRoot.visible = platformVis;
    this.voidCurtainMesh.visible = voidAlpha > 0.02;
    this.voidCurtainMat.opacity = voidAlpha;
    this.returnThresholdGroup.visible = !car3DoorwayPeek;

    // Silhouette figure stands beneath the flickering center fluorescent right as the doors close
    this.silhouetteGroup.visible = phase === 'closing' && phaseProgress < 0.92;
    if (this.silhouetteGroup.visible) {
      this.silhouetteGroup.position.z = 6.25 - phaseProgress * 0.65;
    }

    // 2. Deterministic Horror Fluorescent & Arc Ballast Flicker
    const t = this.simTime;
    const baseHum = 0.86 + 0.14 * Math.sin(t * 27.0);
    const harshDip =
      Math.sin(t * 7.3) * Math.sin(t * 19.1) > 0.78 ? 0.22 : 1.0;
    const arcPulse =
      Math.sin(t * 11.4) * Math.cos(t * 29.7) > 0.72 ? 0.14 : baseHum;
    const coldFlicker = baseHum * harshDip;
    const revealBoost = phase === 'opening' ? Math.max(0.2, phaseProgress) : 1.0;
    const fullPlatformLightScale = car3DoorwayPeek ? 0.08 : 1.0;

    // Single flickering fluorescent/arc light right outside the open doorway edge
    this.doorwayArcTubeMat.emissiveIntensity = 1.95 * arcPulse * revealBoost;
    this.doorwayArcLight.intensity =
      (car3DoorwayPeek ? 3.4 : 2.1) * arcPulse * revealBoost;

    this.fluorescentMats.forEach((m, idx) => {
      const tubeDip =
        idx === 1 && Math.sin(t * 13.7 + 1.2) > 0.84 ? 0.18 : coldFlicker;
      m.emissiveIntensity = 1.65 * tubeDip * revealBoost * fullPlatformLightScale;
    });
    this.platformLightA.intensity =
      3.2 * coldFlicker * revealBoost * fullPlatformLightScale;
    this.platformLightB.intensity =
      2.1 * baseHum * revealBoost * fullPlatformLightScale;
    this.returnBeaconLight.intensity = car3DoorwayPeek
      ? 0.0
      : (2.4 + 0.35 * Math.sin(t * 3.1)) * revealBoost;

    // 3. Drifting Floor Steam Sprites
    for (const st of this.steamSprites) {
      st.phase = (st.phase + dt * st.speed) % 1;
      const wave = Math.sin(st.phase * Math.PI * 2);
      st.sprite.position.x = st.baseX + wave * st.driftX;
      st.sprite.position.y = 0.34 + (0.5 + 0.5 * Math.cos(st.phase * Math.PI * 2)) * 0.28;
      st.sprite.material.opacity = (0.2 + 0.14 * (0.5 + 0.5 * wave)) * revealBoost;
    }

    // 4. Hotspot markers (suppress all doorway/return UI hotspots while peeking from inside Car 3!)
    const showHotspots = phase === 'active' && (this.activeCarId !== 'car_03' || playerOnPlatform);
    for (const hs of this.hotspots) {
      const isCollectedShoes =
        hs.def.kind === 'station_sprint_shoes' && this.sprintShoesCollected;
      hs.group.visible = showHotspots && !isCollectedShoes;
      if (hs.group.visible) {
        hs.coreMesh.rotation.y += dt * 1.5;
        hs.ringMesh.rotation.z -= dt * 1.0;
      }
    }

    // Pulse payphone status LED when unsolved
    if (!payphoneSolved) {
      const blink = Math.sin(t * 6.0) > 0 ? 1.8 : 0.45;
      this.payphoneLedMat.emissiveIntensity = blink;
    } else {
      this.payphoneLedMat.emissiveIntensity = 0.3;
    }
  }

  public dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
    this.texs.forEach((t) => t.dispose());
  }
}
