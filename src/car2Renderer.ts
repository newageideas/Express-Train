import { CAR2_PROPS, CAR2_PROP_ORDER } from './car2Props';
import {
  COLD_BREATH_THRESHOLD_C,
  COLD_STRAIN_THRESHOLD_C,
} from './car2Engine';
import type { Car2State, PropId } from './state';

/**
 * Strict 1-Bit Ordered 4×4 Bayer Dithered Renderer for Car 2 — Bar & Lounge.
 * - Fixed internal 16:9 pixel grid (480 × 270) rendered with integer pixel snapping.
 * - Strict 2-color output: INK (#090a0c) and BONE (#e8e4d9).
 * - Zero Math.random() or Date.now(): 100% deterministic pure function of (state, frameTick).
 */

export const RENDER_W = 480;
export const RENDER_H = 270;

const INK_R = 9;
const INK_G = 10;
const INK_B = 12;

const BONE_R = 232;
const BONE_G = 228;
const BONE_B = 217;

/** Standard 4×4 ordered Bayer dither threshold matrix normalized to [0..15] / 16 */
export const BAYER_4X4: readonly (readonly number[])[] = [
  [0 / 16, 8 / 16, 2 / 16, 10 / 16],
  [12 / 16, 4 / 16, 14 / 16, 6 / 16],
  [3 / 16, 11 / 16, 1 / 16, 9 / 16],
  [15 / 16, 7 / 16, 13 / 16, 5 / 16],
];

export interface PropScreenBounds {
  id: PropId;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Deterministic integer hash in [0, 1) — zero Math.random() */
function detHash(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/** Deterministic overhead lantern intensity & flicker multiplier when ambientTempC < 4°C */
export function computeLanternIntensity(
  ambientTempC: number,
  frameTick: number,
  lanternIndex: number,
): number {
  if (ambientTempC >= COLD_BREATH_THRESHOLD_C) {
    return 1.0;
  }
  const coldDepth = Math.min(1, (COLD_BREATH_THRESHOLD_C - ambientTempC) / 14);
  const baseDim = 0.78 - coldDepth * 0.28;
  // Deterministic stutter pattern based on integer tick & lantern index
  const phase = (frameTick + lanternIndex * 19) % 47;
  const stutter =
    phase === 3 || phase === 4 || phase === 23 || (coldDepth > 0.5 && phase === 31)
      ? 0.35
      : phase === 11
        ? 0.65
        : 1.0;
  return baseDim * stutter;
}

/**
 * Lightweight 1-bit grayscale staging buffer quantized strictly via 4×4 Bayer dithering.
 */
class OneBitBuffer {
  public readonly w: number;
  public readonly h: number;
  public readonly lum: Float32Array;
  /** Optional hard 1-bit override: -1 = use Bayer(lum), 0 = force INK, 1 = force BONE */
  public readonly hard: Int8Array;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.lum = new Float32Array(w * h);
    this.hard = new Int8Array(w * h);
    this.clear(0);
  }

  public clear(baseLum = 0): void {
    this.lum.fill(baseLum);
    this.hard.fill(-1);
  }

  public setLum(x: number, y: number, value: number): void {
    const ix = x | 0;
    const iy = y | 0;
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    const idx = iy * this.w + ix;
    this.lum[idx] = value;
    this.hard[idx] = -1;
  }

  public addLum(x: number, y: number, delta: number): void {
    const ix = x | 0;
    const iy = y | 0;
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    const idx = iy * this.w + ix;
    if (this.hard[idx] !== -1) return;
    const v = this.lum[idx] + delta;
    this.lum[idx] = v < 0 ? 0 : v > 1 ? 1 : v;
  }

  public setPixel(x: number, y: number, bit: 0 | 1): void {
    const ix = x | 0;
    const iy = y | 0;
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    const idx = iy * this.w + ix;
    this.hard[idx] = bit;
    this.lum[idx] = bit;
  }

  public fillRectLum(x: number, y: number, rw: number, rh: number, value: number): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w, Math.floor(x + rw));
    const y1 = Math.min(this.h, Math.floor(y + rh));
    for (let py = y0; py < y1; py++) {
      const row = py * this.w;
      for (let px = x0; px < x1; px++) {
        this.lum[row + px] = value;
        this.hard[row + px] = -1;
      }
    }
  }

  public fillRectBit(x: number, y: number, rw: number, rh: number, bit: 0 | 1): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w, Math.floor(x + rw));
    const y1 = Math.min(this.h, Math.floor(y + rh));
    for (let py = y0; py < y1; py++) {
      const row = py * this.w;
      for (let px = x0; px < x1; px++) {
        this.hard[row + px] = bit;
        this.lum[row + px] = bit;
      }
    }
  }

  public strokeRectBit(x: number, y: number, rw: number, rh: number, bit: 0 | 1): void {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = Math.floor(x + rw - 1);
    const y1 = Math.floor(y + rh - 1);
    for (let px = x0; px <= x1; px++) {
      this.setPixel(px, y0, bit);
      this.setPixel(px, y1, bit);
    }
    for (let py = y0; py <= y1; py++) {
      this.setPixel(x0, py, bit);
      this.setPixel(x1, py, bit);
    }
  }

  public drawLineBit(x0: number, y0: number, x1: number, y1: number, bit: 0 | 1): void {
    let ix0 = Math.floor(x0);
    let iy0 = Math.floor(y0);
    const ix1 = Math.floor(x1);
    const iy1 = Math.floor(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      this.setPixel(ix0, iy0, bit);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  public fillCircleLum(cx: number, cy: number, r: number, value: number, additive = false): void {
    const icx = Math.floor(cx);
    const icy = Math.floor(cy);
    const ir = Math.ceil(r);
    const r2 = r * r;
    for (let py = icy - ir; py <= icy + ir; py++) {
      if (py < 0 || py >= this.h) continue;
      for (let px = icx - ir; px <= icx + ir; px++) {
        if (px < 0 || px >= this.w) continue;
        const d2 = (px - icx) * (px - icx) + (py - icy) * (py - icy);
        if (d2 <= r2) {
          const falloff = 1 - Math.sqrt(d2) / Math.max(1, r);
          if (additive) {
            this.addLum(px, py, value * falloff);
          } else {
            this.setLum(px, py, value);
          }
        }
      }
    }
  }

  public strokeCircleBit(cx: number, cy: number, r: number, bit: 0 | 1): void {
    const steps = Math.max(16, Math.floor(r * 6));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      this.setPixel(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), bit);
    }
  }

  /** Flushes the staging buffer into strict 1-bit ImageData via 4×4 Bayer threshold matrix */
  public flushToImageData(imgData: ImageData): void {
    const data = imgData.data;
    const w = this.w;
    const h = this.h;
    const lum = this.lum;
    const hard = this.hard;

    for (let y = 0; y < h; y++) {
      const bayerRow = BAYER_4X4[y & 3];
      const rowOffset = y * w;
      for (let x = 0; x < w; x++) {
        const idx = rowOffset + x;
        const hVal = hard[idx];
        const isLight =
          hVal !== -1 ? hVal === 1 : lum[idx] > bayerRow[x & 3];
        const p = idx << 2;
        if (isLight) {
          data[p] = BONE_R;
          data[p + 1] = BONE_G;
          data[p + 2] = BONE_B;
          data[p + 3] = 255;
        } else {
          data[p] = INK_R;
          data[p + 1] = INK_G;
          data[p + 2] = INK_B;
          data[p + 3] = 255;
        }
      }
    }
  }
}

