import * as THREE from 'three';
import type { LODBudgetConfig } from './LODSystem';

export interface TrainPBRTextureSet {
  mahoganyMap: THREE.CanvasTexture;
  mahoganyBump: THREE.CanvasTexture;
  carpetEmeraldMap: THREE.CanvasTexture;
  carpetCrimsonMap: THREE.CanvasTexture;
  carpetMidnightMap: THREE.CanvasTexture;
  marbleTileMap: THREE.CanvasTexture;
  marbleWhiteMap: THREE.CanvasTexture;
  velvetCrimsonMap: THREE.CanvasTexture;
  velvetEmeraldMap: THREE.CanvasTexture;
  velvetBump: THREE.CanvasTexture;
  damaskWallMap: THREE.CanvasTexture;
  tinCeilingMap: THREE.CanvasTexture;
  tinCeilingBump: THREE.CanvasTexture;
  rivetedIronMap: THREE.CanvasTexture;
  rivetedIronBump: THREE.CanvasTexture;
  diamondPlateMap: THREE.CanvasTexture;
  diamondPlateBump: THREE.CanvasTexture;
  dialBankMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function toRepeatTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
  isColor: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function detHash(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function buildMahoganyTextures(size: number, maxAniso: number) {
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#3b1e16';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Rich horizontal wood grain fibers
  for (let y = 0; y < size; y += 2) {
    const n = detHash(y * 31 + 7);
    const wave = Math.sin(y * 0.06) * 10;
    const r = Math.round(52 + n * 24 + wave * 0.4);
    const g = Math.round(23 + n * 13);
    const b = Math.round(15 + n * 9);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, 2);

    const bv = Math.round(115 + n * 28);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(0, y, size, 2);
  }

  // Wainscoting recessed Art Deco panel frames with thin brass inlay
  const pad = Math.round(size * 0.08);
  const inner = Math.round(size * 0.13);
  ctx.strokeStyle = '#1f0e09';
  ctx.lineWidth = Math.max(3, size / 64);
  ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);

  ctx.strokeStyle = '#c9a35e';
  ctx.lineWidth = Math.max(2, size / 140);
  ctx.strokeRect(inner, inner, size - inner * 2, size - inner * 2);

  bctx.strokeStyle = '#303030';
  bctx.lineWidth = Math.max(4, size / 54);
  bctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
  bctx.strokeStyle = '#dcdcdc';
  bctx.lineWidth = Math.max(2, size / 96);
  bctx.strokeRect(inner, inner, size - inner * 2, size - inner * 2);

  return {
    map: toRepeatTex(c, 1, 1, maxAniso, true),
    bump: toRepeatTex(bc, 1, 1, maxAniso, false),
  };
}

function buildOrnateCarpetTexture(
  size: number,
  baseHex: string,
  accentHex: string,
  goldHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven wool fiber noise
  const step = Math.max(2, Math.floor(size / 128));
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const h = detHash(x * 73 + y * 137);
      if (h > 0.65) {
        ctx.fillStyle = 'rgba(255, 240, 210, 0.045)';
        ctx.fillRect(x, y, step, step);
      } else if (h < 0.25) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.09)';
        ctx.fillRect(x, y, step, step);
      }
    }
  }

  // Ornate Art Deco gold border stripes running along the length (X)
  const b1 = size * 0.08;
  const b2 = size * 0.14;
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, b1, size, b2 - b1);
  ctx.fillRect(0, size - b2, size, b2 - b1);

  ctx.strokeStyle = goldHex;
  ctx.lineWidth = Math.max(2, size / 90);
  [b1, b2, size - b2, size - b1].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  });

  // Repeating Art Deco sunburst diamond medallions down the center
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.24;
  ctx.strokeStyle = goldHex;
  ctx.lineWidth = Math.max(2, size / 110);
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 1.15, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 1.15, cy);
  ctx.closePath();
  ctx.fillStyle = accentHex;
  ctx.fill();
  ctx.stroke();

  // Inner concentric gold rosette
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.55);
  ctx.lineTo(cx + r * 0.65, cy);
  ctx.lineTo(cx, cy + r * 0.55);
  ctx.lineTo(cx - r * 0.65, cy);
  ctx.closePath();
  ctx.stroke();

  // Corner Art Deco fretwork ticks
  const stepX = size / 8;
  ctx.fillStyle = goldHex;
  for (let i = 0; i < 8; i++) {
    const px = i * stepX + stepX * 0.5;
    ctx.fillRect(px - 3, (b1 + b2) * 0.5 - 3, 6, 6);
    ctx.fillRect(px - 3, size - (b1 + b2) * 0.5 - 3, 6, 6);
  }

  return toRepeatTex(c, 8, 1, maxAniso, true);
}

