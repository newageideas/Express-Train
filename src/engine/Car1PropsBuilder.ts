import * as THREE from 'three';

/**
 * Soft radial contact shadow decal to ground tabletop/counter props cleanly
 * with zero Z-fighting against polished marble surfaces.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(8, 10, 14, 0.56)');
  grad.addColorStop(0.55, 'rgba(8, 10, 14, 0.24)');
  grad.addColorStop(1, 'rgba(8, 10, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural diamond-knurled anodized metal grip texture for the flashlight barrel.
 */
function createKnurledMetalTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  aCtx.fillStyle = '#252b34';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);

  const step = 16;
  for (let y = -size; y < size * 2; y += step) {
    aCtx.strokeStyle = 'rgba(14, 17, 22, 0.72)';
    aCtx.lineWidth = 3;
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y + size);
    aCtx.moveTo(0, y + size);
    aCtx.lineTo(size, y);
    aCtx.stroke();

    aCtx.strokeStyle = 'rgba(130, 144, 162, 0.22)';
    aCtx.lineWidth = 1;
    aCtx.beginPath();
    aCtx.moveTo(0, y + 2);
    aCtx.lineTo(size, y + size + 2);
    aCtx.stroke();

    bCtx.strokeStyle = '#181818';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y + size);
    bCtx.moveTo(0, y + size);
    bCtx.lineTo(size, y);
    bCtx.stroke();

    bCtx.strokeStyle = '#e2e2e2';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(0, y + step * 0.5);
    bCtx.lineTo(size, y + size + step * 0.5);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Procedural high-resolution Train Conductor / Operator laminated ID card texture.
 */
function createConductorIdCardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Aged off-white PVC laminate card base
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, '#eeece4');
  bgGrad.addColorStop(0.55, '#e5e2d8');
  bgGrad.addColorStop(1, '#d8d4c8');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal railway security guilloche micro-lines
  ctx.strokeStyle = 'rgba(28, 45, 72, 0.065)';
  ctx.lineWidth = 1;
  for (let y = 76; y < h - 18; y += 7) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    for (let x = 16; x <= w - 16; x += 24) {
      ctx.lineTo(x, y + Math.sin(x * 0.045) * 1.8);
    }
    ctx.stroke();
  }

  // Top navy rail authority header bar
  ctx.fillStyle = '#152238';
  ctx.fillRect(0, 0, w, 66);

  // Thin brushed-gold trim pinstripe under header
  ctx.fillStyle = '#c8a24a';
  ctx.fillRect(0, 66, w, 5);

  // Lanyard slot cutout graphic at top-center
  ctx.fillStyle = '#090d14';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 28, 10, 56, 11, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 188, 122, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header typography
  ctx.fillStyle = '#f1efe8';
  ctx.font = '700 18px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NIGHTLINE RAIL AUTHORITY', w / 2, 46);
  ctx.fillStyle = '#d4b46a';
  ctx.font = '600 10px ui-monospace, monospace';
  ctx.fillText('OFFICIAL CREW CREDENTIAL · LINE 05', w / 2, 60);

  // Portrait photo placeholder frame (left)
  const px = 26;
  const py = 90;
  const pw = 128;
  const ph = 158;
  const photoGrad = ctx.createLinearGradient(px, py, px, py + ph);
  photoGrad.addColorStop(0, '#c8cfd6');
  photoGrad.addColorStop(1, '#8e98a4');
  ctx.fillStyle = photoGrad;
  ctx.fillRect(px, py, pw, ph);

  // Subtle realistic monochrome conductor silhouette inside portrait box
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();

  // Shoulders & uniform coat
  ctx.fillStyle = '#1e2736';
  ctx.beginPath();
  ctx.ellipse(px + pw * 0.5, py + ph + 10, 54, 48, 0, Math.PI, 0, false);
  ctx.fill();

  // White shirt collar V & dark tie
  ctx.fillStyle = '#dfe4ea';
  ctx.beginPath();
  ctx.moveTo(px + pw * 0.5 - 14, py + ph - 36);
  ctx.lineTo(px + pw * 0.5, py + ph - 12);
  ctx.lineTo(px + pw * 0.5 + 14, py + ph - 36);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.fillRect(px + pw * 0.5 - 3, py + ph - 32, 6, 28);

  // Neck & head
  ctx.fillStyle = '#475161';
  ctx.fillRect(px + pw * 0.5 - 10, py + 94, 20, 24);
  ctx.beginPath();
  ctx.ellipse(px + pw * 0.5, py + 72, 23, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Peaked train conductor cap + gold cap badge
  ctx.fillStyle = '#182233';
  ctx.beginPath();
  ctx.moveTo(px + pw * 0.5 - 28, py + 52);
  ctx.quadraticCurveTo(px + pw * 0.5, py + 30, px + pw * 0.5 + 28, py + 52);
  ctx.lineTo(px + pw * 0.5 + 24, py + 60);
  ctx.lineTo(px + pw * 0.5 - 24, py + 60);
  ctx.closePath();
  ctx.fill();
  // Cap visor brim
  ctx.fillStyle = '#0d131d';
  ctx.beginPath();
  ctx.ellipse(px + pw * 0.5, py + 59, 25, 5, 0, 0, Math.PI);
  ctx.fill();
  // Small brass cap emblem
  ctx.fillStyle = '#c8a24a';
  ctx.fillRect(px + pw * 0.5 - 5, py + 47, 10, 5);
  ctx.restore();

  // Crisp photo border
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);

  // Right-hand credential typography
  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '700 11px ui-monospace, monospace';
  ctx.fillText('ROLE / CLASSIFICATION', 176, 106);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 24px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('Train Conductor', 176, 134);

  ctx.fillStyle = '#1e3a5f';
  ctx.font = '700 17px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('Operator · Senior Consist', 176, 158);

  // Divider rule
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(176, 170, 308, 1.5);

  // Key-value metadata fields
  ctx.font = '600 13px ui-monospace, monospace';
  ctx.fillStyle = '#475569';
  ctx.fillText('BADGE ID:', 176, 195);
  ctx.fillStyle = '#0f172a';
  ctx.fillText('COND-0419-A', 268, 195);

  ctx.fillStyle = '#475569';
  ctx.fillText('ACCESS:', 176, 217);
  ctx.fillStyle = '#0f172a';
  ctx.fillText('CARS 01–05 / CAB', 268, 217);

  ctx.fillStyle = '#475569';
  ctx.fillText('STATUS:', 176, 239);
  ctx.fillStyle = '#92400e';
  ctx.fillText('ON DUTY · NIGHT SHIFT', 268, 239);

  // Bottom barcode strip & subtle verification box
  ctx.fillStyle = '#1e293b';
  let bx = 176;
  const pattern = [3, 2, 1, 4, 2, 1, 3, 1, 2, 4, 1, 2, 3, 2, 1, 3, 2, 4, 1, 2, 2, 3, 1, 2, 4, 1, 3, 2, 1, 2, 3, 1, 2, 3];
  for (let i = 0; i < pattern.length && bx < w - 30; i++) {
    const bw = pattern[i] * 2;
    if (i % 2 === 0) {
      ctx.fillRect(bx, 260, bw, 36);
    }
    bx += bw + 2;
  }

  // Small signature line under photo
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(32, 282);
  ctx.bezierCurveTo(54, 264, 68, 294, 92, 272);
  ctx.bezierCurveTo(106, 262, 120, 288, 146, 276);
  ctx.stroke();
  ctx.fillStyle = '#64748b';
  ctx.font = '600 9px ui-monospace, monospace';
  ctx.fillText('AUTHORIZED SIGNATURE', 32, 298);

  // Subtle perimeter border & wear vignette
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Procedural herringbone / diagonal twill woven fabric texture for the lanyard strap.
 */
function createWovenLanyardTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  aCtx.fillStyle = '#1d293d';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // Tight diagonal twill weave threads
  const step = 8;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const diag = ((x + y) / step) % 4;
      const isWarp = diag < 2;
      aCtx.fillStyle = isWarp ? '#2c3d59' : '#141d2c';
      aCtx.fillRect(x, y, step - 1, step - 1);

      bCtx.fillStyle = isWarp ? '#c4c4c4' : '#3a3a3a';
      bCtx.fillRect(x, y, step - 1, step - 1);
    }
  }

  // Subtle woven stitched selvedge edges along top and bottom of ribbon UV
  aCtx.fillStyle = 'rgba(202, 166, 90, 0.28)';
  aCtx.fillRect(0, 8, size, 3);
  aCtx.fillRect(0, size - 11, size, 3);

  const map = new THREE.CanvasTexture(aCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(22, 1);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(22, 1);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * ORB 1 REPLACEMENT: Detailed Metallic Flashlight (Grounded on Car 1 Marble Table)
 * - Brushed steel & dark anodized knurled aluminum body
 * - Subtle yellow metallic specular accent ring (NO full emissive washout)
 * - Recessed chrome reflector, clear optical lens, tactile rubber switch, anti-roll collar
 * - Analytically tilted so both tailcap & flared head rim rest flush on Y = 0 (tabletop)
 */
export function buildRealisticFlashlightProp(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  texs: THREE.Texture[],
  maxAnisotropy: number,
): THREE.Group {
  const root = new THREE.Group();
  root.rotation.y = 0.62;

  const knurl = createKnurledMetalTextures(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  texs.push(knurl.map, knurl.bumpMap, shadowTex);

  const darkAnodizedMat = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    map: knurl.map,
    bumpMap: knurl.bumpMap,
    bumpScale: 0.004,
    roughness: 0.36,
    metalness: 0.84,
  });
  const brushedSteelMat = new THREE.MeshPhysicalMaterial({
    color: 0xa6b0bc,
    roughness: 0.22,
    metalness: 0.92,
    clearcoat: 0.22,
    clearcoatRoughness: 0.28,
  });
  const gunmetalCollarMat = new THREE.MeshStandardMaterial({
    color: 0x353d49,
    roughness: 0.28,
    metalness: 0.88,
  });
  // Subtle yellow metallic accent collar that catches warm scene light & glistens (NOT full emissive)
  const yellowAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0xeab308,
    roughness: 0.18,
    metalness: 0.62,
    clearcoat: 0.78,
    clearcoatRoughness: 0.14,
  });
  const chromeReflectorMat = new THREE.MeshStandardMaterial({
    color: 0xeef2f6,
    roughness: 0.08,
    metalness: 0.98,
  });
  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.36,
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const rubberSwitchMat = new THREE.MeshStandardMaterial({
    color: 0x13161b,
    roughness: 0.86,
    metalness: 0.04,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  mats.push(
    darkAnodizedMat,
    brushedSteelMat,
    gunmetalCollarMat,
    yellowAccentMat,
    chromeReflectorMat,
    lensGlassMat,
    rubberSwitchMat,
    shadowMat,
  );

  // Soft contact shadow decal directly beneath flashlight on marble surface
  const shadowGeo = new THREE.PlaneGeometry(0.30, 0.10);
  geos.push(shadowGeo);
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.set(0.0, 0.0012, 0.0);
  root.add(shadowMesh);

  // Flashlight body sub-group tilted so both tailcap (r=0.0195 at x=-0.105) and head rim (r=0.0285 at x=+0.095) touch Y=0
  const rTail = 0.0195;
  const rHead = 0.0285;
  const tiltRad = Math.atan2(rHead - rTail, 0.20);
  const centerY = rTail + (rHead - rTail) * (0.105 / 0.20);

  const body = new THREE.Group();
  body.position.set(0, centerY, 0);
  body.rotation.z = tiltRad;
  root.add(body);

  const addAxialCyl = (
    rTop: number,
    rBot: number,
    len: number,
    segs: number,
    x: number,
    mat: THREE.Material,
  ) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, len, segs);
    g.rotateZ(-Math.PI / 2);
    geos.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.x = x;
    body.add(m);
    return m;
  };

  // 1. Machined brushed-steel tailcap & lanyard lug
  addAxialCyl(rTail, rTail * 0.94, 0.026, 20, -0.105, brushedSteelMat);
  addAxialCyl(0.014, 0.016, 0.006, 16, -0.120, gunmetalCollarMat);
  const tailRingGeo = new THREE.TorusGeometry(0.008, 0.0018, 8, 16);
  geos.push(tailRingGeo);
  const tailRing = new THREE.Mesh(tailRingGeo, brushedSteelMat);
  tailRing.position.set(-0.125, 0, 0);
  body.add(tailRing);

  // 2. Thin secondary yellow specular accent ring near tailcap
  addAxialCyl(0.0202, 0.0202, 0.005, 24, -0.089, yellowAccentMat);

  // 3. Knurled matte dark anodized barrel
  addAxialCyl(0.0188, 0.0188, 0.124, 24, -0.024, darkAnodizedMat);

  // 4. Tactile switch collar + rubber thumb switch on top
  addAxialCyl(0.0215, 0.0195, 0.026, 20, 0.048, gunmetalCollarMat);
  const switchBezelGeo = new THREE.CylinderGeometry(0.0078, 0.009, 0.0045, 14);
  const switchBtnGeo = new THREE.CylinderGeometry(0.0058, 0.0062, 0.0055, 14);
  geos.push(switchBezelGeo, switchBtnGeo);
  const switchBezel = new THREE.Mesh(switchBezelGeo, brushedSteelMat);
  switchBezel.position.set(0.047, 0.0215, 0);
  body.add(switchBezel);
  const switchBtn = new THREE.Mesh(switchBtnGeo, rubberSwitchMat);
  switchBtn.position.set(0.047, 0.0235, 0);
  body.add(switchBtn);

  // 5. Primary glistening yellow metallic collar band between switch collar & head flare
  addAxialCyl(0.0232, 0.0222, 0.014, 28, 0.066, yellowAccentMat);

  // 6. Anti-roll octagonal collar & tapered head flare
  addAxialCyl(0.0282, 0.0234, 0.022, 8, 0.082, gunmetalCollarMat);
  addAxialCyl(rHead, rHead, 0.028, 24, 0.104, darkAnodizedMat);

  // 7. Brushed steel crenulated front crown bezel
  const bezelGeo = new THREE.TorusGeometry(0.0266, 0.0028, 10, 28);
  bezelGeo.rotateY(Math.PI / 2);
  geos.push(bezelGeo);
  const bezel = new THREE.Mesh(bezelGeo, brushedSteelMat);
  bezel.position.x = 0.118;
  body.add(bezel);

  // 8. Recessed polished chrome reflector dish, LED emitter core, and clear optical lens
  const reflGeo = new THREE.CylinderGeometry(0.0245, 0.008, 0.020, 24, 1, true);
  reflGeo.rotateZ(-Math.PI / 2);
  geos.push(reflGeo);
  const reflMatBack = chromeReflectorMat.clone();
  reflMatBack.side = THREE.DoubleSide;
  mats.push(reflMatBack);
  const refl = new THREE.Mesh(reflGeo, reflMatBack);
  refl.position.x = 0.107;
  body.add(refl);

  const diodeGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 12);
  diodeGeo.rotateZ(-Math.PI / 2);
  geos.push(diodeGeo);
  const diode = new THREE.Mesh(diodeGeo, yellowAccentMat);
  diode.position.x = 0.098;
  body.add(diode);

  const lensGeo = new THREE.CircleGeometry(0.0252, 24);
  lensGeo.rotateY(Math.PI / 2);
  geos.push(lensGeo);
  const lens = new THREE.Mesh(lensGeo, lensGlassMat);
  lens.position.x = 0.1165;
  body.add(lens);

  return root;
}