const mainBuffer = new OneBitBuffer(RENDER_W, RENDER_H);
const lockBuffer = new OneBitBuffer(320, 176);

/** Computes clickable screen-space hitboxes (in internal 480×270 pixel coordinates) for all 8 Car 2 props */
export function getCar2PropBounds(): PropScreenBounds[] {
  return CAR2_PROP_ORDER.map((id) => {
    const def = CAR2_PROPS[id];
    const cx = Math.floor(def.xNormalized * (RENDER_W - 24) + 12);
    switch (id) {
      case 'window_panes':
        return { id, x: 18, y: 46, w: 94, h: 86 };
      case 'booth_table_a':
        return { id, x: cx - 34, y: 144, w: 68, h: 82 };
      case 'booth_table_b':
        return { id, x: cx - 32, y: 142, w: 64, h: 84 };
      case 'gramophone':
        return { id, x: cx - 26, y: 122, w: 52, h: 98 };
      case 'bar_counter':
        return { id, x: cx - 36, y: 146, w: 96, h: 84 };
      case 'liquor_shelf':
        return { id, x: cx - 34, y: 58, w: 68, h: 78 };
      case 'ice_bucket':
        return { id, x: cx - 18, y: 126, w: 36, h: 38 };
      case 'vestibule_door':
        return { id, x: 404, y: 40, w: 66, h: 194 };
    }
  });
}

export function hitTestPropAtCanvasPoint(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): PropId | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const px = ((clientX - rect.left) / rect.width) * RENDER_W;
  const py = ((clientY - rect.top) / rect.height) * RENDER_H;

  // Test foreground props first (reverse depth priority: ice_bucket / bar_counter before backdrop)
  const bounds = getCar2PropBounds();
  const ordered = [...bounds].sort((a, b) => {
    const da = CAR2_PROPS[a.id].depthLayer;
    const db = CAR2_PROPS[b.id].depthLayer;
    if (db !== da) return db - da;
    return a.w * a.h - b.w * b.h;
  });

  for (const b of ordered) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      return b.id;
    }
  }
  return null;
}

/**
 * Draws the pixel-snapped exterior winter parallax inside a single rectangular window bay,
 * followed by diagonal Bayer glass sheen and edge-inward frost-creep mask.
 */