function buildCheckeredMarbleTexture(size: number, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size, size);
  const half = size / 2;
  const drawTile = (ox: number, oy: number, dark: boolean) => {
    ctx.fillStyle = dark ? '#161920' : '#d7cfc0';
    ctx.fillRect(ox, oy, half, half);

    // Subtle diagonal marble veining
    ctx.strokeStyle = dark ? 'rgba(212, 180, 118, 0.22)' : 'rgba(65, 58, 52, 0.16)';
    ctx.lineWidth = Math.max(1, size / 220);
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      const startY = oy + detHash(ox * 13 + oy * 7 + i * 29) * half;
      ctx.moveTo(ox, startY);
      ctx.bezierCurveTo(
        ox + half * 0.35,
        startY + (i % 2 === 0 ? 18 : -18),
        ox + half * 0.68,
        startY + (i % 2 === 0 ? -14 : 22),
        ox + half,
        oy + ((startY + 42) % half),
      );
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(180, 146, 84, 0.38)';
    ctx.lineWidth = Math.max(1, size / 256);
    ctx.strokeRect(ox + 1, oy + 1, half - 2, half - 2);
  };

  drawTile(0, 0, true);
  drawTile(half, 0, false);
  drawTile(0, half, false);
  drawTile(half, half, true);

  return toRepeatTex(c, 12, 2, maxAniso, true);
}

function buildWhiteMarbleTexture(size: number, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#e5ded2';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(120, 110, 98, 0.22)';
  ctx.lineWidth = Math.max(1, size / 180);
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    const sy = detHash(i * 41 + 3) * size;
    ctx.moveTo(0, sy);
    ctx.bezierCurveTo(
      size * 0.3,
      sy + (i % 2 ? 32 : -28),
      size * 0.7,
      sy + (i % 2 ? -24 : 36),
      size,
      (sy + 65) % size,
    );
    ctx.stroke();
  }
  return toRepeatTex(c, 1, 1, maxAniso, true);
}

function buildTuftedVelvetTextures(
  size: number,
  baseRgb: [number, number, number],
  maxAniso: number,
) {
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#c8c8c8';
  bctx.fillRect(0, 0, size, size);

  const cells = 4;
  const step = size / cells;
  for (let iy = 0; iy <= cells; iy++) {
    for (let ix = 0; ix <= cells; ix++) {
      const cx = ix * step + (iy % 2 === 0 ? 0 : step * 0.5);
      const cy = iy * step;

      // Deep diamond crease lines
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.lineWidth = Math.max(2, size / 120);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + step * 0.5, cy + step * 0.5);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - step * 0.5, cy + step * 0.5);
      ctx.stroke();

      // Tufted button radial dimple
      const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, step * 0.24);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.12)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, step * 0.24, 0, Math.PI * 2);
      ctx.fill();

      const bgrad = bctx.createRadialGradient(cx, cy, 1, cx, cy, step * 0.26);
      bgrad.addColorStop(0, '#222222');
      bgrad.addColorStop(1, '#d8d8d8');
      bctx.fillStyle = bgrad;
      bctx.beginPath();
      bctx.arc(cx, cy, step * 0.26, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  return {
    map: toRepeatTex(c, 2, 2, maxAniso, true),
    bump: toRepeatTex(bc, 2, 2, maxAniso, false),
  };
}