/**
 * ORB 2 REPLACEMENT: Detailed Realistic Mechanical Master Key (Suspended at Orb 2's exact coords)
 * - Ornate yet grounded machined railway master key bow with punched key-ring hole
 * - Turned stepped shoulder collar, cylindrical spine, milled longitudinal keyway flute
 * - Asymmetric 5-pin mechanical bitting/teeth with chamfered cuts & beveled insertion tip
 * - Brushed antique brass & machined steel finish (zero cartoon/emissive washout)
 */
export function buildRealisticMasterKeyProp(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  _texs: THREE.Texture[],
  _maxAnisotropy: number,
): THREE.Group {
  const root = new THREE.Group();

  const antiqueBrassMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9a654,
    roughness: 0.24,
    metalness: 0.91,
    clearcoat: 0.26,
    clearcoatRoughness: 0.25,
  });
  const machinedSteelMat = new THREE.MeshPhysicalMaterial({
    color: 0xb7bdc6,
    roughness: 0.20,
    metalness: 0.94,
    clearcoat: 0.18,
    clearcoatRoughness: 0.24,
  });
  const darkRecessBrassMat = new THREE.MeshStandardMaterial({
    color: 0x6f592c,
    roughness: 0.42,
    metalness: 0.84,
  });
  mats.push(antiqueBrassMat, machinedSteelMat, darkRecessBrassMat);

  // Tilt slightly off vertical so the ornate bow + asymmetric bitting silhouette reads cleanly from eye level
  const keyBody = new THREE.Group();
  keyBody.rotation.z = 0.22;
  root.add(keyBody);

  // 1. Machined mechanical bow (rounded-faceted railway master key head with punched eyelet hole)
  const bowShape = new THREE.Shape();
  bowShape.moveTo(-0.014, 0.018);
  bowShape.lineTo(-0.036, 0.030);
  bowShape.quadraticCurveTo(-0.048, 0.044, -0.044, 0.068);
  bowShape.quadraticCurveTo(-0.038, 0.094, -0.016, 0.104);
  bowShape.lineTo(0.016, 0.104);
  bowShape.quadraticCurveTo(0.038, 0.094, 0.044, 0.068);
  bowShape.quadraticCurveTo(0.048, 0.044, 0.036, 0.030);
  bowShape.lineTo(0.014, 0.018);
  bowShape.closePath();

  // Punched oval key-ring eyelet hole near top of bow
  const holePath = new THREE.Path();
  holePath.absellipse(0, 0.078, 0.015, 0.010, 0, Math.PI * 2, false, 0);
  bowShape.holes.push(holePath);

  const bowGeo = new THREE.ExtrudeGeometry(bowShape, {
    depth: 0.0085,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.0018,
    bevelSegments: 3,
    curveSegments: 18,
  });
  bowGeo.translate(0, 0, -0.00425);
  geos.push(bowGeo);
  const bowMesh = new THREE.Mesh(bowGeo, antiqueBrassMat);
  keyBody.add(bowMesh);

  // Subtle recessed mechanical grip medallion on both faces of the bow
  const medallionGeo = new THREE.CylinderGeometry(0.015, 0.016, 0.0138, 18);
  medallionGeo.rotateX(Math.PI / 2);
  geos.push(medallionGeo);
  const medallion = new THREE.Mesh(medallionGeo, darkRecessBrassMat);
  medallion.position.set(0, 0.045, 0);
  keyBody.add(medallion);

  const rivetGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.0152, 14);
  rivetGeo.rotateX(Math.PI / 2);
  geos.push(rivetGeo);
  const rivet = new THREE.Mesh(rivetGeo, machinedSteelMat);
  rivet.position.set(0, 0.045, 0);
  keyBody.add(rivet);

  // 2. Stepped turned collar & mechanical shoulder stop
  const collar1Geo = new THREE.CylinderGeometry(0.0145, 0.0155, 0.010, 18);
  const collar2Geo = new THREE.CylinderGeometry(0.0112, 0.0112, 0.014, 18);
  const shoulderStopGeo = new THREE.BoxGeometry(0.026, 0.008, 0.011);
  geos.push(collar1Geo, collar2Geo, shoulderStopGeo);

  const collar1 = new THREE.Mesh(collar1Geo, antiqueBrassMat);
  collar1.position.set(0, 0.016, 0);
  keyBody.add(collar1);

  const collar2 = new THREE.Mesh(collar2Geo, darkRecessBrassMat);
  collar2.position.set(0, 0.006, 0);
  keyBody.add(collar2);

  const shoulderStop = new THREE.Mesh(shoulderStopGeo, antiqueBrassMat);
  shoulderStop.position.set(0.004, -0.003, 0);
  keyBody.add(shoulderStop);

  // 3. Turned cylindrical upper shaft spine + milled longitudinal keyway flute
  const spineGeo = new THREE.CylinderGeometry(0.0056, 0.0052, 0.126, 16);
  geos.push(spineGeo);
  const spine = new THREE.Mesh(spineGeo, machinedSteelMat);
  spine.position.set(-0.006, -0.068, 0);
  keyBody.add(spine);

  // Recessed longitudinal warding grooves along both faces of the blade
  const fluteGeo = new THREE.BoxGeometry(0.0055, 0.114, 0.0074);
  geos.push(fluteGeo);
  const flute = new THREE.Mesh(fluteGeo, darkRecessBrassMat);
  flute.position.set(0.001, -0.068, 0);
  keyBody.add(flute);

  // 4. Realistic Asymmetric 5-Pin Mechanical Bitting / Teeth (ExtrudeGeometry)
  const bladeShape = new THREE.Shape();
  // Spine back edge (left side at x = -0.006) down to beveled tip (y = -0.132)
  bladeShape.moveTo(-0.006, -0.006);
  bladeShape.lineTo(-0.006, -0.128);
  // Angled insertion nose tip
  bladeShape.lineTo(0.004, -0.134);
  bladeShape.lineTo(0.015, -0.124);
  // Cut 5 (medium-shallow)
  bladeShape.lineTo(0.019, -0.118);
  bladeShape.lineTo(0.011, -0.109);
  bladeShape.lineTo(0.011, -0.104);
  // Peak 4
  bladeShape.lineTo(0.022, -0.095);
  // Cut 4 (deep tumbler valley)
  bladeShape.lineTo(0.006, -0.084);
  bladeShape.lineTo(0.006, -0.078);
  // Peak 3
  bladeShape.lineTo(0.020, -0.069);
  // Cut 3 (medium valley)
  bladeShape.lineTo(0.012, -0.060);
  bladeShape.lineTo(0.012, -0.055);
  // Peak 2
  bladeShape.lineTo(0.023, -0.046);
  // Cut 2 (shallow valley)
  bladeShape.lineTo(0.015, -0.037);
  bladeShape.lineTo(0.015, -0.032);
  // Peak 1
  bladeShape.lineTo(0.021, -0.024);
  // Cut 1 (deep shoulder cut)
  bladeShape.lineTo(0.008, -0.015);
  bladeShape.lineTo(0.016, -0.006);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.0052,
    bevelEnabled: true,
    bevelThickness: 0.0012,
    bevelSize: 0.001,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.0026);
  geos.push(bladeGeo);
  const bladeMesh = new THREE.Mesh(bladeGeo, antiqueBrassMat);
  keyBody.add(bladeMesh);

  return root;
}