function drawWindowBay(
  buf: OneBitBuffer,
  wx: number,
  wy: number,
  ww: number,
  wh: number,
  frameTick: number,
  frostLevel: number,
  windowIndex: number,
): void {
  // Night winter sky gradient (dithered subtle glow near horizon)
  for (let py = wy; py < wy + wh; py++) {
    const t = (py - wy) / wh;
    const skyLum = t < 0.72 ? 0.06 + t * 0.16 : 0.48; // Snowy ground below horizon
    for (let px = wx; px < wx + ww; px++) {
      buf.setLum(px, py, skyLum);
    }
  }

  const horizonY = wy + Math.floor(wh * 0.72);

  // Parallax Layer 0 (Far winter ridge silhouettes — 0.35 px/tick integer-snapped)
  const farOffset = Math.floor(frameTick * 0.35) + windowIndex * 37;
  for (let px = wx; px < wx + ww; px++) {
    const worldX = px + farOffset;
    const ridgeH =
      8 +
      Math.floor(Math.sin(worldX * 0.045) * 5 + Math.cos(worldX * 0.11) * 3);
    for (let py = horizonY - ridgeH; py < horizonY; py++) {
      if (py >= wy) buf.setLum(px, py, 0.04);
    }
  }

  // Parallax Layer 1 (Mid bare skeletal winter trees — 1.4 px/tick integer-snapped)
  const midOffset = Math.floor(frameTick * 1.4);
  const treePeriod = 34;
  const firstTree = Math.floor((wx + midOffset) / treePeriod) - 1;
  const lastTree = Math.ceil((wx + ww + midOffset) / treePeriod) + 1;

  for (let idx = firstTree; idx <= lastTree; idx++) {
    const jitter = Math.floor((detHash(idx * 17) - 0.5) * 14);
    const sx = idx * treePeriod + jitter - midOffset;
    if (sx < wx - 12 || sx > wx + ww + 12) continue;

    const treeH = 26 + Math.floor(detHash(idx * 31) * 28);
    const baseY = horizonY + 5;
    const topY = Math.max(wy + 2, baseY - treeH);

    // Clipped trunk + forked bare branches
    for (let py = topY; py <= Math.min(wy + wh - 1, baseY); py++) {
      if (sx >= wx && sx < wx + ww) buf.setPixel(sx, py, 0);
      if (py > topY + 12 && sx + 1 >= wx && sx + 1 < wx + ww) {
        buf.setPixel(sx + 1, py, 0);
      }
    }
    // Skeletal branches
    const branchCount = 3;
    for (let b = 0; b < branchCount; b++) {
      const by = topY + 6 + b * 8;
      if (by >= baseY - 4) break;
      const dir = (idx + b) % 2 === 0 ? 1 : -1;
      const len = 5 + ((idx + b) % 5);
      for (let step = 1; step <= len; step++) {
        const bx = sx + dir * step;
        const bby = by - Math.floor(step * 0.65);
        if (bx >= wx && bx < wx + ww && bby >= wy && bby < wy + wh) {
          buf.setPixel(bx, bby, 0);
        }
      }
    }
  }

  // Parallax Layer 2 (Near telegraph poles & winter snow flecks — 3.5 px/tick integer-snapped)
  const nearOffset = Math.floor(frameTick * 3.5);
  const polePeriod = 155;
  const poleIdx = Math.floor((wx + nearOffset) / polePeriod);
  for (let p = poleIdx; p <= poleIdx + 1; p++) {
    const px = p * polePeriod - nearOffset;
    if (px >= wx && px < wx + ww - 2) {
      buf.fillRectBit(px, wy, 2, wh, 0);
      // Crossbar
      const barY = wy + 14;
      for (let cx = px - 5; cx <= px + 6; cx++) {
        if (cx >= wx && cx < wx + ww) buf.setPixel(cx, barY, 0);
      }
    }
  }

  // Deterministic pixel-snapped drifting snow particles outside glass
  const snowOffset = Math.floor(frameTick * 2.2);
  for (let i = 0; i < 18; i++) {
    const seed = windowIndex * 97 + i * 29;
    const sx = wx + (((Math.floor(detHash(seed) * ww) - snowOffset) % ww + ww) % ww);
    const sy =
      wy +
      (((Math.floor(detHash(seed + 7) * wh) + Math.floor(frameTick * 0.65)) % wh + wh) %
        wh);
    buf.setPixel(sx, sy, 1);
  }

  // Ordered Bayer diagonal glass sheen
  for (let py = wy; py < wy + wh; py++) {
    for (let px = wx; px < wx + ww; px++) {
      const diag = (px - wx) + (py - wy);
      if ((diag > 18 && diag < 28) || (diag > 44 && diag < 49)) {
        buf.addLum(px, py, 0.24);
      }
    }
  }

  // Dynamic Edge-Inward Frost-Creep Bayer Dither Mask driven strictly by frostLevel (0..1)
  if (frostLevel > 0.02) {
    const maxReach = Math.floor(Math.min(ww, wh) * 0.56 * frostLevel);
    for (let py = wy; py < wy + wh; py++) {
      for (let px = wx; px < wx + ww; px++) {
        const edgeDist = Math.min(px - wx, wx + ww - 1 - px, py - wy, wy + wh - 1 - py);
        // Deterministic crystalline fern edge perturbation
        const crystal =
          Math.sin(px * 0.35 + windowIndex) * 2.4 +
          Math.cos(py * 0.42 - windowIndex) * 2.2;
        const effectiveReach = maxReach + crystal * frostLevel;
        if (edgeDist < effectiveReach) {
          const strength = 1 - edgeDist / Math.max(1, effectiveReach);
          buf.addLum(px, py, strength * 0.85);
        }
      }
    }
  }

  // Crisp 1-bit mullion frame around window
  buf.strokeRectBit(wx - 1, wy - 1, ww + 2, wh + 2, 1);
  buf.strokeRectBit(wx - 2, wy - 2, ww + 4, wh + 4, 0);
}

