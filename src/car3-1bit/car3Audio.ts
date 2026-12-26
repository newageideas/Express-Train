/**
 * Nightline 05 — Car 3 (Maintenance / Boiler Car)
 * Procedural Web Audio API Engine (Zero external assets)
 *
 * - Low rhythmic boiler rumble (low-passed brown noise + 44Hz hum)
 * - 3 band-pass filtered pressurized steam channels (Stage 1 / Stage 2 / Stage 3)
 * - Metallic clacks synced to valve turns, rail joints & overpressure ticks
 */

import type { Car3SimState } from './car3Simulation';

export class Car3ProceduralAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rumbleGain: GainNode | null = null;
  private rumbleFilter: BiquadFilterNode | null = null;
  private stage1Gain: GainNode | null = null;
  private stage2Gain: GainNode | null = null;
  private stage3Gain: GainNode | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private started = false;

  private lastRailClacks = 0;
  private lastValveClacks = 0;
  private lastWarningTicks = 0;

  public start(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.42;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Generate deterministic 3-second brown & pink noise buffers
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 3;
    const brownBuf = ctx.createBuffer(1, len, sampleRate);
    const pinkBuf = ctx.createBuffer(1, len, sampleRate);
    const brownData = brownBuf.getChannelData(0);
    const pinkData = pinkBuf.getChannelData(0);

    let seed = 0x13579bdf;
    const nextRand = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return ((seed >>> 0) / 4294967296) * 2 - 1;
    };

    let lastBrown = 0;
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = nextRand();
      lastBrown = (lastBrown + 0.024 * white) / 1.024;
      brownData[i] = Math.max(-1, Math.min(1, lastBrown * 3.1));

      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pinkData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11));
      b6 = white * 0.115926;
    }
    this.pinkNoiseBuffer = pinkBuf;

    // 1. Low rhythmic boiler rumble channel
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = brownBuf;
    rumbleSrc.loop = true;

    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 108;
    this.rumbleFilter = rumbleFilter;

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.34;
    this.rumbleGain = rumbleGain;

    rumbleSrc.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(master);
    rumbleSrc.start();

    // Subtle 44Hz boiler firebox drone
    const humOsc = ctx.createOscillator();
    humOsc.type = 'triangle';
    humOsc.frequency.value = 44;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.06;
    humOsc.connect(humGain);
    humGain.connect(master);
    humOsc.start();

    // 2. Three stage-specific band-pass filtered pressurized steam vent channels
    const createSteamBand = (freq: number, q: number): GainNode => {
      const src = ctx.createBufferSource();
      src.buffer = pinkBuf;
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = q;

      const g = ctx.createGain();
      g.gain.value = 0.0;

      src.connect(bp);
      bp.connect(g);
      g.connect(master);
      src.start();
      return g;
    };

    this.stage1Gain = createSteamBand(2150, 1.8); // High ceiling hiss wisps
    this.stage2Gain = createSteamBand(1040, 1.35); // Mid pipe billow
    this.stage3Gain = createSteamBand(480, 0.95); // Low heavy pressurized steam veil

    this.started = true;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public syncFromState(state: Car3SimState): void {
    if (!this.started || !this.ctx || !this.rumbleGain || !this.rumbleFilter) {
      this.lastRailClacks = state.railClackCount;
      this.lastValveClacks = state.valveClackCount;
      this.lastWarningTicks = state.warningTickCount;
      return;
    }

    const now = this.ctx.currentTime;
    const pressureFrac = state.boilerPressurePsi / 200;
    const speedFrac = state.speedKph / 120;

    // Boiler rumble intensifies with pressure & train speed
    this.rumbleFilter.frequency.setTargetAtTime(84 + pressureFrac * 78 + speedFrac * 24, now, 0.08);
    this.rumbleGain.gain.setTargetAtTime(0.18 + pressureFrac * 0.28 + speedFrac * 0.14, now, 0.08);

    // Stage-isolated steam vent hiss
    this.stage1Gain?.gain.setTargetAtTime(
      state.steam.stage1 * 0.22 + state.valveSurge.V1_MAIN * 0.18,
      now,
      0.06,
    );
    this.stage2Gain?.gain.setTargetAtTime(
      state.steam.stage2 * 0.28 + state.valveSurge.V2_BLEED * 0.2,
      now,
      0.06,
    );
    this.stage3Gain?.gain.setTargetAtTime(
      state.steam.stage3 * 0.34 + (state.emergencyBleed ? 0.18 : 0) + state.valveSurge.V3_AUX * 0.18,
      now,
      0.06,
    );

    // Trigger deterministic one-shot events when counters advance
    if (state.valveClackCount > this.lastValveClacks) {
      this.playValveClack();
    }
    this.lastValveClacks = state.valveClackCount;

    if (state.railClackCount > this.lastRailClacks && state.speedKph > 4) {
      this.playRailClack(speedFrac);
    }
    this.lastRailClacks = state.railClackCount;

    if (state.warningTickCount > this.lastWarningTicks) {
      this.playWarningTick();
    }
    this.lastWarningTicks = state.warningTickCount;
  }

  private playValveClack(): void {
    if (!this.ctx || !this.masterGain || !this.pinkNoiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // Metallic iron detent strike
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(112, now + 0.065);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);

    // Short pressurized valve hiss burst
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.pinkNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850;
    bp.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.22, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    nSrc.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    nSrc.start(now);
    nSrc.stop(now + 0.26);
  }

  private playRailClack(speedFrac: number): void {
    if (!this.ctx || !this.masterGain || !this.pinkNoiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const amp = 0.08 + speedFrac * 0.14;
    const pairGap = Math.max(0.07, 0.16 - speedFrac * 0.07);

    // Authentic double-axle bogie clack-clack
    [0, pairGap].forEach((offset) => {
      if (!this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 280 + offset * 900;
      bp.Q.value = 2.4;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(amp, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now + offset);
      src.stop(now + offset + 0.065);
    });
  }

  private playWarningTick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.045);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.started = false;
  }
}