/**
 * ORB 3 REPLACEMENT: Train Conductor ID Card & Woven Fabric Lanyard (Grounded on Car 1 Counter)
 * - Laminated PVC badge with CanvasTexture ("Train Conductor / Operator", portrait, ID, barcode)
 * - Brushed stainless alligator/swivel badge clip & jump ring
 * - Draped flat woven twill fabric-textured lanyard strap resting naturally on Y = 0 (countertop)
 */
export function buildConductorIdCardAndLanyardProp(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  texs: THREE.Texture[],
  maxAnisotropy: number,
): THREE.Group {
  const root = new THREE.Group();

  const cardTex = createConductorIdCardTexture(maxAnisotropy);
  const lanyardTex = createWovenLanyardTextures(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  texs.push(cardTex, lanyardTex.map, lanyardTex.bumpMap, shadowTex);

  const cardFrontMat = new THREE.MeshPhysicalMaterial({
    map: cardTex,
    roughness: 0.22,
    metalness: 0.04,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
  });
  const cardBackMat = new THREE.MeshStandardMaterial({
    color: 0xd8d5cc,
    roughness: 0.34,
    metalness: 0.04,
  });
  const cardEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.12,
  });
  const clipMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0xb2bcc8,
    roughness: 0.20,
    metalness: 0.94,
    clearcoat: 0.22,
  });
  const lanyardFabricMat = new THREE.MeshStandardMaterial({
    map: lanyardTex.map,
    bumpMap: lanyardTex.bumpMap,
    bumpScale: 0.005,
    roughness: 0.88,
    metalness: 0.04,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  mats.push(
    cardFrontMat,
    cardBackMat,
    cardEdgeMat,
    clipMetalMat,
    lanyardFabricMat,
    shadowMat,
  );

  // Soft contact shadow under ID card & lanyard loop
  const cardShadowGeo = new THREE.PlaneGeometry(0.24, 0.17);
  const strapShadowGeo = new THREE.PlaneGeometry(0.38, 0.24);
  geos.push(cardShadowGeo, strapShadowGeo);

  const cardShadow = new THREE.Mesh(cardShadowGeo, shadowMat);
  cardShadow.rotation.x = -Math.PI / 2;
  cardShadow.position.set(0.02, 0.001, 0.04);
  root.add(cardShadow);

  const strapShadow = new THREE.Mesh(strapShadowGeo, shadowMat);
  strapShadow.rotation.x = -Math.PI / 2;
  strapShadow.position.set(-0.04, 0.001, -0.09);
  root.add(strapShadow);

  // 1. Laminated ID Badge resting flush on marble counter (exact bottom Y = 0.000)
  const cardGroup = new THREE.Group();
  cardGroup.position.set(0.02, 0, 0.04);
  cardGroup.rotation.y = 0.22; // Slight natural casual angle facing toward the aisle
  root.add(cardGroup);

  const cardW = 0.175;
  const cardH = 0.0042;
  const cardD = 0.110;
  const cardGeo = new THREE.BoxGeometry(cardW, cardH, cardD);
  geos.push(cardGeo);
  const cardMesh = new THREE.Mesh(cardGeo, [
    cardEdgeMat,
    cardEdgeMat,
    cardFrontMat, // +Y face (top)
    cardBackMat,
    cardEdgeMat,
    cardEdgeMat,
  ]);
  cardMesh.position.set(0, cardH / 2, 0);
  cardGroup.add(cardMesh);

  // 2. Brushed stainless swivel clip, jump ring & fabric crimp ferrule at top-center edge (-Z of card)
  const ringGeo = new THREE.TorusGeometry(0.0075, 0.0017, 8, 18);
  ringGeo.rotateX(Math.PI / 2);
  const clipBodyGeo = new THREE.BoxGeometry(0.015, 0.0065, 0.024);
  const crimpGeo = new THREE.BoxGeometry(0.019, 0.0075, 0.012);
  geos.push(ringGeo, clipBodyGeo, crimpGeo);

  const jumpRing = new THREE.Mesh(ringGeo, clipMetalMat);
  jumpRing.position.set(0, 0.0048, -cardD / 2 - 0.002);
  cardGroup.add(jumpRing);

  const clipBody = new THREE.Mesh(clipBodyGeo, clipMetalMat);
  clipBody.position.set(0, 0.0045, -cardD / 2 - 0.016);
  cardGroup.add(clipBody);

  const crimpFerrule = new THREE.Mesh(crimpGeo, clipMetalMat);
  crimpFerrule.position.set(0, 0.0048, -cardD / 2 - 0.032);
  cardGroup.add(crimpFerrule);

  // Compute exact world-in-root position of the crimp ferrule anchor so lanyard connects seamlessly
  const sinA = Math.sin(cardGroup.rotation.y);
  const cosA = Math.cos(cardGroup.rotation.y);
  const localAnchorZ = -cardD / 2 - 0.034;
  const ax = cardGroup.position.x + localAnchorZ * sinA;
  const az = cardGroup.position.z + localAnchorZ * cosA;

  // 3. Woven fabric-textured lanyard strap draped loosely in an organic flat loop on the marble counter
  // Note: because TubeGeometry is scaled by (1, 0.28, 1) in Y, a radius of 0.0095 produces a 19mm wide x 5.3mm thick flat ribbon.
  // Keeping Y >= 0.010 before scaling => resting bottom sits right on Y = 0.0002 above marble!
  const strapPts = [
    new THREE.Vector3(ax, 0.012, az),
    new THREE.Vector3(ax - 0.055, 0.011, az - 0.058),
    new THREE.Vector3(ax - 0.145, 0.011, az - 0.088),
    new THREE.Vector3(ax - 0.205, 0.011, az - 0.022),
    new THREE.Vector3(ax - 0.175, 0.012, az + 0.072),
    new THREE.Vector3(ax - 0.088, 0.015, az + 0.068),
    new THREE.Vector3(ax - 0.015, 0.024, az - 0.062), // gentle overlapping fabric fold
    new THREE.Vector3(ax + 0.095, 0.011, az - 0.118),
    new THREE.Vector3(ax + 0.155, 0.011, az - 0.052),
    new THREE.Vector3(ax + 0.105, 0.011, az + 0.012),
    new THREE.Vector3(ax + 0.018, 0.012, az - 0.006),
    new THREE.Vector3(ax, 0.012, az),
  ];
  const strapCurve = new THREE.CatmullRomCurve3(strapPts, false, 'catmullrom', 0.45);
  const strapGeo = new THREE.TubeGeometry(strapCurve, 72, 0.0092, 8, false);
  geos.push(strapGeo);
  const strapMesh = new THREE.Mesh(strapGeo, lanyardFabricMat);
  strapMesh.scale.set(1, 0.28, 1);
  root.add(strapMesh);

  return root;
}

/**
 * Procedurally paints a rich light-brown tan stitched leather journal cover texture
 * with fine organic pebble grain, embossed double-line gold frame, and spine wear.
 */
function createLightBrownLeatherTexture(
  maxAnisotropy: number,
  emblemText: string,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d')!;

  // Warm light-brown / saddle-tan leather base gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 640);
  grad.addColorStop(0, '#c08b56');
  grad.addColorStop(0.45, '#ae7742');
  grad.addColorStop(1, '#925e31');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 640);

  // Subtle organic leather pebble grain
  let seed = 0x51a7b3;
  const rand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967295;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 640;
    const r = 1.2 + rand() * 2.8;
    const light = rand() > 0.5;
    ctx.fillStyle = light
      ? `rgba(228, 184, 134, ${(0.04 + rand() * 0.06).toFixed(3)})`
      : `rgba(74, 42, 18, ${(0.05 + rand() * 0.08).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spine crease shading along left edge
  const spineGrad = ctx.createLinearGradient(0, 0, 66, 0);
  spineGrad.addColorStop(0, 'rgba(54, 29, 12, 0.55)');
  spineGrad.addColorStop(0.55, 'rgba(90, 52, 22, 0.25)');
  spineGrad.addColorStop(1, 'rgba(90, 52, 22, 0)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(0, 0, 66, 640);

  // Double gold-tooled border & stitched perimeter
  ctx.strokeStyle = 'rgba(232, 194, 118, 0.78)';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 34, 430, 572);
  ctx.strokeStyle = 'rgba(218, 174, 96, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(58, 44, 410, 552);

  // Stitched thread ticks around outer leather rim
  ctx.strokeStyle = 'rgba(244, 224, 186, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.strokeRect(24, 18, 466, 604);
  ctx.setLineDash([]);

  // Embossed cover plaque & Nightline 05 label
  ctx.fillStyle = 'rgba(72, 42, 18, 0.34)';
  ctx.fillRect(108, 168, 306, 94);
  ctx.strokeStyle = 'rgba(235, 198, 124, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(108, 168, 306, 94);

  ctx.fillStyle = '#f3d9a4';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('NIGHTLINE 05', 261, 208);
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = '#e7c686';
  ctx.fillText(emblemText, 261, 240);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  // Matching leather grain bump canvas
  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = Math.floor(96 + rand() * 64);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 3, 3);
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);

  return { map, bump };
}

/**
 * CAR 2 VISIBLE NOTE REPLACEMENT: Light-Brown Leather-Bound Journal Prop
 * - Grounded composite 3D book (bottom at Y = 0) sized generously (~26cm × 33cm) so players
 *   spot it immediately on Car 2's marble lounge tables and Art Deco bar counter
 * - Warm tan stitched leather covers, raised spine bands, cream deckle page block,
 *   aged brass corner clasps, buckled leather strap, and crimson satin bookmark ribbon
 */
export function buildLeatherBoundJournalProp(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  texs: THREE.Texture[],
  maxAnisotropy: number,
  emblemText = 'FIELD JOURNAL',
): THREE.Group {
  const root = new THREE.Group();

  const { map: leatherMap, bump: leatherBump } = createLightBrownLeatherTexture(
    maxAnisotropy,
    emblemText,
  );
  texs.push(leatherMap, leatherBump);

  const leatherMat = new THREE.MeshStandardMaterial({
    map: leatherMap,
    bumpMap: leatherBump,
    bumpScale: 0.012,
    emissive: 0x3b220d,
    emissiveIntensity: 0.34, // subtle warm readability lift in dimly lit Car 2
    roughness: 0.64,
    metalness: 0.06,
  });
  const spineLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x9b6636,
    bumpMap: leatherBump,
    bumpScale: 0.014,
    emissive: 0x2f1b0a,
    emissiveIntensity: 0.28,
    roughness: 0.68,
    metalness: 0.05,
  });
  const pagesMat = new THREE.MeshStandardMaterial({
    color: 0xf1e5c8,
    emissive: 0x3b311e,
    emissiveIntensity: 0.24,
    roughness: 0.9,
    metalness: 0.02,
  });
  const brassClaspMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9b360,
    emissive: 0x38280b,
    emissiveIntensity: 0.22,
    roughness: 0.24,
    metalness: 0.9,
    clearcoat: 0.25,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0x991b2e,
    emissive: 0x2a070d,
    emissiveIntensity: 0.2,
    roughness: 0.72,
    metalness: 0.04,
  });
  mats.push(leatherMat, spineLeatherMat, pagesMat, brassClaspMat, ribbonMat);

  const book = new THREE.Group();
  book.rotation.y = 0.28;
  root.add(book);

  const W = 0.25; // width (X)
  const D = 0.32; // height/length (Z)
  const coverH = 0.009;
  const pageH = 0.036;
  const totalH = coverH * 2 + pageH;

  // 1. Back leather cover resting flush at Y = 0
  const coverGeo = new THREE.BoxGeometry(W, coverH, D);
  geos.push(coverGeo);
  const backCover = new THREE.Mesh(coverGeo, spineLeatherMat);
  backCover.position.set(0, coverH / 2, 0);
  book.add(backCover);

  // 2. Thick cream deckle-edge page block recessed slightly inside covers
  const pageGeo = new THREE.BoxGeometry(W - 0.016, pageH, D - 0.018);
  geos.push(pageGeo);
  const pages = new THREE.Mesh(pageGeo, pagesMat);
  pages.position.set(0.005, coverH + pageH / 2, 0);
  book.add(pages);

  // 3. Front embossed light-brown leather cover
  const frontCover = new THREE.Mesh(coverGeo, leatherMat);
  frontCover.position.set(0, coverH + pageH + coverH / 2, 0);
  book.add(frontCover);

  // 4. Rounded leather spine + 4 raised binding ribs along -X edge
  const spineGeo = new THREE.CylinderGeometry(totalH * 0.52, totalH * 0.52, D, 12);
  spineGeo.rotateX(Math.PI / 2);
  geos.push(spineGeo);
  const spine = new THREE.Mesh(spineGeo, spineLeatherMat);
  spine.position.set(-W / 2 + 0.004, totalH / 2, 0);
  book.add(spine);

  const ribGeo = new THREE.CylinderGeometry(totalH * 0.57, totalH * 0.57, 0.012, 10);
  ribGeo.rotateX(Math.PI / 2);
  geos.push(ribGeo);
  [-0.105, -0.035, 0.035, 0.105].forEach((rz) => {
    const rib = new THREE.Mesh(ribGeo, brassClaspMat);
    rib.position.set(-W / 2 + 0.003, totalH / 2, rz);
    book.add(rib);
  });

  // 5. Four beveled antique brass corner protectors on the front cover
  const cornerGeo = new THREE.BoxGeometry(0.032, 0.013, 0.032);
  geos.push(cornerGeo);
  [
    [W / 2 - 0.014, -D / 2 + 0.014],
    [W / 2 - 0.014, D / 2 - 0.014],
    [-W / 2 + 0.018, -D / 2 + 0.014],
    [-W / 2 + 0.018, D / 2 - 0.014],
  ].forEach(([cx, cz]) => {
    const corner = new THREE.Mesh(cornerGeo, brassClaspMat);
    corner.position.set(cx, totalH - 0.004, cz);
    book.add(corner);
  });

  // 6. Leather wrap clasp strap & brass buckle over right fore-edge (+X)
  const strapGeo = new THREE.BoxGeometry(0.068, 0.007, 0.034);
  const strapSideGeo = new THREE.BoxGeometry(0.008, totalH + 0.004, 0.034);
  const buckleGeo = new THREE.BoxGeometry(0.022, 0.012, 0.042);
  geos.push(strapGeo, strapSideGeo, buckleGeo);

  const strapTop = new THREE.Mesh(strapGeo, spineLeatherMat);
  strapTop.position.set(W / 2 - 0.028, totalH + 0.003, 0);
  book.add(strapTop);

  const strapSide = new THREE.Mesh(strapSideGeo, spineLeatherMat);
  strapSide.position.set(W / 2 + 0.002, totalH / 2, 0);
  book.add(strapSide);

  const buckle = new THREE.Mesh(buckleGeo, brassClaspMat);
  buckle.position.set(W / 2 - 0.056, totalH + 0.005, 0);
  book.add(buckle);

  // 7. Crimson satin bookmark ribbon peeking out the bottom page edge
  const ribbonGeo = new THREE.BoxGeometry(0.02, 0.003, 0.09);
  geos.push(ribbonGeo);
  const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbon.position.set(0.025, coverH + 0.006, D / 2 + 0.032);
  ribbon.rotation.y = 0.24;
  book.add(ribbon);

  return root;
}

/**
 * CAR 2 BAR PROP: 1927 Cut-Crystal Spirit Decanter (Replaces placeholder orb behind Corner Bar)
 */
export function buildCrystalDecanterProp(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
): THREE.Group {
  const root = new THREE.Group();

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f2ff,
    roughness: 0.08,
    metalness: 0.08,
    transparent: true,
    opacity: 0.56,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const amberSpiritMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.1,
  });
  const brassCollarMat = new THREE.MeshStandardMaterial({
    color: 0xd4af6a,
    roughness: 0.24,
    metalness: 0.88,
  });
  mats.push(crystalMat, amberSpiritMat, brassCollarMat);

  // Faceted octagonal crystal body
  const baseGeo = new THREE.CylinderGeometry(0.082, 0.09, 0.022, 8);
  const bodyGeo = new THREE.CylinderGeometry(0.072, 0.086, 0.15, 8);
  const liquidGeo = new THREE.CylinderGeometry(0.062, 0.074, 0.095, 8);
  const neckGeo = new THREE.CylinderGeometry(0.024, 0.036, 0.078, 12);
  const collarGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.016, 12);
  const stopperGeo = new THREE.OctahedronGeometry(0.032, 0);
  geos.push(baseGeo, bodyGeo, liquidGeo, neckGeo, collarGeo, stopperGeo);

  const base = new THREE.Mesh(baseGeo, crystalMat);
  base.position.y = 0.011;
  root.add(base);

  const liquid = new THREE.Mesh(liquidGeo, amberSpiritMat);
  liquid.position.y = 0.072;
  root.add(liquid);

  const body = new THREE.Mesh(bodyGeo, crystalMat);
  body.position.y = 0.095;
  root.add(body);

  const neck = new THREE.Mesh(neckGeo, crystalMat);
  neck.position.y = 0.205;
  root.add(neck);

  const collar = new THREE.Mesh(collarGeo, brassCollarMat);
  collar.position.y = 0.238;
  root.add(collar);

  const stopper = new THREE.Mesh(stopperGeo, crystalMat);
  stopper.position.y = 0.274;
  root.add(stopper);

  return root;
}

export interface HandheldFlashlightRig {
  group: THREE.Group;
  lensMat: THREE.MeshBasicMaterial;
  beamConeMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

/**
 * First-person handheld metallic flashlight viewmodel + soft volumetric dust shaft cone.
 * Positioned in camera-local lower-right grip space with subtle organic sway in Train3DEngine.
 */
export function buildHandheldFlashlightViewmodel(): HandheldFlashlightRig {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x20242c,
    roughness: 0.36,
    metalness: 0.86,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x14171c,
    roughness: 0.72,
    metalness: 0.55,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a157,
    roughness: 0.28,
    metalness: 0.9,
  });
  const lensMat = new THREE.MeshBasicMaterial({
    color: 0xfff4d8,
  });
  const beamConeMat = new THREE.MeshBasicMaterial({
    color: 0xfff0cc,
    transparent: true,
    opacity: 0.045,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  mats.push(bodyMat, gripMat, brassMat, lensMat, beamConeMat);

  // Flashlight barrel oriented along -Z (pointing straight ahead in camera space)
  const barrelGeo = new THREE.CylinderGeometry(0.017, 0.016, 0.165, 16);
  barrelGeo.rotateX(Math.PI / 2);
  const gripGeo = new THREE.CylinderGeometry(0.0182, 0.0182, 0.075, 16);
  gripGeo.rotateX(Math.PI / 2);
  const headGeo = new THREE.CylinderGeometry(0.028, 0.018, 0.042, 18);
  headGeo.rotateX(Math.PI / 2);
  const bezelGeo = new THREE.TorusGeometry(0.0275, 0.0032, 8, 20);
  const lensGeo = new THREE.CircleGeometry(0.0245, 18);
  const switchGeo = new THREE.BoxGeometry(0.008, 0.006, 0.018);

  // Soft volumetric dust cone projecting along -Z from lens
  const coneLen = 3.2;
  const coneGeo = new THREE.ConeGeometry(0.72, coneLen, 20, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  coneGeo.translate(0, 0, -coneLen / 2 - 0.105);

  geos.push(barrelGeo, gripGeo, headGeo, bezelGeo, lensGeo, switchGeo, coneGeo);

  const barrel = new THREE.Mesh(barrelGeo, bodyMat);
  barrel.position.set(0, 0, 0);
  root.add(barrel);

  const grip = new THREE.Mesh(gripGeo, gripMat);
  grip.position.set(0, 0, 0.015);
  root.add(grip);

  const head = new THREE.Mesh(headGeo, bodyMat);
  head.position.set(0, 0, -0.095);
  root.add(head);

  const bezel = new THREE.Mesh(bezelGeo, brassMat);
  bezel.position.set(0, 0, -0.116);
  root.add(bezel);

  const lens = new THREE.Mesh(lensGeo, lensMat);
  lens.position.set(0, 0, -0.115);
  lens.rotation.y = Math.PI;
  root.add(lens);

  const switchMesh = new THREE.Mesh(switchGeo, brassMat);
  switchMesh.position.set(0, 0.0185, -0.045);
  root.add(switchMesh);

  const beamCone = new THREE.Mesh(coneGeo, beamConeMat);
  beamCone.renderOrder = 4;
  root.add(beamCone);

  root.visible = false;

  return {
    group: root,
    lensMat,
    beamConeMat,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