function buildDamaskWallTexture(size: number, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#1b2330';
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical damask stripes
  const stripeW = size / 8;
  for (let i = 0; i < 8; i += 2) {
    ctx.fillStyle = 'rgba(255, 232, 185, 0.04)';
    ctx.fillRect(i * stripeW, 0, stripeW, size);
  }

  // Ornate floral / Art Deco medallion stencil
  ctx.strokeStyle = 'rgba(196, 162, 102, 0.22)';
  ctx.lineWidth = Math.max(2, size / 140);
  for (let y = size * 0.25; y <= size * 0.75; y += size * 0.5) {
    for (let x = size * 0.25; x <= size * 0.75; x += size * 0.5) {
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.11, size * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y - size * 0.14);
      ctx.lineTo(x + size * 0.08, y);
      ctx.lineTo(x, y + size * 0.14);
      ctx.lineTo(x - size * 0.08, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  return toRepeatTex(c, 3, 2, maxAniso, true);
}

function buildPressedTinCeilingTextures(size: number, maxAniso: number) {
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#2d241b';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);

  const cells = 2;
  const step = size / cells;
  for (let iy = 0; iy < cells; iy++) {
    for (let ix = 0; ix < cells; ix++) {
      const ox = ix * step;
      const oy = iy * step;
      const p = step * 0.1;

      ctx.strokeStyle = '#9c7c48';
      ctx.lineWidth = Math.max(2, size / 110);
      ctx.strokeRect(ox + p, oy + p, step - p * 2, step - p * 2);

      ctx.beginPath();
      ctx.arc(ox + step / 2, oy + step / 2, step * 0.28, 0, Math.PI * 2);
      ctx.strokeStyle = '#755c34';
      ctx.stroke();

      bctx.strokeStyle = '#e8e8e8';
      bctx.lineWidth = Math.max(3, size / 85);
      bctx.strokeRect(ox + p, oy + p, step - p * 2, step - p * 2);
      bctx.beginPath();
      bctx.arc(ox + step / 2, oy + step / 2, step * 0.28, 0, Math.PI * 2);
      bctx.stroke();
    }
  }

  return {
    map: toRepeatTex(c, 10, 2, maxAniso, true),
    bump: toRepeatTex(bc, 10, 2, maxAniso, false),
  };
}

function buildRivetedIronTextures(size: number, maxAniso: number) {
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, size, size);

  // Grime & soot mottling
  for (let i = 0; i < 420; i++) {
    const x = detHash(i * 19 + 1) * size;
    const y = detHash(i * 37 + 2) * size;
    const r = 4 + detHash(i * 53 + 3) * (size * 0.06);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(105, 58, 28, 0.12)' : 'rgba(10, 12, 16, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Welded steel plate seams
  ctx.strokeStyle = '#111418';
  ctx.lineWidth = Math.max(2, size / 110);
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.beginPath();
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  // Rivet rows along seams
  const rivets = 8;
  for (let i = 0; i < rivets; i++) {
    const px = ((i + 0.5) / rivets) * size;
    [size * 0.07, size * 0.44, size * 0.56, size * 0.93].forEach((py) => {
      ctx.fillStyle = '#47505c';
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2.5, size / 95), 0, Math.PI * 2);
      ctx.fill();

      bctx.fillStyle = '#f0f0f0';
      bctx.beginPath();
      bctx.arc(px, py, Math.max(2.5, size / 95), 0, Math.PI * 2);
      bctx.fill();
    });
  }

  return {
    map: toRepeatTex(c, 4, 2, maxAniso, true),
    bump: toRepeatTex(bc, 4, 2, maxAniso, false),
  };
}

function buildDiamondPlateTextures(size: number, maxAniso: number) {
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = '#20252c';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, size, size);

  const cells = 8;
  const step = size / cells;
  for (let iy = 0; iy < cells; iy++) {
    for (let ix = 0; ix < cells; ix++) {
      const cx = (ix + 0.5) * step;
      const cy = (iy + 0.5) * step;
      const angle = (ix + iy) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;

      const drawLug = (target: CanvasRenderingContext2D, fill: string) => {
        target.save();
        target.translate(cx, cy);
        target.rotate(angle);
        target.fillStyle = fill;
        target.fillRect(-step * 0.3, -step * 0.09, step * 0.6, step * 0.18);
        target.restore();
      };

      drawLug(ctx, '#3c4552');
      drawLug(bctx, '#e2e2e2');
    }
  }

  return {
    map: toRepeatTex(c, 16, 3, maxAniso, true),
    bump: toRepeatTex(bc, 16, 3, maxAniso, false),
  };
}