/**
 * Main Car 2 — Bar & Lounge 1-bit Bayer-dithered scene renderer.
 */
export function renderCar2Scene(
  ctx: CanvasRenderingContext2D,
  state: Car2State,
  frameTick: number,
  hoveredPropId: PropId | null,
): void {
  const buf = mainBuffer;
  const { ambientTempC, frostLevel, entityDistance } = state.environment;
  const { isFrozenShut, unlocked, deIcedTurnsRemaining } = state.vestibuleLock;

  buf.clear(0.05);

  // 1. Ceiling, wall wainscot, & floor base architecture (integer pixel coordinates)
  buf.fillRectLum(0, 0, RENDER_W, 38, 0.14); // Ceiling vault
  buf.fillRectLum(0, 38, RENDER_W, 118, 0.1); // Upper mahogany paneling
  buf.fillRectLum(0, 156, RENDER_W, 40, 0.08); // Lower wainscot
  buf.fillRectLum(0, 196, RENDER_W, 74, 0.16); // Cabin aisle carpet / floor

  // Structural ceiling rib molding & floor perspective planks
  buf.fillRectBit(0, 37, RENDER_W, 1, 1);
  buf.fillRectBit(0, 144, RENDER_W, 1, 1);
  buf.fillRectBit(0, 196, RENDER_W, 1, 1);
  for (let x = 24; x < RENDER_W; x += 64) {
    buf.drawLineBit(x, 0, x, 37, 0);
    buf.drawLineBit(x + 1, 0, x + 1, 37, 1);
  }
  for (let py = 204; py < RENDER_H; py += 12) {
    for (let px = 0; px < RENDER_W; px += 4) {
      buf.addLum(px, py, 0.08);
    }
  }

  // 2. Exterior Parallax Window Panes across Lounge & Mid-Bar bays
  const windowBays: [number, number, number, number][] = [
    [20, 48, 86, 82], // Window Bay 0 (primary window_panes prop)
    [118, 48, 86, 82], // Window Bay 1 (behind Booth A/B)
    [216, 48, 72, 82], // Window Bay 2 (above Gramophone)
  ];
  windowBays.forEach(([wx, wy, ww, wh], idx) => {
    drawWindowBay(buf, wx, wy, ww, wh, frameTick, frostLevel, idx);
  });

  // 3. Overhead Lantern Cones (Bayer-dithered light falloff + deterministic cold flicker)
  const lanternXs = [92, 232, 344];
  lanternXs.forEach((lx, idx) => {
    const intensity = computeLanternIntensity(ambientTempC, frameTick, idx);
    // Hanging brass stem & glass globe
    buf.fillRectBit(lx - 1, 4, 2, 18, 1);
    buf.fillRectBit(lx - 6, 22, 12, 3, 1);
    buf.fillRectLum(lx - 4, 25, 8, 9, intensity);
    buf.strokeRectBit(lx - 5, 24, 10, 11, 1);

    // Dithered downward lantern light cone
    const coneTop = 34;
    const coneBot = 236;
    for (let py = coneTop; py < coneBot; py++) {
      const progress = (py - coneTop) / (coneBot - coneTop);
      const halfSpan = Math.floor(8 + progress * 76);
      const yFade = (1 - progress * 0.85) * 0.42 * intensity;
      for (let px = lx - halfSpan; px <= lx + halfSpan; px++) {
        const edge = 1 - Math.abs(px - lx) / Math.max(1, halfSpan);
        buf.addLum(px, py, yFade * edge * edge);
      }
    }
  });

  // 4. Backlit Liquor Shelf (depthLayer 1 — behind the mahogany bar)
  const shelfX = 304;
  const shelfY = 60;
  const shelfW = 78;
  const shelfH = 74;
  buf.fillRectLum(shelfX, shelfY, shelfW, shelfH, 0.34); // Backlit glass glow
  buf.strokeRectBit(shelfX, shelfY, shelfW, shelfH, 1);
  // Three horizontal timber shelves + brass retaining wires
  [84, 108, 132].forEach((sy) => {
    buf.fillRectBit(shelfX + 1, sy, shelfW - 2, 2, 0);
    buf.fillRectBit(shelfX + 1, sy - 6, shelfW - 2, 1, 1); // Brass retaining wire
  });
  // Bottle silhouettes
  const bottlesCracked = Boolean(state.props.liquor_shelf.flags.bottlesCracked);
  const decanterTaken = Boolean(state.props.liquor_shelf.flags.decanterTaken);
  const bottleSpecs = [
    [310, 84, 8, 18],
    [322, 84, 7, 15],
    [334, 84, 9, 20],
    [348, 84, 8, 17],
    [362, 84, 10, 21],
    [312, 108, 9, 17],
    [326, 108, 8, 19],
    [354, 108, 8, 16],
    [367, 108, 8, 18],
  ];
  bottleSpecs.forEach(([bx, baseY, bw, bh], idx) => {
    buf.fillRectBit(bx, baseY - bh + 5, bw, bh - 5, 0);
    buf.fillRectBit(bx + 2, baseY - bh, bw - 4, 6, 0);
    // 1-bit glass specular highlight
    buf.drawLineBit(bx + 1, baseY - bh + 7, bx + 1, baseY - 3, 1);
    if (bottlesCracked && idx % 2 === 0) {
      buf.drawLineBit(bx + 1, baseY - bh + 8, bx + bw - 2, baseY - 5, 1);
    }
  });
  // High-proof Spirit Decanter (highlighted center slot on middle shelf until taken)
  if (!decanterTaken) {
    buf.fillRectBit(339, 93, 11, 15, 0);
    buf.fillRectBit(342, 87, 5, 6, 0);
    buf.strokeRectBit(339, 93, 11, 15, 1);
    buf.setPixel(344, 85, 1); // Crystal stopper
  }

  // 5. Booth Table A (Folded Bar Ledger + Coaster)
  const baX = 88;
  buf.fillRectBit(baX, 150, 14, 72, 0); // Left high-back booth bench
  buf.strokeRectBit(baX, 150, 14, 72, 1);
  buf.fillRectBit(baX + 48, 150, 14, 72, 0); // Right booth bench
  buf.strokeRectBit(baX + 48, 150, 14, 72, 1);
  buf.fillRectBit(baX + 14, 174, 34, 5, 1); // Tabletop
  buf.fillRectBit(baX + 29, 179, 4, 43, 0); // Bolted pedestal
  buf.strokeRectBit(baX + 29, 179, 4, 43, 1);
  // Open Bar Ledger on table
  buf.fillRectBit(baX + 20, 169, 16, 5, 1);
  buf.drawLineBit(baX + 28, 169, baX + 28, 174, 0);
  if (!state.props.booth_table_a.flags.coasterTaken) {
    buf.fillRectBit(baX + 38, 172, 7, 2, 1); // Coaster
  }

  // 6. Booth Table B (Brass Oil Lamp / Candelabra)
  const bbX = 160;
  buf.fillRectBit(bbX, 150, 14, 72, 0);
  buf.strokeRectBit(bbX, 150, 14, 72, 1);
  buf.fillRectBit(bbX + 46, 150, 14, 72, 0);
  buf.strokeRectBit(bbX + 46, 150, 14, 72, 1);
  buf.fillRectBit(bbX + 14, 174, 32, 5, 1);
  buf.fillRectBit(bbX + 28, 179, 4, 43, 0);
  buf.strokeRectBit(bbX + 28, 179, 4, 43, 1);
  if (!state.props.booth_table_b.flags.lampTaken) {
    // Glowing brass storm oil lamp + warm radial Bayer dither halo
    const lx = bbX + 30;
    const ly = 162;
    buf.fillCircleLum(lx, ly, 34, 0.52, true);
    buf.fillRectBit(lx - 4, 168, 8, 6, 1); // Brass base
    buf.strokeRectBit(lx - 3, 157, 6, 11, 1); // Glass chimney
    buf.fillRectBit(lx - 1, 161, 2, 4, 1); // Flame core
  }

  // 7. Brass Horn Gramophone on Credenza
  const gX = 236;
  buf.fillRectBit(gX - 18, 166, 36, 54, 0); // Credenza cabinet
  buf.strokeRectBit(gX - 18, 166, 36, 54, 1);
  buf.fillRectBit(gX - 13, 155, 26, 11, 0); // Mahogany gramophone box
  buf.strokeRectBit(gX - 13, 155, 26, 11, 1);
  // Flared brass horn silhouette
  buf.drawLineBit(gX + 4, 155, gX + 10, 134, 1);
  buf.drawLineBit(gX - 2, 155, gX - 14, 128, 1);
  buf.drawLineBit(gX - 14, 128, gX + 10, 134, 1);
  buf.fillCircleLum(gX - 2, 133, 10, 0.55, false);
  buf.strokeCircleBit(gX - 2, 133, 9, 1);
  if (state.props.gramophone.flags.playing) {
    // Deterministic pulsing 1-bit soundwave arcs when playing!
    const waveR = 13 + (frameTick % 14);
    for (let a = -0.8; a <= 0.8; a += 0.14) {
      buf.setPixel(
        Math.round(gX - 12 - Math.cos(a) * waveR),
        Math.round(132 + Math.sin(a) * waveR),
        1,
      );
    }
  }

  // 8. Mahogany Bar Counter, Brass Footrail, Service Bell & Bar Stools
  const barX = 278;
  const barW = 114;
  buf.fillRectLum(barX, 154, barW, 68, 0.18);
  buf.fillRectBit(barX, 154, barW, 6, 1); // Polished bar top lip
  buf.strokeRectBit(barX, 154, barW, 68, 1);
  // Paneled mahogany front ribs
  for (let px = barX + 12; px < barX + barW - 8; px += 22) {
    buf.strokeRectBit(px, 166, 16, 40, 0);
    buf.strokeRectBit(px + 1, 167, 14, 38, 1);
  }
  // Brass footrail along bottom
  buf.fillRectBit(barX - 4, 214, barW + 8, 3, 1);
  buf.fillRectBit(barX - 4, 217, barW + 8, 1, 0);
  // Brass service bell on counter
  buf.fillRectBit(barX + 20, 151, 10, 3, 1);
  buf.fillRectBit(barX + 22, 148, 6, 3, 1);
  buf.setPixel(barX + 25, 147, 1);
  // 2 Bar stool silhouettes in front of counter
  [barX + 34, barX + 78].forEach((sx) => {
    buf.fillRectBit(sx - 9, 188, 18, 4, 1);
    buf.fillRectBit(sx - 1, 192, 2, 34, 1);
    buf.fillRectBit(sx - 7, 224, 14, 2, 1);
  });

  // 9. Brass Ice Bucket (mirrors ambientTempC: melted ripples vs frozen jagged spikes!)
  const ibX = 368;
  const ibY = 136;
  const bucketFrozen = Boolean(state.props.ice_bucket.flags.frozen);
  buf.fillRectBit(ibX, ibY + 4, 18, 14, 0);
  buf.strokeRectBit(ibX, ibY + 4, 18, 14, 1);
  buf.fillRectBit(ibX - 2, ibY + 3, 22, 2, 1); // Brass rim
  if (bucketFrozen) {
    // Jagged frozen 1-bit ice crystals protruding from bucket
    buf.drawLineBit(ibX + 3, ibY + 3, ibX + 6, ibY - 5, 1);
    buf.drawLineBit(ibX + 6, ibY - 5, ibX + 9, ibY + 3, 1);
    buf.drawLineBit(ibX + 9, ibY + 3, ibX + 13, ibY - 7, 1);
    buf.drawLineBit(ibX + 13, ibY - 7, ibX + 16, ibY + 3, 1);
    buf.fillRectLum(ibX + 1, ibY + 5, 16, 12, 0.72);
  } else {
    // Calm meltwater sheen lines
    buf.drawLineBit(ibX + 4, ibY + 2, ibX + 14, ibY + 2, 1);
    buf.fillRectLum(ibX + 1, ibY + 5, 16, 12, 0.28);
  }

  // 10. Forward Vestibule Bulkhead Door (X = 408..466)
  const dX = 408;
  const dY = 42;
  const dW = 58;
  const dH = 190;
  buf.fillRectLum(dX, dY, dW, dH, 0.14);
  buf.strokeRectBit(dX, dY, dW, dH, 1);
  buf.strokeRectBit(dX + 3, dY + 3, dW - 6, dH - 6, 1);

  // Bulkhead porthole window
  const pCx = dX + 29;
  const pCy = dY + 48;
  buf.fillCircleLum(pCx, pCy, 16, 0.24, false);
  // If entityDistance === 0, render eerie pale silhouette peering through the porthole!
  if (entityDistance === 0) {
    buf.fillCircleLum(pCx, pCy - 3, 7, 0.04, false); // Dark head silhouette
    buf.fillRectLum(pCx - 9, pCy + 3, 18, 12, 0.04); // Shoulders
    // Two pinprick light reflections in the dark face
    buf.setPixel(pCx - 3, pCy - 4, 1);
    buf.setPixel(pCx + 3, pCy - 4, 1);
  }
  buf.strokeCircleBit(pCx, pCy, 16, 1);
  buf.strokeCircleBit(pCx, pCy, 18, 0);

  // Mini diegetic lock hardware on door (Valve + 3 Dials + Deadbolt)
  buf.strokeCircleBit(dX + 16, dY + 106, 7, 1); // Pressure valve wheel
  buf.fillRectBit(dX + 28, dY + 100, 22, 12, 0); // 3-dial plate
  buf.strokeRectBit(dX + 28, dY + 100, 22, 12, 1);
  // Deadbolt bar
  if (unlocked) {
    buf.fillRectBit(dX + 12, dY + 124, 18, 5, 1); // Retracted open
    buf.fillRectBit(dX + dW - 4, dY + 4, 3, dH - 8, 1); // Bright open door seam
  } else {
    buf.fillRectBit(dX + 26, dY + 124, 28, 5, 1); // Extended locked
  }

  // Thick frost glaze over vestibule door when isFrozenShut
  if (isFrozenShut) {
    for (let py = dY + 88; py < dY + 148; py++) {
      for (let px = dX + 6; px < dX + dW - 6; px++) {
        const wave = Math.sin(px * 0.4) * Math.cos(py * 0.35);
        if (wave > -0.15) {
          buf.addLum(px, py, 0.58);
        }
      }
    }
  } else if (deIcedTurnsRemaining > 0) {
    // Rising warm steam wisps after thermal de-ice
    for (let i = 0; i < 12; i++) {
      const sx = dX + 14 + ((i * 7 + frameTick) % 32);
      const sy = dY + 132 - ((frameTick * 2 + i * 9) % 28);
      buf.setPixel(sx, sy, 1);
    }
  }

  // 11. Foreground Visible Breath Plumes below 4°C
  if (ambientTempC < COLD_BREATH_THRESHOLD_C) {
    const breathCycle = frameTick % 64;
    if (breathCycle < 36) {
      const progress = breathCycle / 36;
      const bx = 228 + Math.floor(Math.sin(progress * 4) * 14);
      const by = RENDER_H - 12 - Math.floor(progress * 52);
      const radius = 10 + Math.floor(progress * 26);
      const opacity = (1 - progress) * 0.44;
      buf.fillCircleLum(bx, by, radius, opacity, true);
      buf.fillCircleLum(bx + 14, by + 6, radius * 0.72, opacity * 0.85, true);
    }
  }

  // 12. Global Viewport Corner Frost-Creep & Cold-Strain Warning below -6°C
  if (frostLevel > 0.2) {
    const cornerRadius = Math.floor(frostLevel * 92);
    const corners: [number, number][] = [
      [0, 0],
      [RENDER_W - 1, 0],
      [0, RENDER_H - 1],
      [RENDER_W - 1, RENDER_H - 1],
    ];
    for (const [cx, cy] of corners) {
      const x0 = Math.max(0, cx - cornerRadius);
      const x1 = Math.min(RENDER_W - 1, cx + cornerRadius);
      const y0 = Math.max(0, cy - cornerRadius);
      const y1 = Math.min(RENDER_H - 1, cy + cornerRadius);
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const dist = Math.hypot(px - cx, py - cy);
          const spike =
            Math.sin((px + py) * 0.25) * 6 + Math.cos((px - py) * 0.18) * 5;
          if (dist < cornerRadius + spike) {
            const strength = 1 - dist / Math.max(1, cornerRadius + spike);
            buf.addLum(px, py, strength * frostLevel * 0.78);
          }
        }
      }
    }
  }

  if (ambientTempC < COLD_STRAIN_THRESHOLD_C) {
    // Crisp 1-bit cold-strain border ticks
    for (let px = 8; px < RENDER_W - 8; px += 16) {
      buf.fillRectBit(px, 3, 6, 1, 1);
      buf.fillRectBit(px, RENDER_H - 4, 6, 1, 1);
    }
  }

  // 13. Diegetic 1-Bit Selection Brackets on Focused / Hovered Prop
  const bounds = getCar2PropBounds();
  for (const b of bounds) {
    const isFocused = b.id === state.focusedPropId;
    const isHovered = b.id === hoveredPropId;
    if (!isFocused && !isHovered) continue;
    const pad = isFocused ? 2 : 0;
    const len = 7;
    const x0 = Math.max(1, b.x - pad);
    const y0 = Math.max(1, b.y - pad);
    const x1 = Math.min(RENDER_W - 2, b.x + b.w + pad);
    const y1 = Math.min(RENDER_H - 2, b.y + b.h + pad);

    // Corner reticles only (keeps 1-bit art clean and unobstructed)
    buf.drawLineBit(x0, y0, x0 + len, y0, 1);
    buf.drawLineBit(x0, y0, x0, y0 + len, 1);
    buf.drawLineBit(x1, y0, x1 - len, y0, 1);
    buf.drawLineBit(x1, y0, x1, y0 + len, 1);
    buf.drawLineBit(x0, y1, x0 + len, y1, 1);
    buf.drawLineBit(x0, y1, x0, y1 - len, 1);
    buf.drawLineBit(x1, y1, x1 - len, y1, 1);
    buf.drawLineBit(x1, y1, x1, y1 - len, 1);
  }

  // Flush to strict 1-bit ImageData
  const imgData = ctx.createImageData(RENDER_W, RENDER_H);
  buf.flushToImageData(imgData);
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Renders the 1-bit Bayer-dithered mechanical close-up inside the Vestibule Lock Overlay
 * (320 × 176): pneumatic pressure valve wheel, 3 brass dials, iron deadbolt, and frost crust.
 */
