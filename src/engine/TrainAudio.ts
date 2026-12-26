/**
 * Procedural Web Audio API Train, Boiler & Physiological Horror Acoustics Engine.
 * - Rhythmic rail-joint clackety-clack & bogie rumble
 * - Physiological Sensory Strip: drops rail clatter & cabin hum sharply before anomaly/entity surges,
 *   tightens spatial low-pass filter, and introduces a tense double-beat heartbeat pulse
 * - Muffled acoustics when inside Car 3's pipe crawlspace or under Car 4's sleeper bunks
 * - Sliding cabin door track sound & Car 5 pneumatic emergency brake deceleration
 */
export class TrainAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private acousticsFilter: BiquadFilterNode | null = null;
  private rumbleGain: GainNode | null = null;
  private steamHissGain: GainNode | null = null;
  private stationBuzzGain: GainNode | null = null;
  private entityDroneGain: GainNode | null = null;
  private entityOscB: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isMuted = false;
  private isStarted = false;
  private clackTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private entityProximity = 0.2;
  private sensoryStrip = 0; // 0.0 -> 1.0 physiological horror vacuum
  private activeSteamValves = 0;
  private inMuffledSpace = false;
  private inStationMode = false;
  private trainHalted = false;
  private stepCount = 0;

  public start(): void {
    if (this.isStarted) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
    } catch {
      return;
    }

    this.isStarted = true;
    const now = this.ctx.currentTime;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.isMuted ? 0.0001 : 0.44, now);
    this.masterGain.connect(this.ctx.destination);

    // Master cabin acoustic filter: tightens during muffled crawlspace/under-berth OR physiological sensory strip
    this.acousticsFilter = this.ctx.createBiquadFilter();
    this.acousticsFilter.type = 'lowpass';
    this.acousticsFilter.frequency.setValueAtTime(14000, now);
    this.acousticsFilter.Q.setValueAtTime(0.85, now);
    this.acousticsFilter.connect(this.masterGain);

    this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.0);

    // 1. Continuous Bogie Rumble (drops sharply during sensory strip or train halt!)
    this.rumbleGain = this.ctx.createGain();
    this.rumbleGain.gain.setValueAtTime(0.36, now);
    this.rumbleGain.connect(this.acousticsFilter);

    const rumbleNoise = this.ctx.createBufferSource();
    rumbleNoise.buffer = this.noiseBuffer;
    rumbleNoise.loop = true;
    const rumbleLow = this.ctx.createBiquadFilter();
    rumbleLow.type = 'lowpass';
    rumbleLow.frequency.setValueAtTime(94, now);
    rumbleNoise.connect(rumbleLow);
    rumbleLow.connect(this.rumbleGain);
    rumbleNoise.start(now);

    const bogieOsc = this.ctx.createOscillator();
    bogieOsc.type = 'triangle';
    bogieOsc.frequency.setValueAtTime(44, now);
    const bogieGain = this.ctx.createGain();
    bogieGain.gain.setValueAtTime(0.15, now);
    bogieOsc.connect(bogieGain);
    bogieGain.connect(this.rumbleGain);
    bogieOsc.start(now);

    // 2. Continuous Steam Relief Valve Hiss Bus (Car 3)
    this.steamHissGain = this.ctx.createGain();
    this.steamHissGain.gain.setValueAtTime(0.0001, now);
    this.steamHissGain.connect(this.acousticsFilter);

    const steamNoise = this.ctx.createBufferSource();
    steamNoise.buffer = this.noiseBuffer;
    steamNoise.loop = true;
    const steamBand = this.ctx.createBiquadFilter();
    steamBand.type = 'bandpass';
    steamBand.frequency.setValueAtTime(2400, now);
    steamBand.Q.setValueAtTime(1.1, now);
    steamNoise.connect(steamBand);
    steamBand.connect(this.steamHissGain);
    steamNoise.start(now);

    // 3. Entity Proximity Sub-Harmonic Drone (bypasses acousticsFilter so it stays intimate during sensory strip!)
    this.entityDroneGain = this.ctx.createGain();
    this.entityDroneGain.gain.setValueAtTime(0.0001, now);
    this.entityDroneGain.connect(this.masterGain);

    const droneLow = this.ctx.createBiquadFilter();
    droneLow.type = 'lowpass';
    droneLow.frequency.setValueAtTime(190, now);
    droneLow.connect(this.entityDroneGain);

    const oscA = this.ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(62.0, now);
    oscA.connect(droneLow);
    oscA.start(now);

    this.entityOscB = this.ctx.createOscillator();
    this.entityOscB.type = 'sine';
    this.entityOscB.frequency.setValueAtTime(63.8, now);
    this.entityOscB.connect(droneLow);
    this.entityOscB.start(now);

    // 4. Station Platform Fluorescent 120Hz Ballast Hum (active only when additive Station Layer opens)
    this.stationBuzzGain = this.ctx.createGain();
    this.stationBuzzGain.gain.setValueAtTime(0.0001, now);
    this.stationBuzzGain.connect(this.masterGain);

    const buzzBand = this.ctx.createBiquadFilter();
    buzzBand.type = 'bandpass';
    buzzBand.frequency.setValueAtTime(240, now);
    buzzBand.Q.setValueAtTime(3.2, now);
    buzzBand.connect(this.stationBuzzGain);

    const buzzOsc = this.ctx.createOscillator();
    buzzOsc.type = 'sawtooth';
    buzzOsc.frequency.setValueAtTime(120, now);
    buzzOsc.connect(buzzBand);
    buzzOsc.start(now);

    this.applyAcousticEnvelope();
    this.setSteamValveLevel(this.activeSteamValves);
    this.scheduleNextClackCycle();
    this.scheduleNextHeartbeat();
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 0x12345678;
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const white = ((seed >>> 0) / 4294967295) * 2 - 1;
      data[i] = (lastOut + 0.12 * white) / 1.12;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    return buffer;
  }

  private applyAcousticEnvelope(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Deliberate Sensory Strip or Station Dock: duck cabin bogie rumble sharply
    if (this.rumbleGain) {
      const targetRumble =
        this.trainHalted || this.inStationMode
          ? 0.012
          : Math.max(0.025, 0.36 * (1 - this.sensoryStrip * 0.88));
      this.rumbleGain.gain.setTargetAtTime(targetRumble, now, 0.32);
    }

    if (this.stationBuzzGain) {
      this.stationBuzzGain.gain.setTargetAtTime(
        this.inStationMode ? 0.055 : 0.0001,
        now,
        0.35,
      );
    }

    // Tighten spatial frequency response when muffled OR during physiological sensory strip
    if (this.acousticsFilter) {
      let cutoff = 14000;
      if (this.inMuffledSpace) cutoff = Math.min(cutoff, 600);
      if (this.sensoryStrip > 0.05) {
        const stripCutoff = 14000 * Math.pow(1 - this.sensoryStrip * 0.86, 2.2) + 460;
        cutoff = Math.min(cutoff, stripCutoff);
      }
      this.acousticsFilter.frequency.setTargetAtTime(cutoff, now, 0.22);
    }

    // Sub-harmonic presence drone rises cleanly with entityProximity & sensoryStrip
    if (this.entityDroneGain && this.entityOscB) {
      const droneVol =
        (Math.pow(this.entityProximity, 1.45) * 0.14 + this.sensoryStrip * 0.11) *
        (this.trainHalted ? 0.35 : 1.0);
      this.entityDroneGain.gain.setTargetAtTime(Math.max(0.0001, droneVol), now, 0.4);
      this.entityOscB.frequency.setTargetAtTime(
        62.8 + this.entityProximity * 2.8 + this.sensoryStrip * 1.9,
        now,
        0.4,
      );
    }
  }

  private scheduleNextClackCycle(): void {
    if (!this.isStarted) return;
    const runCycle = () => {
      if (!this.ctx || this.ctx.state !== 'running') {
        this.clackTimer = window.setTimeout(runCycle, 400);
        return;
      }
      // Drop rail clatter sharply during physiological sensory strip, station stop, or full train halt
      const railGainScale =
        this.trainHalted || this.inStationMode
          ? 0
          : Math.max(0.06, 1 - this.sensoryStrip * 0.92);

      if (railGainScale > 0.02) {
        const now = this.ctx.currentTime;
        this.triggerRailHit(now + 0.0, 0.24 * railGainScale, 175);
        this.triggerRailHit(now + 0.145, 0.19 * railGainScale, 210);
        this.triggerRailHit(now + 0.44, 0.22 * railGainScale, 165);
        this.triggerRailHit(now + 0.585, 0.17 * railGainScale, 198);
        this.stepCount += 1;
      }

      this.clackTimer = window.setTimeout(runCycle, 1220);
    };
    this.clackTimer = window.setTimeout(runCycle, 120);
  }

  private scheduleNextHeartbeat(): void {
    if (!this.isStarted) return;
    const beat = () => {
      if (
        this.ctx &&
        this.ctx.state === 'running' &&
        !this.isMuted &&
        this.sensoryStrip > 0.12
      ) {
        const now = this.ctx.currentTime;
        const amp = Math.min(0.24, 0.06 + this.sensoryStrip * 0.19);
        this.triggerHeartThump(now, amp, 54);
        this.triggerHeartThump(now + 0.19, amp * 0.72, 46);
      }
      // Faster pulse as sensoryStrip intensifies (1050ms -> 640ms)
      const interval = Math.round(1050 - this.sensoryStrip * 410);
      this.heartbeatTimer = window.setTimeout(beat, interval);
    };
    this.heartbeatTimer = window.setTimeout(beat, 900);
  }

  private triggerHeartThump(time: number, amplitude: number, freq: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(28, time + 0.13);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(amplitude, time + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private triggerRailHit(time: number, amplitude: number, baseFreq: number): void {
    if (!this.ctx || !this.acousticsFilter || !this.noiseBuffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(baseFreq, time);
    band.Q.setValueAtTime(3.0, time);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, amplitude), time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);

    src.connect(band);
    band.connect(env);
    env.connect(this.acousticsFilter);
    src.start(time, (this.stepCount * 0.17) % 1.4, 0.14);
  }

  public setCrawlspaceMuffle(muffled: boolean): void {
    if (this.inMuffledSpace === muffled) return;
    this.inMuffledSpace = muffled;
    this.applyAcousticEnvelope();
  }

  public setSensoryStrip(level: number): void {
    const clamped = Math.max(0, Math.min(1, level));
    if (Math.abs(clamped - this.sensoryStrip) < 0.01) return;
    this.sensoryStrip = clamped;
    this.applyAcousticEnvelope();
  }

  public setTrainHalted(halted: boolean): void {
    if (this.trainHalted === halted) return;
    this.trainHalted = halted;
    this.applyAcousticEnvelope();
  }

  public setStationMode(active: boolean): void {
    if (this.inStationMode === active) return;
    this.inStationMode = active;
    this.applyAcousticEnvelope();
  }

  public playStationPneumaticHiss(opening: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Heavy compressed-air vacuum hiss
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(opening ? 2400 : 1800, now);
    bp.frequency.exponentialRampToValueAtTime(opening ? 520 : 900, now + 1.15);
    bp.Q.setValueAtTime(0.95, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0, 1.3);

    // Heavy bulkhead bolt clunk
    this.triggerRailHit(now + (opening ? 0.02 : 0.92), 0.36, opening ? 105 : 92);
  }

  public playBrakeScreechToHalt(): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    // 1. High-pitched metallic rail-flange brake screech sweeping down to standstill
    const screechOscA = this.ctx.createOscillator();
    screechOscA.type = 'sawtooth';
    screechOscA.frequency.setValueAtTime(2180, now);
    screechOscA.frequency.exponentialRampToValueAtTime(1420, now + 1.15);
    screechOscA.frequency.exponentialRampToValueAtTime(540, now + 2.35);

    const screechOscB = this.ctx.createOscillator();
    screechOscB.type = 'triangle';
    screechOscB.frequency.setValueAtTime(2295, now);
    screechOscB.frequency.exponentialRampToValueAtTime(1490, now + 1.15);
    screechOscB.frequency.exponentialRampToValueAtTime(585, now + 2.35);

    const screechBp = this.ctx.createBiquadFilter();
    screechBp.type = 'bandpass';
    screechBp.frequency.setValueAtTime(2200, now);
    screechBp.frequency.exponentialRampToValueAtTime(680, now + 2.35);
    screechBp.Q.setValueAtTime(7.5, now);

    const screechGain = this.ctx.createGain();
    screechGain.gain.setValueAtTime(0.0001, now);
    screechGain.gain.linearRampToValueAtTime(0.11, now + 0.14);
    screechGain.gain.setValueAtTime(0.095, now + 1.45);
    screechGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.45);

    screechOscA.connect(screechBp);
    screechOscB.connect(screechBp);
    screechBp.connect(screechGain);
    screechGain.connect(this.masterGain);
    screechOscA.start(now);
    screechOscB.start(now);
    screechOscA.stop(now + 2.5);
    screechOscB.stop(now + 2.5);

    // 2. Heavy iron friction grind + compressed air brake exhaust
    const grindSrc = this.ctx.createBufferSource();
    grindSrc.buffer = this.noiseBuffer;
    const grindBp = this.ctx.createBiquadFilter();
    grindBp.type = 'bandpass';
    grindBp.frequency.setValueAtTime(1650, now);
    grindBp.frequency.exponentialRampToValueAtTime(340, now + 2.4);
    grindBp.Q.setValueAtTime(1.8, now);

    const grindGain = this.ctx.createGain();
    grindGain.gain.setValueAtTime(0.0001, now);
    grindGain.gain.linearRampToValueAtTime(0.28, now + 0.18);
    grindGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.55);

    grindSrc.connect(grindBp);
    grindBp.connect(grindGain);
    grindGain.connect(this.masterGain);
    grindSrc.start(now, 0, 2.6);

    // 3. Final heavy bogie stop lurch & pneumatic subway door slide hiss
    this.triggerRailHit(now + 2.15, 0.34, 88);
    this.triggerRailHit(now + 2.32, 0.22, 118);
  }

  public playPayphoneChime(): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Dual-tone vintage handset dial/ring chime
    [440, 480].forEach((freq) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.03);
      g.gain.setValueAtTime(0.055, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  public setSteamValveLevel(openCount: number, isCar3 = true): void {
    this.activeSteamValves = isCar3 ? openCount : 0;
    if (!this.ctx || !this.steamHissGain) return;
    const now = this.ctx.currentTime;
    const target =
      this.activeSteamValves <= 0
        ? 0.0001
        : Math.min(0.24, 0.075 * this.activeSteamValves);
    this.steamHissGain.gain.setTargetAtTime(target, now, 0.25);
  }

  public playFootstep(surface: 'catwalk' | 'crawlspace' | 'standard'): void {
    if (!this.ctx || !this.acousticsFilter || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filt = this.ctx.createBiquadFilter();
    filt.type = surface === 'catwalk' ? 'bandpass' : 'lowpass';
    filt.frequency.setValueAtTime(
      surface === 'catwalk' ? 1450 : surface === 'crawlspace' ? 260 : 540,
      now,
    );
    filt.Q.setValueAtTime(surface === 'catwalk' ? 4.5 : 1.0, now);

    const g = this.ctx.createGain();
    const amp = surface === 'catwalk' ? 0.14 : surface === 'crawlspace' ? 0.035 : 0.06;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.acousticsFilter);
    src.start(now, 0.2, 0.11);
  }

  public playSlidingDoor(): void {
    if (!this.ctx || !this.acousticsFilter || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, now);
    bp.frequency.linearRampToValueAtTime(320, now + 0.34);
    bp.Q.setValueAtTime(2.6, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.acousticsFilter);
    src.start(now, 0.1, 0.38);
  }

  public playLightFlickerTick(intensity = 0.7): void {
    if (!this.ctx || !this.acousticsFilter || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;
    const amp = Math.max(0.015, Math.min(0.095, 0.055 * intensity));

    // Crisp fluorescent/incandescent ballast relay tick + subtle 120Hz filament arc snap
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3400, now);
    bp.Q.setValueAtTime(6.0, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.acousticsFilter);
    src.start(now, (this.stepCount * 0.23) % 1.3, 0.06);

    const hum = this.ctx.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(120, now);
    const hg = this.ctx.createGain();
    hg.gain.setValueAtTime(0.0001, now);
    hg.gain.linearRampToValueAtTime(amp * 0.45, now + 0.008);
    hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    hum.connect(hg);
    hg.connect(this.acousticsFilter);
    hum.start(now);
    hum.stop(now + 0.1);
  }

  public playEmergencyBrake(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, now);
    bp.frequency.exponentialRampToValueAtTime(380, now + 2.1);
    bp.Q.setValueAtTime(1.6, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0, 2.3);
  }

  public playDetentSnap(): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Crisp steel detent click
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, now);
    bp.Q.setValueAtTime(5.2, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0.12, 0.06);

    // Subtle brass quadrant ring
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.045);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.0001, now);
    og.gain.linearRampToValueAtTime(0.09, now + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playLatchClunk(): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Heavy dull metallic locked-guard thud
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(142, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(360, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);

    this.triggerRailHit(now + 0.01, 0.22, 130);
  }

  public playPneumaticUnlock(): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Sharp pneumatic solenoid release puff
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2900, now);
    bp.frequency.exponentialRampToValueAtTime(980, now + 0.38);
    bp.Q.setValueAtTime(1.4, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0.05, 0.45);

    // Double brass spring cover flip click
    this.triggerRailHit(now + 0.04, 0.16, 480);
    this.triggerRailHit(now + 0.16, 0.14, 620);
  }

  public playBrakePipeHiss(): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600, now);
    bp.frequency.exponentialRampToValueAtTime(720, now + 1.05);
    bp.Q.setValueAtTime(1.05, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0, 1.2);
  }

  public playCouplerRelease(): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Heavy iron knuckle-pin slam & resonant rail-coupler clang
    [98, 184, 312].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.56, now + 0.55);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18 / (idx + 1), now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.65);
    });

    // Air hose separation burst
    this.playBrakePipeHiss();
    this.triggerRailHit(now + 0.08, 0.34, 110);
    this.triggerRailHit(now + 0.24, 0.22, 165);
  }

  public playSandingHiss(active: boolean): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(active ? 2200 : 1200, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(active ? 0.14 : 0.05, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (active ? 0.55 : 0.18));

    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0.3, 0.6);
  }

  public playLocomotiveHorn(): void {
    this.start();
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Haunting 3-chime vintage locomotive brass air-horn chord (C#4, E4, G#4)
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1180, now);
    lp.Q.setValueAtTime(1.8, now);
    lp.connect(this.masterGain);

    [277.18, 329.63, 415.3].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.985, now);
      osc.frequency.linearRampToValueAtTime(freq, now + 0.14);
      osc.frequency.linearRampToValueAtTime(freq * 0.992, now + 1.35);

      const g = this.ctx.createGain();
      const peak = idx === 0 ? 0.11 : 0.085;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.16);
      g.gain.setValueAtTime(peak * 0.92, now + 0.95);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);

      osc.connect(g);
      g.connect(lp);
      osc.start(now);
      osc.stop(now + 1.6);
    });
  }

  public playValveBurst(opening: boolean): void {
    if (!this.ctx || !this.acousticsFilter || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(opening ? 2200 : 900, now);
    hp.Q.setValueAtTime(1.2, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(opening ? 0.22 : 0.08, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (opening ? 0.85 : 0.3));

    src.connect(hp);
    hp.connect(g);
    g.connect(this.acousticsFilter);
    src.start(now, 0, 0.9);
  }

  public playVestibuleTransition(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    const hiss = this.ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.frequency.exponentialRampToValueAtTime(640, now + 1.45);
    bp.Q.setValueAtTime(1.0, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);

    hiss.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    hiss.start(now, 0, 1.7);

    this.triggerRailHit(now + 0.04, 0.34, 115);
  }

  public playOrbitalOpen(): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    [293.66, 440.0].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.04);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + idx * 0.04);
      g.gain.linearRampToValueAtTime(0.05, now + idx * 0.04 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.04);
      osc.stop(now + 0.65);
    });
  }

  public playOrbitalSelect(): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(392.0, now + 0.25);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  public setEntityProximity(value: number): void {
    this.entityProximity = Math.max(0, Math.min(1, value));
    this.applyAcousticEnvelope();
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0.0001 : 0.44,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public dispose(): void {
    if (this.clackTimer !== null) {
      clearTimeout(this.clackTimer);
      this.clackTimer = null;
    }
    if (this.heartbeatTimer !== null) {
      clearTimeout(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.isStarted = false;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