function buildDialBankTexture(size: number, maxAniso: number): THREE.CanvasTexture {
  const w = size;
  const h = Math.round(size / 2);
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = '#12161c';
  ctx.fillRect(0, 0, w, h);

  const count = 4;
  const labels = ['BOILER PSI', 'AIR BRAKE', 'SPEED MPH', 'LINE VOLT'];
  const needles = [-0.6, 0.8, 0.55, -0.2];
  for (let i = 0; i < count; i++) {
    const cx = ((i + 0.5) / count) * w;
    const cy = h * 0.5;
    const r = h * 0.36;

    // Brass bezel
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
    ctx.fillStyle = '#b48c4c';
    ctx.fill();

    // Warm backlit ivory dial face
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = '#f5e8cc';
    ctx.fill();

    // Danger red arc
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.82, -0.4, 0.7);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = Math.max(3, r * 0.12);
    ctx.stroke();

    // Ticks
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = Math.max(1.5, r * 0.04);
    for (let t = 0; t <= 8; t++) {
      const a = Math.PI * 0.75 + (t / 8) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
      ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
      ctx.stroke();
    }

    // Needle
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(needles[i] - Math.PI / 2) * r * 0.78,
      cy + Math.sin(needles[i] - Math.PI / 2) * r * 0.78,
    );
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = Math.max(2, r * 0.07);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.font = `700 ${Math.max(10, Math.round(r * 0.22))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], cx, cy + r * 0.55);
  }

  return toRepeatTex(c, 1, 1, maxAniso, true);
}

/**
 * Generates the complete lavish Golden-Age Horror Cinema PBR texture suite
 * scaled cleanly to the active LOD budget (512 on GPU, 256 on Software GL).
 */
export function createTrainPBRTextureSet(
  budget: LODBudgetConfig,
  maxAnisotropy: number,
): TrainPBRTextureSet {
  const sz = budget.isSoftwareGl ? 256 : 512;

  const mah = buildMahoganyTextures(sz, maxAnisotropy);
  const carpetEmeraldMap = buildOrnateCarpetTexture(sz, '#123328', '#1a4a3a', '#c9a45c', maxAnisotropy);
  const carpetCrimsonMap = buildOrnateCarpetTexture(sz, '#47121b', '#661a26', '#d6b065', maxAnisotropy);
  const carpetMidnightMap = buildOrnateCarpetTexture(sz, '#141e33', '#1e2d4d', '#c9a662', maxAnisotropy);
  const marbleTileMap = buildCheckeredMarbleTexture(sz, maxAnisotropy);
  const marbleWhiteMap = buildWhiteMarbleTexture(sz, maxAnisotropy);
  const velCrim = buildTuftedVelvetTextures(sz, [118, 22, 34], maxAnisotropy);
  const velEmer = buildTuftedVelvetTextures(sz, [22, 74, 58], maxAnisotropy);
  const damaskWallMap = buildDamaskWallTexture(sz, maxAnisotropy);
  const tin = buildPressedTinCeilingTextures(sz, maxAnisotropy);
  const iron = buildRivetedIronTextures(sz, maxAnisotropy);
  const dplate = buildDiamondPlateTextures(sz, maxAnisotropy);
  const dialBankMap = buildDialBankTexture(sz, maxAnisotropy);

  const allTex: THREE.Texture[] = [
    mah.map,
    mah.bump,
    carpetEmeraldMap,
    carpetCrimsonMap,
    carpetMidnightMap,
    marbleTileMap,
    marbleWhiteMap,
    velCrim.map,
    velCrim.bump,
    velEmer.map,
    velEmer.bump,
    damaskWallMap,
    tin.map,
    tin.bump,
    iron.map,
    iron.bump,
    dplate.map,
    dplate.bump,
    dialBankMap,
  ];

  return {
    mahoganyMap: mah.map,
    mahoganyBump: mah.bump,
    carpetEmeraldMap,
    carpetCrimsonMap,
    carpetMidnightMap,
    marbleTileMap,
    marbleWhiteMap,
    velvetCrimsonMap: velCrim.map,
    velvetEmeraldMap: velEmer.map,
    velvetBump: velCrim.bump,
    damaskWallMap,
    tinCeilingMap: tin.map,
    tinCeilingBump: tin.bump,
    rivetedIronMap: iron.map,
    rivetedIronBump: iron.bump,
    diamondPlateMap: dplate.map,
    diamondPlateBump: dplate.bump,
    dialBankMap,
    dispose: () => {
      allTex.forEach((t) => t.dispose());
    },
  };
}
