import * as THREE from 'three';

/**
 * Layer 0/3 Strict Level-of-Detail (LOD) & Procedural Texture Tier System.
 * - Foreground (Hero, dist < 7m): High-density meshes + 4K textures (capped safely on software GL)
 * - Midground (7m <= dist < 18m): Standard geometry + 2K textures
 * - Background (dist >= 18m): Low-polygon culled geometry + 1K textures
 */

export interface LODBudgetConfig {
  isSoftwareGl: boolean;
  heroTexWidth: number; // 4096 on GPU, 1024 on software GL
  midTexWidth: number; // 2048 on GPU, 512 on software GL
  bgTexWidth: number; // 1024 on GPU, 256 on software GL
  tierLabel: string;
}

export function createLODBudget(isSoftwareGl: boolean): LODBudgetConfig {
  if (isSoftwareGl) {
    return {
      isSoftwareGl: true,
      heroTexWidth: 1024,
      midTexWidth: 512,
      bgTexWidth: 256,
      tierLabel: '4K/2K/1K Budget (Software-GL Capped)',
    };
  }
  return {
    isSoftwareGl: false,
    heroTexWidth: 4096,
    midTexWidth: 2048,
    bgTexWidth: 1024,
    tierLabel: 'Hero 4K · Mid 2K · Bg 1K (Culled)',
  };
}

/**
 * Creates a true THREE.LOD node with three distinct mesh densities:
 * - Level 0 (0..7m): High-density Hero detail
 * - Level 1 (7..18m): Standard Midground detail
 * - Level 2 (18..42m): Low-polygon Background silhouette
 */
export function createThreeTierLOD(
  heroMesh: THREE.Object3D,
  midMesh: THREE.Object3D,
  bgMesh: THREE.Object3D,
): THREE.LOD {
  const lod = new THREE.LOD();
  lod.addLevel(heroMesh, 0);
  lod.addLevel(midMesh, 7.0);
  lod.addLevel(bgMesh, 18.0);
  return lod;
}

/**
 * Generates a high-resolution Hero-tier (4K on GPU) architectural wide-body floor texture
 * with metric ruler, asymmetric corridor highlight, sleeper cabin footprints, and Car 3 loop labels.
 */
