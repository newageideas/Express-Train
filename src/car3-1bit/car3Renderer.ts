/**
 * Nightline 05 — Car 3 (Maintenance / Boiler Car)
 * Strict 1-Bit Ordered 4x4 Bayer-Dithered Virtual Framebuffer Renderer
 *
 * - Virtual resolution: 480x270 integer-snapped pixels (zero anti-aliasing, zero blur).
 * - Every shaded surface, volumetric fog bank, light cone, and 3-stage steam stratum
 *   is quantized strictly to 2 colors through an ordered 4x4 Bayer matrix.
 * - All lines use integer Bresenham rasterization; all glyphs use a built-in pixel bitmap font.
 */

import {
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
  type Car3SimState,
  type PaletteMode,
  type ValveId,
} from './car3Simulation';

export type InteractiveZoneId =
  | 'V1_MAIN'
  | 'V2_BLEED'
  | 'V3_AUX'
  | 'THROTTLE'
  | 'BLEED_LEVER';

export interface InteractiveHitbox {
  id: InteractiveZoneId;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const CAR3_HITBOXES: readonly InteractiveHitbox[] = [
  { id: 'V1_MAIN', x: 30, y: 192, w: 54, h: 64 },
  { id: 'V2_BLEED', x: 106, y: 192, w: 54, h: 64 },
  { id: 'V3_AUX', x: 182, y: 192, w: 54, h: 64 },
  { id: 'THROTTLE', x: 274, y: 174, w: 96, h: 78 },
  { id: 'BLEED_LEVER', x: 378, y: 174, w: 90, h: 78 },
];

export function hitTestCar3Canvas(vx: number, vy: number): InteractiveHitbox | null {
  for (const box of CAR3_HITBOXES) {
    if (vx >= box.x && vx <= box.x + box.w && vy >= box.y && vy <= box.y + box.h) {
      return box;
    }
  }
  return null;
}

// Strict ordered 4x4 Bayer dithering matrix (normalized via (M + 0.5) / 16)
const BAYER_4X4 = new Float32Array([
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map((v) => (v + 0.5) / 16));

// Little-endian ABGR 32-bit packed colors for strict 1-bit 2-color output
function packAbgr(r: number, g: number, b: number): number {
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

const PALETTES: Record<PaletteMode, { off: number; on: number; offCss: string; onCss: string }> = {
  MONO: {
    off: packAbgr(0, 0, 0),
    on: packAbgr(255, 255, 255),
    offCss: '#000000',
    onCss: '#FFFFFF',
  },
  AMBER: {
    off: packAbgr(10, 5, 1),
    on: packAbgr(255, 182, 71),
    offCss: '#0A0501',
    onCss: '#FFB647',
  },
  PHOSPHOR: {
    off: packAbgr(3, 10, 5),
    on: packAbgr(126, 255, 156),
    offCss: '#030A05',
    onCss: '#7EFF9C',
  },
};

export function getPaletteCss(mode: PaletteMode): { offCss: string; onCss: string } {
  return PALETTES[mode];
}

// Compact crisp 3x5 / 4x5 uppercase & numeric bitmap font (row-major 4-bit masks per row)
const FONT_4X5: Record<string, number[]> = {
  '0': [0b0110, 0b1001, 0b1001, 0b1001, 0b0110],
  '1': [0b0100, 0b1100, 0b0100, 0b0100, 0b1110],
  '2': [0b1110, 0b0001, 0b0110, 0b1000, 0b1111],
  '3': [0b1110, 0b0001, 0b0110, 0b0001, 0b1110],
  '4': [0b1001, 0b1001, 0b1111, 0b0001, 0b0001],
  '5': [0b1111, 0b1000, 0b1110, 0b0001, 0b1110],
  '6': [0b0111, 0b1000, 0b1110, 0b1001, 0b0110],
  '7': [0b1111, 0b0001, 0b0010, 0b0100, 0b0100],
  '8': [0b0110, 0b1001, 0b0110, 0b1001, 0b0110],
  '9': [0b0110, 0b1001, 0b0111, 0b0001, 0b1110],
  A: [0b0110, 0b1001, 0b1111, 0b1001, 0b1001],
  B: [0b1110, 0b1001, 0b1110, 0b1001, 0b1110],
  C: [0b0111, 0b1000, 0b1000, 0b1000, 0b0111],
  D: [0b1110, 0b1001, 0b1001, 0b1001, 0b1110],
  E: [0b1111, 0b1000, 0b1110, 0b1000, 0b1111],
  F: [0b1111, 0b1000, 0b1110, 0b1000, 0b1000],
  G: [0b0111, 0b1000, 0b1011, 0b1001, 0b0111],
  H: [0b1001, 0b1001, 0b1111, 0b1001, 0b1001],
  I: [0b1110, 0b0100, 0b0100, 0b0100, 0b1110],
  J: [0b0011, 0b0001, 0b0001, 0b1001, 0b0110],
  K: [0b1001, 0b1010, 0b1100, 0b1010, 0b1001],
  L: [0b1000, 0b1000, 0b1000, 0b1000, 0b1111],
  M: [0b1001, 0b1111, 0b1111, 0b1001, 0b1001],
  N: [0b1001, 0b1101, 0b1011, 0b1001, 0b1001],
  O: [0b0110, 0b1001, 0b1001, 0b1001, 0b0110],
  P: [0b1110, 0b1001, 0b1110, 0b1000, 0b1000],
  Q: [0b0110, 0b1001, 0b1001, 0b1011, 0b0111],
  R: [0b1110, 0b1001, 0b1110, 0b1010, 0b1001],
  S: [0b0111, 0b1000, 0b0110, 0b0001, 0b1110],
  T: [0b1110, 0b0100, 0b0100, 0b0100, 0b0100],
  U: [0b1001, 0b1001, 0b1001, 0b1001, 0b0110],
  V: [0b1001, 0b1001, 0b1001, 0b0110, 0b0110],
  W: [0b1001, 0b1001, 0b1111, 0b1111, 0b1001],
  X: [0b1001, 0b0110, 0b0110, 0b0110, 0b1001],
  Y: [0b1001, 0b1001, 0b0110, 0b0100, 0b0100],
  Z: [0b1111, 0b0010, 0b0100, 0b1000, 0b1111],
  ':': [0b0000, 0b0100, 0b0000, 0b0100, 0b0000],
  '.': [0b0000, 0b0000, 0b0000, 0b0000, 0b0100],
  '-': [0b0000, 0b0000, 0b1110, 0b0000, 0b0000],
  '+': [0b0000, 0b0100, 0b1110, 0b0100, 0b0000],
  '/': [0b0001, 0b0010, 0b0100, 0b1000, 0b0000],
  '%': [0b1001, 0b0010, 0b0100, 0b1001, 0b0000],
  '[': [0b0110, 0b0100, 0b0100, 0b0100, 0b0110],
  ']': [0b0110, 0b0010, 0b0010, 0b0010, 0b0110],
  '_': [0b0000, 0b0000, 0b0000, 0b0000, 0b1111],
  '!': [0b0100, 0b0100, 0b0100, 0b0000, 0b0100],
  ' ': [0b0000, 0b0000, 0b0000, 0b0000, 0b0000],
};

// Deterministic integer hash for procedural pine trees, bare branches, and steam pockets
function hashInt(n: number): number {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = x ^ (x >>> 16);
  return (x >>> 0) / 4294967296;
}

// Fast smooth 2D value noise for deterministic fog & steam strata (evaluated per integer pixel)
function valueNoise2D(ix: number, iy: number, seed: number): number {
  const x0 = Math.floor(ix);
  const y0 = Math.floor(iy);
  const fx = ix - x0;
  const fy = iy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hashInt(x0 * 374761393 + y0 * 668265263 + seed);
  const n10 = hashInt((x0 + 1) * 374761393 + y0 * 668265263 + seed);
  const n01 = hashInt(x0 * 374761393 + (y0 + 1) * 668265263 + seed);
  const n11 = hashInt((x0 + 1) * 374761393 + (y0 + 1) * 668265263 + seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

/**
 * Reusable 1-Bit Virtual Framebuffer Renderer for Car 3.
 * Zero per-frame heap allocations during render().
 */
export class Car3BayerRenderer {
  private readonly width = VIRTUAL_WIDTH;
  private readonly height = VIRTUAL_HEIGHT;
  private readonly lumBuf = new Float32Array(VIRTUAL_WIDTH * VIRTUAL_HEIGHT);
  // 0 = Bayer-dither lumBuf, 1 = force OFF (pure black), 2 = force ON (pure white)
  private readonly crispBuf = new Uint8Array(VIRTUAL_WIDTH * VIRTUAL_HEIGHT);
  private imageData: ImageData | null = null;
  private pixels32: Uint32Array | null = null;

  public render(
    ctx: CanvasRenderingContext2D,
    state: Car3SimState,
    hoveredZone: InteractiveZoneId | null = null,
  ): void {
    const W = this.width;
    const H = this.height;
    if (!this.imageData || this.imageData.width !== W || this.imageData.height !== H) {
      this.imageData = ctx.createImageData(W, H);
      this.pixels32 = new Uint32Array(this.imageData.data.buffer);
    }

    // Clear buffers
    this.lumBuf.fill(0.06);
    this.crispBuf.fill(0);

    // Subtle vertical rail vibration jolt (strictly integer snapped: 0 or ±1 px)
    const railJolt =
      state.speedKph > 12 && state.railClackPhase < 0.09
        ? 1
        : 0;

    // 1. Background interior shell (steel bulkhead walls, ceiling arch, iron grating floor)
    this.drawInteriorArchitecture(state, railJolt);

    // 2. Right-hand ONE-SIDED exterior train windows + 3-layer tree parallax + volumetric Bayer fog
    this.drawOneSidedWindowsAndParallax(state, railJolt);

    // 3. Left-hand heavy boiler drum, firebox ember grate, vertical risers & 4 animated analog dials
    this.drawBoilerWallAndDials(state, railJolt);

    // 4. Lower interactive 3-valve manifold + Throttle Quadrant + Emergency Bleed Lever
    this.drawValveManifoldAndLevers(state, hoveredZone, railJolt);

    // 5. Overhead conduit pipes, hanging cage lamps & lighting cones
    this.drawOverheadPipesAndCageLamps(state, railJolt);

    // 6. Three-stage valve-driven overhead steam ceiling strata (Stage 1, Stage 2, Stage 3)
    this.drawThreeStageSteamCeiling(state);

    // 7. Overpressure warning strobe beacon (>160 PSI)
    if (state.overpressureActive) {
      this.drawWarningBeacon(state, railJolt);
    }

    // 8. Minimal diegetic bottom rail strip & optional deterministic debug readout ([D])
    this.drawBottomDiegeticStrip(state);
    if (state.showDebug) {
      this.drawDebugOverlay(state);
    }

    // 9. Final Strict 1-Bit 4x4 Ordered Bayer Quantization Pass (2 colors ONLY!)
    const pal = PALETTES[state.palette];
    const out = this.pixels32!;
    const lum = this.lumBuf;
    const crisp = this.crispBuf;
    const bias = state.bayerBias;

    for (let y = 0; y < H; y++) {
      const rowOff = y * W;
      const bayerRow = (y & 3) << 2;
      for (let x = 0; x < W; x++) {
        const idx = rowOff + x;
        const c = crisp[idx];
        if (c === 1) {
          out[idx] = pal.off;
        } else if (c === 2) {
          out[idx] = pal.on;
        } else {
          const threshold = BAYER_4X4[bayerRow | (x & 3)];
          const v = lum[idx] + bias;
          out[idx] = v > threshold ? pal.on : pal.off;
        }
      }
    }

    ctx.imageSmoothingEnabled = false;
    ctx.putImageData(this.imageData, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // LOW-LEVEL INTEGER-SNAPPED PIXEL PRIMITIVES (ZERO ANTI-ALIASING)
  // ---------------------------------------------------------------------------
  private setLum(x: number, y: number, v: number): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    const idx = iy * this.width + ix;
    this.lumBuf[idx] = v;
    this.crispBuf[idx] = 0;
  }

  private addLum(x: number, y: number, delta: number): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    const idx = iy * this.width + ix;
    const next = this.lumBuf[idx] + delta;
    this.lumBuf[idx] = next < 0 ? 0 : next > 1 ? 1 : next;
  }

  private setCrisp(x: number, y: number, on: boolean): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    this.crispBuf[iy * this.width + ix] = on ? 2 : 1;
  }

  private fillRectLum(x: number, y: number, w: number, h: number, lumVal: number): void {
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.width, Math.round(x + w));
    const y1 = Math.min(this.height, Math.round(y + h));
    for (let py = y0; py < y1; py++) {
      const row = py * this.width;
      for (let px = x0; px < x1; px++) {
        this.lumBuf[row + px] = lumVal;
        this.crispBuf[row + px] = 0;
      }
    }
  }

  private fillRectCrisp(x: number, y: number, w: number, h: number, on: boolean): void {
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.width, Math.round(x + w));
    const y1 = Math.min(this.height, Math.round(y + h));
    const code = on ? 2 : 1;
    for (let py = y0; py < y1; py++) {
      const row = py * this.width;
      for (let px = x0; px < x1; px++) {
        this.crispBuf[row + px] = code;
      }
    }
  }

  private strokeRectCrisp(x: number, y: number, w: number, h: number, on: boolean): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = Math.round(x + w - 1);
    const y1 = Math.round(y + h - 1);
    this.drawLineBresenham(x0, y0, x1, y0, on);
    this.drawLineBresenham(x0, y1, x1, y1, on);
    this.drawLineBresenham(x0, y0, x0, y1, on);
    this.drawLineBresenham(x1, y0, x1, y1, on);
  }

  /** Integer Bresenham line algorithm for razor-sharp 1-bit needles, spokes & pipes */
  private drawLineBresenham(
    x0In: number,
    y0In: number,
    x1In: number,
    y1In: number,
    on: boolean,
  ): void {
    let x0 = Math.round(x0In);
    let y0 = Math.round(y0In);
    const x1 = Math.round(x1In);
    const y1 = Math.round(y1In);

    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;

    for (let guard = 0; guard < 1200; guard++) {
      this.setCrisp(x0, y0, on);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  /** Integer Midpoint Circle rasterizer */
  private drawCircleCrisp(cxIn: number, cyIn: number, rIn: number, on: boolean): void {
    const cx = Math.round(cxIn);
    const cy = Math.round(cyIn);
    const r = Math.max(0, Math.round(rIn));
    let x = r;
    let y = 0;
    let err = 1 - x;

    while (x >= y) {
      this.setCrisp(cx + x, cy + y, on);
      this.setCrisp(cx + y, cy + x, on);
      this.setCrisp(cx - y, cy + x, on);
      this.setCrisp(cx - x, cy + y, on);
      this.setCrisp(cx - x, cy - y, on);
      this.setCrisp(cx - y, cy - x, on);
      this.setCrisp(cx + y, cy - x, on);
      this.setCrisp(cx + x, cy - y, on);
      y++;
      if (err < 0) {
        err += 2 * y + 1;
      } else {
        x--;
        err += 2 * (y - x + 1);
      }
    }
  }

  private fillCircleLum(cxIn: number, cyIn: number, rIn: number, lumVal: number): void {
    const cx = Math.round(cxIn);
    const cy = Math.round(cyIn);
    const r = Math.max(0, Math.round(rIn));
    const r2 = r * r;
    const y0 = Math.max(0, cy - r);
    const y1 = Math.min(this.height - 1, cy + r);
    const x0 = Math.max(0, cx - r);
    const x1 = Math.min(this.width - 1, cx + r);
    for (let py = y0; py <= y1; py++) {
      const dy = py - cy;
      const row = py * this.width;
      for (let px = x0; px <= x1; px++) {
        const dx = px - cx;
        if (dx * dx + dy * dy <= r2) {
          this.lumBuf[row + px] = lumVal;
          this.crispBuf[row + px] = 0;
        }
      }
    }
  }

  private drawRivet(x: number, y: number): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    this.setCrisp(ix, iy, true);
    this.setCrisp(ix + 1, iy, true);
    this.setCrisp(ix, iy + 1, false);
    this.setCrisp(ix + 1, iy + 1, false);
  }

  /** Crisp 4x5 integer-snapped pixel bitmap text */
  private drawText(text: string, x: number, y: number, on = true): void {
    let cursorX = Math.round(x);
    const baseY = Math.round(y);
    const upper = text.toUpperCase();

    for (let i = 0; i < upper.length; i++) {
      const glyph = FONT_4X5[upper[i]] ?? FONT_4X5[' '];
      for (let row = 0; row < 5; row++) {
        const bits = glyph[row];
        if (bits & 8) this.setCrisp(cursorX, baseY + row, on);
        if (bits & 4) this.setCrisp(cursorX + 1, baseY + row, on);
        if (bits & 2) this.setCrisp(cursorX + 2, baseY + row, on);
        if (bits & 1) this.setCrisp(cursorX + 3, baseY + row, on);
      }
      cursorX += 5;
    }
  }

  private drawCenteredText(text: string, cx: number, y: number, on = true): void {
    const widthPx = Math.max(0, text.length * 5 - 1);
    this.drawText(text, Math.round(cx - widthPx / 2), y, on);
  }

  // ---------------------------------------------------------------------------
  // 1. INTERIOR ARCHITECTURE (RIVETED STEEL BULKHEADS, ARCHED CEILING, GRATE FLOOR)
  // ---------------------------------------------------------------------------
  private drawInteriorArchitecture(state: Car3SimState, jolt: number): void {
    const W = this.width;
    const lamp = state.lampIntensity;

    // Arched riveted ceiling vault (y: 0..48)
    for (let y = 0; y < 48; y++) {
      const archShade = 0.08 + (y / 48) * 0.14 * lamp;
      const row = y * W;
      for (let x = 0; x < W; x++) {
        const curve = Math.abs((x - W * 0.5) / (W * 0.5));
        this.lumBuf[row + x] = archShade * (1.0 - curve * 0.45);
      }
    }

    // Ceiling riveted structural ribs every 64px
    for (let rx = 24; rx < W; rx += 64) {
      this.fillRectLum(rx, 0, 5, 48, 0.24 * lamp);
      this.drawLineBresenham(rx, 0, rx, 48, false);
      this.drawLineBresenham(rx + 4, 0, rx + 4, 48, true);
      for (let ry = 6; ry < 44; ry += 10) {
        this.drawRivet(rx + 2, ry);
      }
    }

    // Main cabin steel wall panels (y: 48..252)
    for (let y = 48; y < 252; y++) {
      const row = y * W;
      const vShade = y < 172 ? 0.14 + (1 - (y - 48) / 124) * 0.16 : 0.11 + (1 - (y - 172) / 80) * 0.08;
      for (let x = 0; x < W; x++) {
        // Horizontal falloff from overhead hanging cage lamps at x=160 and x=368
        const d1 = Math.abs(x - 160) / 170;
        const d2 = Math.abs(x - 368) / 170;
        const pool = Math.max(0, 1 - d1 * d1) * 0.22 + Math.max(0, 1 - d2 * d2) * 0.18;
        this.lumBuf[row + x] = Math.min(0.62, (vShade + pool) * lamp);
      }
    }

    // Center structural bulkhead divider stanchion separating Left Boiler/Manifold from Right Window Wall
    const divX = 259;
    this.fillRectLum(divX - 3, 46 + jolt, 7, 208, 0.28 * lamp);
    this.drawLineBresenham(divX - 3, 46 + jolt, divX - 3, 254, false);
    this.drawLineBresenham(divX + 3, 46 + jolt, divX + 3, 254, true);
    for (let ry = 56; ry < 246; ry += 14) {
      this.drawRivet(divX - 1, ry + jolt);
    }

    // Horizontal heavy iron cornice belt at y=47 and dado rail at y=168
    this.fillRectLum(0, 45 + jolt, W, 4, 0.34 * lamp);
    this.drawLineBresenham(0, 45 + jolt, W - 1, 45 + jolt, true);
    this.drawLineBresenham(0, 49 + jolt, W - 1, 49 + jolt, false);

    this.fillRectLum(262, 166 + jolt, W - 262, 5, 0.36 * lamp);
    this.drawLineBresenham(262, 166 + jolt, W - 1, 166 + jolt, true);
    this.drawLineBresenham(262, 171 + jolt, W - 1, 171 + jolt, false);

    // Lower riveted wainscot panel seams on right-hand side below windows
    for (let wx = 266; wx < W - 4; wx += 52) {
      this.drawLineBresenham(wx, 172 + jolt, wx, 250, false);
      this.drawLineBresenham(wx + 1, 172 + jolt, wx + 1, 250, true);
    }

    // Metal diamond-grate floor edge at y: 252..256
    this.fillRectLum(0, 250, W, 6, 0.16 * lamp);
    this.drawLineBresenham(0, 250, W - 1, 250, true);
    for (let gx = 4; gx < W; gx += 12) {
      this.drawLineBresenham(gx, 251, gx + 4, 255, false);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. ONE-SIDED RIGHT-HAND WINDOWS + 3-LAYER TREE PARALLAX + VOLUMETRIC FOG
  // ---------------------------------------------------------------------------
  private drawOneSidedWindowsAndParallax(state: Car3SimState, jolt: number): void {
    const winTop = 54 + jolt;
    const winBot = 158 + jolt;
    const winH = winBot - winTop;
    const windows = [
      { x0: 272, x1: 331 },
      { x0: 339, x1: 398 },
      { x0: 406, x1: 468 },
    ];

    // Integer pixel-snapped scroll offsets driven deterministically by train speed
    const farOff = Math.round(state.parallax.farPx);
    const midOff = Math.round(state.parallax.midPx);
    const nearOff = Math.round(state.parallax.nearPx);
    const fogOff = Math.round(state.parallax.fogPx);

    // Heavy recessed dark window bay frame around all 3 right-hand windows
    this.fillRectLum(266, winTop - 4, 208, winH + 10, 0.08);
    this.strokeRectCrisp(266, winTop - 4, 208, winH + 10, false);
    this.strokeRectCrisp(267, winTop - 3, 206, winH + 8, true);

    for (const win of windows) {
      const wW = win.x1 - win.x0;
      // Outer recessed bevel & riveted window frame
      this.strokeRectCrisp(win.x0 - 2, winTop - 2, wW + 4, winH + 4, false);
      this.strokeRectCrisp(win.x0 - 1, winTop - 1, wW + 2, winH + 2, true);

      // Render each pixel strictly inside the window pane
      for (let py = winTop; py < winBot; py++) {
        const vNorm = (py - winTop) / winH; // 0 = sky top, 1 = ground plane bottom
        const row = py * this.width;

        // Layer 0: Night sky gradient (brighter cold moonlit band near horizon, pitch dark zenith)
        const skyLum = 0.05 + Math.pow(vNorm, 1.5) * 0.24;

        for (let px = win.x0; px < win.x1; px++) {
          let lum = skyLum;

          // --- LAYER 1: FAR TREELINE SILHOUETTE (0.15x train speed) ---
          const fx = px + farOff;
          // Sparse jagged pines composed from deterministic sawtooth spire cells
          const pineCell = Math.floor(fx / 14);
          const pineLocal = ((fx % 14) + 14) % 14;
          const pineSeed = hashInt(pineCell * 911 + 17);
          const hasPine = pineSeed > 0.28;
          let farRidgeY = winTop + 58 + Math.round(Math.sin(fx * 0.045) * 6);
          if (hasPine) {
            const peakH = 14 + Math.round(pineSeed * 24);
            const distFromPeak = Math.abs(pineLocal - 7);
            const jagged = ((pineLocal * 3 + pineCell) & 1) * 2;
            const spireY = farRidgeY - Math.max(0, peakH - distFromPeak * 3 - jagged);
            if (spireY < farRidgeY) farRidgeY = spireY;
          }
          if (py >= farRidgeY) {
            lum = 0.03; // Dark silhouette far treeline
          }

          // --- LAYER 2: MID TREELINE TRUNKS & BARE BRANCHES (0.45x train speed) ---
          const mx = px + midOff;
          const trunkCell = Math.floor(mx / 26);
          const trunkLocal = ((mx % 26) + 26) % 26;
          const trunkRand = hashInt(trunkCell * 1931 + 73);
          let isMidTree = false;
          if (trunkRand > 0.32) {
            const trunkCenter = 6 + Math.floor(trunkRand * 12);
            const trunkHalfW = trunkRand > 0.72 ? 2 : 1;
            const trunkTopY = winTop + 14 + Math.floor(hashInt(trunkCell * 409) * 22);
            if (py >= trunkTopY && Math.abs(trunkLocal - trunkCenter) <= trunkHalfW) {
              isMidTree = true;
            }
            // Occasional bare angled branches jutting off mid-ground trunks
            if (!isMidTree && py >= trunkTopY + 6 && py <= winTop + 68) {
              const bSide = trunkRand > 0.6 ? 1 : -1;
              const bx = (trunkLocal - trunkCenter) * bSide;
              if (bx > 0 && bx <= 9) {
                const branchY1 = trunkTopY + 14 - Math.floor(bx * 0.55);
                const branchY2 = trunkTopY + 34 - Math.floor(bx * 0.45);
                if (Math.abs(py - branchY1) <= 0 || Math.abs(py - branchY2) <= 0) {
                  isMidTree = true;
                }
              }
            }
          }
          if (isMidTree) {
            lum = 0.015;
          }

          // --- VOLUMETRIC BAYER-DITHERED FOG BANK (Multi-octave wave modulated by depth) ---
          // Denser near the ground plane (vNorm -> 1.0), thinner toward the treeline canopy
          const depthFactor = Math.max(0, (vNorm - 0.24) / 0.76);
          const depthCurve = depthFactor * depthFactor;
          const fogX1 = (px + fogOff) * 0.042;
          const fogX2 = (px + Math.round(fogOff * 1.45)) * 0.095;
          const fogY1 = py * 0.075;
          const n1 = valueNoise2D(fogX1, fogY1, 101);
          const n2 = valueNoise2D(fogX2, py * 0.13, 307);
          const wave = Math.sin(fogX1 * 1.3 + py * 0.08) * 0.5 + 0.5;
          const fogDensity = (n1 * 0.52 + n2 * 0.28 + wave * 0.2) * depthCurve;
          // Fog illuminates through the dark treeline via Bayer dithering without ever leaving 1-bit
          lum = Math.min(0.88, lum + fogDensity * 0.72);

          // --- LAYER 3: NEAR TELEGRAPH POLES & FOREGROUND TRUNKS (1.0x train speed) ---
          const nx = px + nearOff;
          const nearCell = Math.floor(nx / 170);
          const nearLocal = ((nx % 170) + 170) % 170;
          const isTelegraphPole = (nearCell & 1) === 0;
          let isForegroundOccluder = false;

          if (isTelegraphPole) {
            // Telegraph pole shaft (5px wide) + horizontal crossarm + insulators
            if (nearLocal >= 20 && nearLocal <= 24) {
              isForegroundOccluder = true;
            } else if (py >= winTop + 18 && py <= winTop + 21 && nearLocal >= 8 && nearLocal <= 36) {
              isForegroundOccluder = true;
            }
            // Sagging telegraph wire spanning between poles
            const wireU = nearLocal / 170;
            const wireY = winTop + 21 + Math.round(Math.sin(wireU * Math.PI) * 14);
            if (py === wireY) {
              isForegroundOccluder = true;
            }
          } else {
            // Thick fast foreground pine trunk sweep occluder (9px wide)
            if (nearLocal >= 62 && nearLocal <= 70) {
              isForegroundOccluder = true;
            }
          }

          if (isForegroundOccluder) {
            this.crispBuf[row + px] = 1; // Solid pitch-black foreground sweep
          } else {
            this.lumBuf[row + px] = lum;
            this.crispBuf[row + px] = 0;
          }
        }
      }

      // Subtle diagonal 1px window glass condensation glint (top-left of each pane)
      this.drawLineBresenham(win.x0 + 5, winTop + 14, win.x0 + 15, winTop + 4, true);
      this.drawLineBresenham(win.x0 + 11, winTop + 16, win.x0 + 18, winTop + 9, true);

      // Lower sill condensation rivets
      this.drawRivet(win.x0 + 4, winBot + 3);
      this.drawRivet(win.x1 - 6, winBot + 3);
    }

    // Volumetric fog wisps drifting faintly across the lower steel window sills (y: 150..168)
    for (let py = winBot - 8; py < winBot + 10; py++) {
      if (py < 0 || py >= this.height) continue;
      const sillDist = 1 - Math.abs(py - winBot) / 10;
      const row = py * this.width;
      for (let px = 266; px < 474; px++) {
        if (this.crispBuf[row + px] === 1) continue;
        const wisp = valueNoise2D((px + Math.round(fogOff * 0.72)) * 0.06, py * 0.14, 521);
        if (wisp > 0.44) {
          this.lumBuf[row + px] = Math.min(0.84, this.lumBuf[row + px] + (wisp - 0.44) * 0.9 * sillDist);
          this.crispBuf[row + px] = 0;
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 3. LEFT-HAND CAST-IRON BOILER DRUM + FOUR ANIMATED INDUSTRIAL ANALOG DIALS
  // ---------------------------------------------------------------------------
  private drawBoilerWallAndDials(state: Car3SimState, jolt: number): void {
    const lamp = state.lampIntensity;

    // Far-left Heavy Cylindrical Cast-Iron Boiler Drum (x: 0..64, y: 48..250)
    for (let y = 48; y < 250; y++) {
      const row = y * this.width;
      for (let x = 0; x < 62; x++) {
        // Cylindrical specular rim lighting along curved iron drum
        const nx = (x - 24) / 38;
        const cyl = Math.max(0.04, 0.34 * (1 - nx * nx) * lamp);
        this.lumBuf[row + x] = cyl;
        this.crispBuf[row + x] = 0;
      }
    }
    // Crisp iron drum outer edge + horizontal bolted compression bands
    this.drawLineBresenham(62, 48, 62, 250, false);
    this.drawLineBresenham(63, 48, 63, 250, true);
    for (const by of [76, 118, 162, 206]) {
      this.fillRectLum(0, by + jolt, 62, 6, 0.42 * lamp);
      this.drawLineBresenham(0, by + jolt, 62, by + jolt, true);
      this.drawLineBresenham(0, by + 6 + jolt, 62, by + 6 + jolt, false);
      for (let rx = 8; rx < 58; rx += 14) {
        this.drawRivet(rx, by + 2 + jolt);
      }
    }

    // Flickering Firebox Inspection Slit Grate (x: 12..46, y: 128..154)
    const fireFlicker = 0.58 + (state.boilerPressurePsi / 200) * 0.36 + (state.lastPrngSample - 0.5) * 0.14;
    this.fillRectLum(12, 128 + jolt, 36, 26, Math.min(0.96, fireFlicker));
    this.strokeRectCrisp(11, 127 + jolt, 38, 28, false);
    this.strokeRectCrisp(10, 126 + jolt, 40, 30, true);
    // Cast-iron firebox grate bars
    for (let gx = 16; gx <= 44; gx += 6) {
      this.drawLineBresenham(gx, 128 + jolt, gx, 153 + jolt, false);
      this.drawLineBresenham(gx + 1, 128 + jolt, gx + 1, 153 + jolt, false);
    }

    // Main Riveted Instrument Bulkhead Backing Plate (x: 68..252, y: 52..184)
    this.fillRectLum(68, 52 + jolt, 184, 132, 0.14 * lamp);
    this.strokeRectCrisp(68, 52 + jolt, 184, 132, false);
    this.strokeRectCrisp(69, 53 + jolt, 182, 130, true);
    this.drawRivet(72, 56 + jolt);
    this.drawRivet(246, 56 + jolt);
    this.drawRivet(72, 178 + jolt);
    this.drawRivet(246, 178 + jolt);

    // FOUR ANIMATED INDUSTRIAL ANALOG DIALS (2x2 riveted bulkhead bank)
    // Dial 1: Boiler Pressure (PSI, 0-200, redline > 160)
    this.drawAnalogDial({
      cx: 115,
      cy: 84 + jolt,
      radius: 23,
      value: state.boilerPressurePsi,
      min: 0,
      max: 200,
      jitterRad: state.dialJitter.pressure,
      title: 'BOILER',
      unit: 'PSI',
      readout: `${Math.round(state.boilerPressurePsi)}`,
      backlight: state.dialBacklight,
      dangerStartFrac: 160 / 200,
      warningFlash: state.warningStrobeOn,
    });

    // Dial 2: Air Bank (BAR, 0-12)
    this.drawAnalogDial({
      cx: 205,
      cy: 84 + jolt,
      radius: 23,
      value: state.airBankBar,
      min: 0,
      max: 12,
      jitterRad: state.dialJitter.airBank,
      title: state.compressorActive ? 'AIR CMP' : 'AIR BNK',
      unit: 'BAR',
      readout: state.airBankBar.toFixed(1),
      backlight: state.dialBacklight,
      dangerStartFrac: null,
      warningFlash: state.airBankBar < 3.4 && (state.tick & 16) === 0,
    });

    // Dial 3: Speed (KPH, 0-120)
    this.drawAnalogDial({
      cx: 115,
      cy: 148 + jolt,
      radius: 23,
      value: state.speedKph,
      min: 0,
      max: 120,
      jitterRad: state.dialJitter.speed,
      title: 'SPEED',
      unit: 'KPH',
      readout: `${Math.round(state.speedKph)}`,
      backlight: state.dialBacklight,
      dangerStartFrac: 96 / 120,
      warningFlash: false,
    });

    // Dial 4: Line Voltage (V, 0-600)
    this.drawAnalogDial({
      cx: 205,
      cy: 148 + jolt,
      radius: 23,
      value: state.lineVoltageV,
      min: 0,
      max: 600,
      jitterRad: state.dialJitter.voltage,
      title: 'VOLTAGE',
      unit: 'V',
      readout: `${Math.round(state.lineVoltageV)}`,
      backlight: state.dialBacklight,
      dangerStartFrac: null,
      warningFlash: state.lineVoltageV < 380 && (state.tick & 8) === 0,
    });
  }

  private drawAnalogDial(opts: {
    cx: number;
    cy: number;
    radius: number;
    value: number;
    min: number;
    max: number;
    jitterRad: number;
    title: string;
    unit: string;
    readout: string;
    backlight: number;
    dangerStartFrac: number | null;
    warningFlash: boolean;
  }): void {
    const {
      cx,
      cy,
      radius,
      value,
      min,
      max,
      jitterRad,
      title,
      unit,
      readout,
      backlight,
      dangerStartFrac,
      warningFlash,
    } = opts;

    // Outer heavy iron bezel plate & 4 mounting rivets
    this.fillCircleLum(cx, cy, radius + 3, 0.24 * Math.max(0.35, backlight));
    this.drawCircleCrisp(cx, cy, radius + 3, false);
    this.drawCircleCrisp(cx, cy, radius + 2, true);
    this.drawCircleCrisp(cx, cy, radius, false);

    // Backlit dial face (dims deterministically under brownouts and Stage 3 steam!)
    const faceLum = warningFlash
      ? 0.94
      : Math.max(0.18, Math.min(0.88, 0.22 + backlight * 0.66));
    this.fillCircleLum(cx, cy, radius - 1, faceLum);

    // 240-degree sweep from -210 deg (7 o'clock) to +30 deg (5 o'clock)
    const startAng = (-210 * Math.PI) / 180;
    const sweepAng = (240 * Math.PI) / 180;

    // Dithered dark danger/redline zone arc on Boiler Pressure (>160 PSI) & Speed (>96 KPH)
    if (dangerStartFrac !== null) {
      const a0 = startAng + dangerStartFrac * sweepAng;
      const a1 = startAng + sweepAng;
      for (let step = 0; step <= 26; step++) {
        const ang = a0 + ((a1 - a0) * step) / 26;
        for (let rr = radius - 5; rr <= radius - 2; rr++) {
          const px = Math.round(cx + Math.cos(ang) * rr);
          const py = Math.round(cy + Math.sin(ang) * rr);
          // Checkerboard 1-bit redline hazard hatch
          this.setCrisp(px, py, ((px + py) & 1) === 0 ? false : warningFlash);
        }
      }
    }

    // Integer-snapped radial tick marks (9 major ticks around the 240° arc)
    const tickCount = 8;
    for (let i = 0; i <= tickCount; i++) {
      const ang = startAng + (i / tickCount) * sweepAng;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const innerR = i % 2 === 0 ? radius - 6 : radius - 4;
      const outerR = radius - 2;
      this.drawLineBresenham(
        cx + cosA * innerR,
        cy + sinA * innerR,
        cx + cosA * outerR,
        cy + sinA * outerR,
        false,
      );
    }

    // Unit stamp inside lower half of dial face
    this.drawCenteredText(unit, cx, cy + 7, false);

    // Rotated 1-bit Bresenham needle with counterweight tail & vibration tremor
    const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
    const needleAng = startAng + frac * sweepAng + jitterRad;
    const tipX = Math.round(cx + Math.cos(needleAng) * (radius - 4));
    const tipY = Math.round(cy + Math.sin(needleAng) * (radius - 4));
    const tailX = Math.round(cx - Math.cos(needleAng) * 5);
    const tailY = Math.round(cy - Math.sin(needleAng) * 5);

    // Subtle 1px highlight halo under needle tip on dark faces, then bold black needle
    this.drawLineBresenham(tailX, tailY, tipX, tipY, false);
    this.drawLineBresenham(cx, cy, tipX, tipY, false);

    // Center pivot hub nut
    this.fillRectCrisp(cx - 2, cy - 2, 5, 5, false);
    this.setCrisp(cx, cy, true);

    // Embossed nameplate & crisp numeric readout right beneath dial
    const plateY = cy + radius + 4;
    this.fillRectCrisp(cx - 34, plateY, 68, 7, false);
    this.drawCenteredText(`${title} ${readout}`, cx, plateY + 1, true);
  }

  // ---------------------------------------------------------------------------
  // 4. INTERACTIVE 3-VALVE MANIFOLD + THROTTLE QUADRANT + EMERGENCY BLEED LEVER
  // ---------------------------------------------------------------------------
  private drawValveManifoldAndLevers(
    state: Car3SimState,
    hoveredZone: InteractiveZoneId | null,
    jolt: number,
  ): void {
    const lamp = state.lampIntensity;

    // Horizontal heavy flanged steam manifold header pipe across left-lower bulkhead
    const pipeY = 215 + jolt;
    this.fillRectLum(62, pipeY, 194, 12, 0.34 * lamp);
    this.fillRectLum(62, pipeY + 2, 194, 3, 0.62 * lamp); // top specular pipe highlight
    this.drawLineBresenham(62, pipeY, 255, pipeY, true);
    this.drawLineBresenham(62, pipeY + 12, 255, pipeY + 12, false);

    // 3 Interactive Industrial Handwheel Valves (V1_MAIN, V2_BLEED, V3_AUX)
    const valveSpecs: { id: ValveId; cx: number; key: string; short: string }[] = [
      { id: 'V1_MAIN', cx: 57, key: '1', short: 'V1' },
      { id: 'V2_BLEED', cx: 133, key: '2', short: 'V2' },
      { id: 'V3_AUX', cx: 209, key: '3', short: 'V3' },
    ];

    for (const vs of valveSpecs) {
      const cy = 221 + jolt;
      const pos = state.valves[vs.id];
      const ang = state.valveAngleRad[vs.id];
      const surge = state.valveSurge[vs.id];
      const hovered = hoveredZone === vs.id;

      // Vertical steam riser stub going upward from manifold behind handwheel
      this.fillRectLum(vs.cx - 4, 186 + jolt, 9, 34, 0.30 * lamp);
      this.drawLineBresenham(vs.cx - 4, 186 + jolt, vs.cx - 4, 214 + jolt, true);
      this.drawLineBresenham(vs.cx + 4, 186 + jolt, vs.cx + 4, 214 + jolt, false);
      // Pipe flange collar
      this.fillRectCrisp(vs.cx - 8, 194 + jolt, 17, 4, false);
      this.drawLineBresenham(vs.cx - 8, 194 + jolt, vs.cx + 8, 194 + jolt, true);

      // Pressurized steam-jet hiss cone blasting upward from flange when PARTIAL/OPEN or surging
      const jetPower = (pos === 'OPEN' ? 0.85 : pos === 'PARTIAL' ? 0.42 : 0) + surge * 0.65;
      if (jetPower > 0.08) {
        const jetH = Math.round(12 + jetPower * 22);
        for (let dy = 0; dy < jetH; dy++) {
          const py = 193 + jolt - dy;
          if (py < 0) break;
          const spread = 2 + Math.round((dy / jetH) * 11);
          for (let dx = -spread; dx <= spread; dx++) {
            const px = vs.cx + dx;
            const n = valueNoise2D(px * 0.25, (py + state.tick * 1.6) * 0.22, vs.cx);
            const falloff = (1 - dy / jetH) * (1 - Math.abs(dx) / (spread + 1));
            if (n * falloff * jetPower > 0.12) {
              this.addLum(px, py, 0.68 * falloff * jetPower);
            }
          }
        }
      }

      // Spoked cast-iron handwheel (radius 18px, 6 integer Bresenham spokes)
      const r = 18;
      // Dark shadow rim + bright outer rim
      this.drawCircleCrisp(vs.cx + 1, cy + 1, r, false);
      this.drawCircleCrisp(vs.cx, cy, r, true);
      this.drawCircleCrisp(vs.cx, cy, r - 1, true);
      this.drawCircleCrisp(vs.cx, cy, r - 2, false);

      // 6 rotating spokes
      for (let s = 0; s < 6; s++) {
        const sa = ang + (s * Math.PI) / 3;
        const ex = Math.round(vs.cx + Math.cos(sa) * (r - 2));
        const ey = Math.round(cy + Math.sin(sa) * (r - 2));
        this.drawLineBresenham(vs.cx, cy, ex, ey, true);
      }
      // Center valve stem hex nut
      this.fillRectCrisp(vs.cx - 3, cy - 3, 7, 7, false);
      this.fillRectCrisp(vs.cx - 2, cy - 2, 5, 5, true);
      this.setCrisp(vs.cx, cy, false);

      // Crisp state placard below valve wheel
      const stateTag = pos === 'OPEN' ? 'OPEN' : pos === 'PARTIAL' ? 'PART' : 'CLSD';
      const labelBgOn = pos === 'OPEN' || hovered;
      this.fillRectCrisp(vs.cx - 25, 241 + jolt, 50, 8, labelBgOn);
      this.strokeRectCrisp(vs.cx - 25, 241 + jolt, 50, 8, !labelBgOn);
      this.drawCenteredText(`[${vs.key}]${vs.short}:${stateTag}`, vs.cx, 243 + jolt, !labelBgOn);

      // Crisp 1-bit targeting corner brackets on hover
      if (hovered) {
        this.drawCornerBrackets(vs.cx - 24, cy - 22, 48, 44);
      }
    }

    // --- LOWER RIGHT CONTROL DECK: THROTTLE QUADRANT + EMERGENCY BLEED LEVER ---
    // 1. Throttle Speed Override Quadrant (x: 276..368, y: 176..248)
    const tx0 = 278;
    const ty0 = 178 + jolt;
    const thHovered = hoveredZone === 'THROTTLE';
    this.fillRectLum(tx0, ty0, 88, 68, 0.16 * lamp);
    this.strokeRectCrisp(tx0, ty0, 88, 68, false);
    this.strokeRectCrisp(tx0 + 1, ty0 + 1, 86, 66, true);

    this.drawCenteredText('THROTTLE [W/S]', tx0 + 44, ty0 + 4, true);

    // Quadrant vertical slot & 9 notched detents
    const slotX = tx0 + 28;
    const slotTop = ty0 + 15;
    const slotBot = ty0 + 55;
    this.fillRectCrisp(slotX - 2, slotTop, 5, slotBot - slotTop + 1, false);
    for (let n = 0; n <= 8; n++) {
      const ny = Math.round(slotBot - (n / 8) * (slotBot - slotTop));
      this.drawLineBresenham(slotX + 4, ny, slotX + (n % 2 === 0 ? 11 : 8), ny, true);
    }
    // Mechanical lever handle positioned strictly at integer Y
    const handleY = Math.round(slotBot - state.throttle * (slotBot - slotTop));
    this.drawLineBresenham(slotX, slotBot, slotX, handleY, true);
    this.fillRectCrisp(slotX - 10, handleY - 3, 21, 6, true);
    this.strokeRectCrisp(slotX - 10, handleY - 3, 21, 6, false);

    // Numeric throttle % readout
    this.drawText(`${Math.round(state.throttle * 100)}%`, tx0 + 50, ty0 + 28, true);
    this.drawText('CLICK', tx0 + 50, ty0 + 42, true);
    this.drawText('NOTCH', tx0 + 50, ty0 + 50, true);
    if (thHovered) {
      this.drawCornerBrackets(tx0 - 2, ty0 - 2, 92, 72);
    }

    // 2. Emergency Pneumatic Bleed Lever (x: 380..466, y: 178..246)
    const bx0 = 382;
    const by0 = 178 + jolt;
    const blHovered = hoveredZone === 'BLEED_LEVER';
    const bleedOn = state.emergencyBleed;
    this.fillRectLum(bx0, by0, 84, 68, (bleedOn ? 0.36 : 0.16) * lamp);
    this.strokeRectCrisp(bx0, by0, 84, 68, false);
    this.strokeRectCrisp(bx0 + 1, by0 + 1, 82, 66, true);

    this.drawCenteredText('EMERG BLEED', bx0 + 42, by0 + 4, true);

    // Lever pivot & animated mechanical throw arm
    const pivX = bx0 + 42;
    const pivY = by0 + 46;
    const leverAng = -Math.PI * 0.78 + state.bleedLeverPos * (Math.PI * 0.56);
    const armX = Math.round(pivX + Math.cos(leverAng) * 26);
    const armY = Math.round(pivY + Math.sin(leverAng) * 26);
    // Hazard striped base arc
    this.drawCircleCrisp(pivX, pivY, 6, true);
    this.fillRectCrisp(pivX - 3, pivY - 3, 7, 7, false);
    // Heavy double-pixel Bresenham lever shaft + grip knob
    this.drawLineBresenham(pivX, pivY, armX, armY, true);
    this.drawLineBresenham(pivX + 1, pivY, armX + 1, armY, true);
    this.fillRectCrisp(armX - 4, armY - 3, 9, 7, bleedOn ? false : true);
    this.strokeRectCrisp(armX - 4, armY - 3, 9, 7, bleedOn ? true : false);

    // Bleed status badge
    this.fillRectCrisp(bx0 + 6, by0 + 55, 72, 9, bleedOn);
    this.drawCenteredText(
      bleedOn ? 'BLEEDING!' : '[SPACE/B] OFF',
      bx0 + 42,
      by0 + 57,
      !bleedOn,
    );

    if (blHovered) {
      this.drawCornerBrackets(bx0 - 2, by0 - 2, 88, 72);
    }
  }

  private drawCornerBrackets(x: number, y: number, w: number, h: number): void {
    const L = 6;
    const x1 = x + w - 1;
    const y1 = y + h - 1;
    this.drawLineBresenham(x, y, x + L, y, true);
    this.drawLineBresenham(x, y, x, y + L, true);
    this.drawLineBresenham(x1, y, x1 - L, y, true);
    this.drawLineBresenham(x1, y, x1, y + L, true);
    this.drawLineBresenham(x, y1, x + L, y1, true);
    this.drawLineBresenham(x, y1, x, y1 - L, true);
    this.drawLineBresenham(x1, y1, x1 - L, y1, true);
    this.drawLineBresenham(x1, y1, x1, y1 - L, true);
  }

  // ---------------------------------------------------------------------------
  // 5. OVERHEAD CONDUIT PIPES & HANGING WIRE-CAGE INDUSTRIAL LAMPS
  // ---------------------------------------------------------------------------
  private drawOverheadPipesAndCageLamps(state: Car3SimState, jolt: number): void {
    const W = this.width;
    const lamp = state.lampIntensity;

    // 3 Horizontal overhead steam conduit pipes running across the upper vault
    const pipeYs = [12, 24, 35];
    for (let i = 0; i < pipeYs.length; i++) {
      const py = pipeYs[i] + jolt;
      const h = i === 1 ? 6 : 4;
      this.fillRectLum(0, py, W, h, 0.24 * lamp);
      this.drawLineBresenham(0, py, W - 1, py, true);
      this.drawLineBresenham(0, py + h, W - 1, py + h, false);
      // Pipe coupling clamps every 76px
      for (let cx = 36 + i * 18; cx < W; cx += 76) {
        this.fillRectCrisp(cx, py - 1, 4, h + 2, false);
        this.drawLineBresenham(cx + 1, py - 1, cx + 1, py + h, true);
      }
    }

    // Two Hanging Wire-Cage Industrial Lamps (obscured dynamically by Stage 2 steam!)
    const lampPositions = [160, 368];
    const lampObscure = 1 - state.steam.stage2 * 0.55;
    const effectiveLamp = lamp * lampObscure;

    for (const lx of lampPositions) {
      const ly = 36 + jolt;
      // Conduit drop rod
      this.drawLineBresenham(lx, 0, lx, ly - 5, false);
      this.drawLineBresenham(lx + 1, 0, lx + 1, ly - 5, true);

      // Conical Bayer-dithered light glow halo radiating downward from cage bulb
      const haloR = Math.round(28 + effectiveLamp * 36);
      for (let dy = -6; dy < haloR; dy++) {
        const py = ly + dy;
        if (py < 0 || py >= this.height) continue;
        const spread = Math.round(12 + Math.max(0, dy) * 1.35);
        const row = py * W;
        for (let dx = -spread; dx <= spread; dx++) {
          const px = lx + dx;
          if (px < 0 || px >= W) continue;
          if (this.crispBuf[row + px] !== 0) continue;
          const dist = Math.hypot(dx * 0.72, dy);
          if (dist < haloR) {
            const falloff = (1 - dist / haloR) * (1 - dist / haloR);
            this.lumBuf[row + px] = Math.min(1.0, this.lumBuf[row + px] + falloff * 0.52 * effectiveLamp);
          }
        }
      }

      // Metal lamp shade hood + glowing cage bulb
      this.fillRectCrisp(lx - 9, ly - 5, 19, 3, false);
      this.drawLineBresenham(lx - 9, ly - 5, lx + 9, ly - 5, true);
      this.fillCircleLum(lx, ly + 2, 5, Math.min(1.0, 0.35 + effectiveLamp * 0.85));
      this.drawCircleCrisp(lx, ly + 2, 6, false);
      // Wire guard ribs
      this.drawLineBresenham(lx - 3, ly - 2, lx - 3, ly + 7, false);
      this.drawLineBresenham(lx + 3, ly - 2, lx + 3, ly + 7, false);
    }
  }

  // ---------------------------------------------------------------------------
  // 6. THREE-STAGE VALVE-DRIVEN OVERHEAD STEAM CEILING STRATA
  // ---------------------------------------------------------------------------
  private drawThreeStageSteamCeiling(state: Car3SimState): void {
    const W = this.width;
    const { stage1, stage2, stage3, scroll1Px, scroll2Px, scroll3Px, drop1Px, drop2Px, drop3Px } =
      state.steam;

    // --- STAGE 1: HIGH CEILING VENT LAYER (Top 15%, y: 0 .. 10 + drop1Px) ---
    // Thin, fast horizontal Bayer-dithered wisps clinging to the riveted arch ceiling (V1_MAIN)
    if (stage1 > 0.02) {
      const yMax1 = Math.min(46, Math.round(8 + drop1Px));
      const sx1 = Math.round(scroll1Px);
      for (let y = 0; y < yMax1; y++) {
        const yFrac = y / Math.max(1, yMax1);
        const env = (1 - yFrac * yFrac) * stage1;
        const row = y * W;
        for (let x = 0; x < W; x++) {
          const n = valueNoise2D((x + sx1) * 0.045, y * 0.16, 701);
          const streak = Math.sin((x + sx1) * 0.06 + y * 0.25) * 0.5 + 0.5;
          const density = (n * 0.65 + streak * 0.35) * env;
          if (density > 0.18) {
            this.lumBuf[row + x] = Math.min(0.98, this.lumBuf[row + x] + (density - 0.14) * 1.15);
            this.crispBuf[row + x] = 0;
          }
        }
      }
    }

    // --- STAGE 2: MID OVERHEAD PIPE LAYER (15%–38%, y: 26 .. 44 + drop2Px) ---
    // Dense billowing pockets descending around overhead pipes & obscuring hanging lamps (V2_BLEED + pressure)
    if (stage2 > 0.03) {
      const yStart2 = 24;
      const yMax2 = Math.min(112, Math.round(40 + drop2Px));
      const sx2 = Math.round(scroll2Px);
      for (let y = yStart2; y < yMax2; y++) {
        const t = (y - yStart2) / Math.max(1, yMax2 - yStart2);
        // Smooth pocket bell curve peaking right around overhead pipes & cage lamps
        const env = Math.sin(t * Math.PI) * stage2;
        const row = y * W;
        for (let x = 0; x < W; x++) {
          const n1 = valueNoise2D((x + sx2) * 0.032, y * 0.055, 809);
          const n2 = valueNoise2D((x - Math.round(sx2 * 0.6)) * 0.07, y * 0.09, 853);
          const pocket = (n1 * 0.65 + n2 * 0.35) * env;
          if (pocket > 0.22) {
            // Dense billowing steam overrides crisp background lines inside thick pockets
            const boost = (pocket - 0.18) * 1.35;
            this.lumBuf[row + x] = Math.min(0.98, this.lumBuf[row + x] * 0.45 + boost);
            if (pocket > 0.32) {
              this.crispBuf[row + x] = 0;
            }
          }
        }
      }
    }

    // --- STAGE 3: LOW DROP CURTAIN LAYER (38%–65%, y: 78 .. 92 + drop3Px) ---
    // Heavy descending steam veil encroaching on window sightlines & dimming dial backlights (V3_AUX / overpressure)
    if (stage3 > 0.04) {
      const yStart3 = 74;
      const yMax3 = Math.min(180, Math.round(90 + drop3Px));
      const sx3 = Math.round(scroll3Px);
      for (let y = yStart3; y < yMax3; y++) {
        const t = (y - yStart3) / Math.max(1, yMax3 - yStart3);
        const env = (t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8) * stage3;
        const row = y * W;
        for (let x = 0; x < W; x++) {
          const n1 = valueNoise2D((x + sx3) * 0.024, y * 0.042, 919);
          const n2 = valueNoise2D((x + Math.round(sx3 * 1.35)) * 0.058, y * 0.08, 977);
          const curtain = (n1 * 0.62 + n2 * 0.38) * env;
          if (curtain > 0.20) {
            // Thick white-dithered rolling curtain obscuring mid sightlines while preserving crisp dial needles
            const veil = Math.min(0.95, 0.28 + (curtain - 0.18) * 1.18);
            this.lumBuf[row + x] = Math.max(this.lumBuf[row + x], veil);
            if (curtain > 0.34 && x > 258) {
              // Encroach heavily across window sightlines
              this.crispBuf[row + x] = 0;
            }
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 7. OVERPRESSURE 1-BIT WARNING STROBE BEACON (>160 PSI)
  // ---------------------------------------------------------------------------
  private drawWarningBeacon(state: Car3SimState, jolt: number): void {
    const cx = 259;
    const cy = 54 + jolt;
    const on = state.warningStrobeOn;

    this.fillRectCrisp(cx - 5, cy - 5, 11, 11, false);
    this.strokeRectCrisp(cx - 5, cy - 5, 11, 11, true);
    if (on) {
      this.fillRectCrisp(cx - 3, cy - 3, 7, 7, true);
      // Radial crisp 1-bit warning strobe rays
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4;
        this.drawLineBresenham(
          cx + Math.cos(ang) * 7,
          cy + Math.sin(ang) * 7,
          cx + Math.cos(ang) * 16,
          cy + Math.sin(ang) * 16,
          true,
        );
      }
      // Crisp top warning banner
      const msg = state.ventLockWarning ? '! VENT-LOCK OVERPRESSURE !' : '! BOILER REDLINE >160 PSI !';
      this.fillRectCrisp(154, 4, 172, 9, true);
      this.drawCenteredText(msg, 240, 6, false);
    }
  }

  // ---------------------------------------------------------------------------
  // 8. DIEGETIC 1-BIT BOTTOM STRIP & DETERMINISTIC DEBUG READOUT ([D])
  // ---------------------------------------------------------------------------
  private drawBottomDiegeticStrip(state: Car3SimState): void {
    const y0 = 257;
    this.fillRectCrisp(0, y0, this.width, 13, false);
    this.drawLineBresenham(0, y0, this.width - 1, y0, true);

    const leftText = `NIGHTLINE 05 CAR 3  PSI:${Math.round(state.boilerPressurePsi)} BAR:${state.airBankBar.toFixed(1)} KPH:${Math.round(state.speedKph)} V:${Math.round(state.lineVoltageV)}`;
    this.drawText(leftText, 6, y0 + 4, true);

    const rightText = `[1/2/3]VLV [SPC]BLD [D]DBG:${state.showDebug ? 'ON' : 'OF'}`;
    this.drawText(rightText, this.width - rightText.length * 5 - 4, y0 + 4, true);
  }

  private drawDebugOverlay(state: Car3SimState): void {
    const x = 6;
    const y = 6;
    const w = 228;
    const h = 76;

    this.fillRectCrisp(x, y, w, h, false);
    this.strokeRectCrisp(x, y, w, h, true);
    this.strokeRectCrisp(x + 2, y + 2, w - 4, h - 4, true);

    const lines = [
      `CAR 3 DETERMINISTIC STATE  T:${state.tick}`,
      `SEED:${state.seed.toString(16).toUpperCase()}  PRNG:${state.lastPrngSample.toFixed(4)}`,
      `V1:${state.valves.V1_MAIN.padEnd(7)} V2:${state.valves.V2_BLEED.padEnd(7)} V3:${state.valves.V3_AUX}`,
      `STEAM S1:${state.steam.stage1.toFixed(2)}  S2:${state.steam.stage2.toFixed(2)}  S3:${state.steam.stage3.toFixed(2)}`,
      `PSI:${state.boilerPressurePsi.toFixed(1)} BAR:${state.airBankBar.toFixed(1)} KPH:${state.speedKph.toFixed(1)} V:${Math.round(state.lineVoltageV)}`,
      `BAYER:${state.bayerBias.toFixed(2)} LAMP:${state.lampIntensity.toFixed(2)} OCCL:${state.parallax.nearOcclusion.toFixed(2)}`,
      `BLEED:${state.emergencyBleed ? 'OPEN' : 'CLSD'} THR:${Math.round(state.throttle * 100)}% PAL:${state.palette}`,
    ];

    for (let i = 0; i < lines.length; i++) {
      this.drawText(lines[i], x + 6, y + 6 + i * 9, true);
    }
  }
}