export function renderVestibuleLockCanvas(
  ctx: CanvasRenderingContext2D,
  state: Car2State,
  frameTick: number,
): void {
  const buf = lockBuffer;
  const lock = state.vestibuleLock;
  buf.clear(0.12);

  // Riveted bulkhead steel housing
  buf.strokeRectBit(4, 4, 312, 168, 1);
  buf.strokeRectBit(8, 8, 304, 160, 0);
  // Corner rivets
  [
    [14, 14],
    [305, 14],
    [14, 161],
    [305, 161],
  ].forEach(([rx, ry]) => {
    buf.fillCircleLum(rx, ry, 3, 0.85, false);
  });

  // Left: Pneumatic Pressure Valve Wheel (rotates deterministically with valve state)
  const vx = 64;
  const vy = 84;
  const valveAngle =
    lock.pressureValve === 'closed'
      ? 0
      : lock.pressureValve === 'bleed'
        ? Math.PI / 4
        : Math.PI / 2;

  buf.fillCircleLum(vx, vy, 30, 0.24, false);
  buf.strokeCircleBit(vx, vy, 30, 1);
  buf.strokeCircleBit(vx, vy, 25, 1);
  for (let i = 0; i < 4; i++) {
    const a = valveAngle + (i * Math.PI) / 2;
    buf.drawLineBit(
      vx,
      vy,
      vx + Math.cos(a) * 26,
      vy + Math.sin(a) * 26,
      1,
    );
  }
  buf.fillCircleLum(vx, vy, 7, 0.9, false);
  // Bleed hiss plumes when set to 'bleed'
  if (lock.pressureValve === 'bleed') {
    for (let i = 0; i < 14; i++) {
      const sx = vx + 30 + ((frameTick * 2 + i * 5) % 24);
      const sy = vy - 10 + ((i * 7) % 20);
      buf.setPixel(sx, sy, 1);
    }
  }

  // Center-Right: Three Brass Rotary Dial Drums
  const dialXs = [146, 200, 254];
  dialXs.forEach((dx, idx) => {
    buf.fillRectLum(dx - 18, 36, 36, 56, 0.26);
    buf.strokeRectBit(dx - 18, 36, 36, 56, 1);
    // Knurled brass notch grooves
    for (let ny = 42; ny < 88; ny += 6) {
      buf.drawLineBit(dx - 17, ny, dx - 12, ny, 1);
      buf.drawLineBit(dx + 12, ny, dx + 17, ny, 1);
    }
    // Highlight if dial matches known clue digit
    const isMatch = lock.brassDials[idx] === lock.targetDials[idx];
    if (isMatch && lock.unlocked) {
      buf.strokeRectBit(dx - 20, 34, 40, 60, 1);
    }
  });

  // Bottom: Heavy Horizontal Iron Deadbolt Bar
  const boltX = lock.deadboltCleared ? 124 : 168;
  buf.fillRectLum(120, 118, 174, 28, 0.06);
  buf.strokeRectBit(120, 118, 174, 28, 1);
  buf.fillRectLum(boltX, 123, 112, 18, 0.72);
  buf.strokeRectBit(boltX, 123, 112, 18, 1);
  buf.fillRectBit(boltX + 8, 127, 14, 10, 0); // Lever handle grip

  // Heavy Frost Crust Overlay when isFrozenShut === true
  if (lock.isFrozenShut) {
    for (let py = 104; py < 164; py++) {
      for (let px = 112; px < 304; px++) {
        const crystal =
          Math.sin(px * 0.24) * 0.35 + Math.cos(py * 0.31) * 0.35 + 0.48;
        if (crystal > 0.35) {
          buf.addLum(px, py, crystal * 0.65);
        }
      }
    }
  } else if (lock.deIcedTurnsRemaining > 0) {
    // Warm spirit-flame embers along bottom edge of deadbolt
    for (let i = 0; i < 20; i++) {
      const fx = 132 + ((i * 11 + frameTick) % 146);
      const fy = 152 - ((frameTick * 2 + i * 7) % 24);
      buf.setPixel(fx, fy, 1);
    }
  }

  const imgData = ctx.createImageData(320, 176);
  buf.flushToImageData(imgData);
  ctx.putImageData(imgData, 0, 0);
}