export function createWideBodyFloorTexture(
  budget: LODBudgetConfig,
  maxAnisotropy: number,
  lengthM: number,
  widthM: number,
  carLabel: string,
  mode:
    | 'sleeper_offset'
    | 'bar_lounge'
    | 'boiler_dual_loop'
    | 'car4_sleeper_bar'
    | 'car5_command_cab',
): THREE.CanvasTexture {
  const w = budget.heroTexWidth;
  const h = Math.max(256, Math.round(w * (widthM / lengthM) * 1.4));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#171b22';
  ctx.fillRect(0, 0, w, h);

  const pxX = w / lengthM;
  const pxZ = h / widthM;
  const halfW = widthM / 2;

  // 2.5m Wide-Body Vestibule Aprons
  const vestPx = 2.5 * pxX;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.fillRect(0, 0, vestPx, h);
  if (mode !== 'car5_command_cab') {
    ctx.fillRect(w - vestPx, 0, vestPx, h);
  }

  if (mode === 'sleeper_offset') {
    const corrZ0 = (0.25 + halfW) * pxZ;
    const corrH = (halfW - 0.25) * pxZ;
    ctx.fillStyle = 'rgba(226, 192, 134, 0.1)';
    ctx.fillRect(vestPx, corrZ0, w - vestPx * 2, corrH);

    const cabH = (0.25 + halfW) * pxZ;
    ctx.fillStyle = 'rgba(99, 102, 241, 0.08)';
    ctx.fillRect(3.0 * pxX, 0, 11.5 * pxX, cabH);

    ctx.fillStyle = 'rgba(245, 158, 11, 0.09)';
    ctx.fillRect(15.0 * pxX, 0, 7.0 * pxX, cabH);
  } else if (mode === 'bar_lounge') {
    const corrZ0 = (-0.2 + halfW) * pxZ;
    ctx.fillStyle = 'rgba(147, 197, 253, 0.09)';
    ctx.fillRect(vestPx, corrZ0, w - vestPx * 2, h - corrZ0);
  } else if (mode === 'boiler_dual_loop') {
    const catZ0 = (0.66 + halfW) * pxZ;
    const catH = (halfW - 0.66) * pxZ;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.fillRect(6.5 * pxX, catZ0, 12.0 * pxX, catH);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.lineWidth = Math.max(1, w / 2048);
    const step = Math.max(14, Math.round(w / 110));
    for (let x = 6.5 * pxX; x < 18.5 * pxX; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, catZ0);
      ctx.lineTo(x + step, catZ0 + catH);
      ctx.moveTo(x + step, catZ0);
      ctx.lineTo(x, catZ0 + catH);
      ctx.stroke();
    }

    const crH = (halfW - 0.66) * pxZ;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fillRect(7.0 * pxX, 0, 11.0 * pxX, crH);

    ctx.fillStyle = 'rgba(239, 68, 68, 0.13)';
    ctx.fillRect(7.5 * pxX, (halfW - 0.66) * pxZ, 10.0 * pxX, 1.32 * pxZ);
  } else if (mode === 'car4_sleeper_bar') {
    // Car 4 Offset Corridor along +Z (Z = +0.85..+1.85)
    const corrZ0 = (0.85 + halfW) * pxZ;
    ctx.fillStyle = 'rgba(165, 180, 252, 0.13)';
    ctx.fillRect(8.4 * pxX, corrZ0, 14.1 * pxX, h - corrZ0);

    // 4 Enterable Sleeper Cabins (-1.85..+0.85, X = -4.1..+9.9 -> 8.4..22.4m)
    ctx.fillStyle = 'rgba(99, 102, 241, 0.08)';
    ctx.fillRect(8.4 * pxX, 0, 14.0 * pxX, corrZ0);

    // Curved Rear Corner Bar Lounge (X = -10.0..-4.1 -> 2.5..8.4m)
    ctx.fillStyle = 'rgba(245, 158, 11, 0.1)';
    ctx.fillRect(2.5 * pxX, 0, 5.9 * pxX, h);
  } else if (mode === 'car5_command_cab') {
    // Dual Side-Access Catwalks + Panoramic Forward Command Deck
    const catBand = (halfW - 0.65) * pxZ;
    ctx.fillStyle = 'rgba(248, 113, 113, 0.1)';
    ctx.fillRect(3.0 * pxX, 0, 14.0 * pxX, catBand);
    ctx.fillRect(3.0 * pxX, h - catBand, 14.0 * pxX, catBand);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fillRect(17.0 * pxX, 0, 8.0 * pxX, h);
  }

  // Crisp 1.0m metric grid
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.15)';
  ctx.lineWidth = Math.max(1, w / 2048);
  for (let xm = 0; xm <= lengthM; xm += 1) {
    const px = xm * pxX;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
  }
  for (let zm = 0; zm <= widthM; zm += 0.5) {
    const pz = zm * pxZ;
    ctx.beginPath();
    ctx.moveTo(0, pz);
    ctx.lineTo(w, pz);
    ctx.stroke();
  }

  // Metric labels
  const fontSize = Math.max(14, Math.round(w / 110));
  ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.6)';

  for (let xm = -10; xm <= 10; xm += 2) {
    const px = (xm + lengthM / 2) * pxX;
    ctx.fillText(`${xm > 0 ? '+' : ''}${xm}m`, px, h * 0.5);
  }

  if (mode === 'boiler_dual_loop') {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.9)';
    ctx.fillText('UPPER CATWALK Z +1.05m · FAST / LOUD', w * 0.5, h * 0.84);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.9)';
    ctx.fillText('PIPE CRAWLSPACE Z -1.05m · Y 0.95m / STEALTH', w * 0.5, h * 0.16);
  } else if (mode === 'car4_sleeper_bar') {
    ctx.fillStyle = 'rgba(165, 180, 252, 0.9)';
    ctx.fillText('OFFSET CORRIDOR Z +1.05..+1.85m (CLEAR SPRINT)', w * 0.62, h * 0.87);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.fillText('CURVED BAR', w * 0.22, h * 0.24);
    ctx.fillStyle = 'rgba(196, 181, 253, 0.85)';
    ctx.fillText('ENTERABLE SLEEPER BERTHS 01–04 (UNDER-BED CRAWL)', w * 0.62, h * 0.22);
  } else if (mode === 'car5_command_cab') {
    ctx.fillStyle = 'rgba(248, 113, 113, 0.9)';
    ctx.fillText('DUAL SIDE CATWALKS → PANORAMIC ENGINE COMMAND DECK', w * 0.54, h * 0.85);
  } else if (mode === 'sleeper_offset') {
    ctx.fillStyle = 'rgba(226, 192, 134, 0.85)';
    ctx.fillText(
      `${carLabel} · OFFSET CORRIDOR · 25m × ${widthM.toFixed(1)}m × 3.0m`,
      w * 0.5,
      h * 0.8,
    );
    ctx.fillStyle = 'rgba(165, 180, 252, 0.8)';
    ctx.fillText('SLEEPER CABINS (01–03)', w * 0.35, h * 0.2);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.8)';
    ctx.fillText('FORE BAR END', w * 0.74, h * 0.2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Midground 2K-tier architectural signage texture */
export function createMidTierSignTexture(
  budget: LODBudgetConfig,
  title: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = Math.min(1024, budget.midTexWidth);
  const h = Math.round(w / 4);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#10141a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = Math.max(3, w / 160);
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#f4f4f5';
  ctx.font = `600 ${Math.round(h * 0.25)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, h * 0.38);

  ctx.fillStyle = accentHex;
  ctx.font = `500 ${Math.round(h * 0.16)}px "JetBrains Mono", monospace`;
  ctx.fillText(subtitle, w / 2, h * 0.72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
