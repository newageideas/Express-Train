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
  private blackoutActive = false;
  private stepCount = 0;

  // Car 2 Interactive Gramophone (Mozart-Style D-Minor Classical Horror Instrumental — no lyrics)
  private gramophonePlaying = false;
  private gramophoneGain: GainNode | null = null;
  private gramophoneFilter: BiquadFilterNode | null = null;
  private gramophoneCrackleSrc: AudioBufferSourceNode | null = null;
  private gramophoneTimer: number | null = null;
  private gramophoneStep = 0;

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

    // Deliberate Sensory Strip, Station Dock, or Blackout Power Loss: drop carriage rumble to eerie stillness
    const deadSilent = (this.entityProximity >= 0.72 || this.blackoutActive) && !this.trainHalted;
    if (this.rumbleGain) {
      const targetRumble =
        this.trainHalted || this.inStationMode
          ? 0.002
          : this.blackoutActive
            ? 0.016 // super quiet hushed low rumble during blackout so every step in the dark cuts through!
            : deadSilent
              ? 0.002
              : Math.max(0.015, 0.36 * (1 - this.sensoryStrip * 0.92));
      this.rumbleGain.gain.setTargetAtTime(targetRumble, now, this.blackoutActive ? 0.16 : deadSilent ? 0.18 : 0.32);
    }

    if (this.stationBuzzGain) {
      this.stationBuzzGain.gain.setTargetAtTime(
        this.inStationMode && !this.blackoutActive ? 0.055 : 0.0001,
        now,
        0.25,
      );
    }

    // Tighten spatial frequency response when muffled, during physiological sensory strip, or in blackout stillness
    if (this.acousticsFilter) {
      let cutoff = 14000;
      if (this.inMuffledSpace) cutoff = Math.min(cutoff, 600);
      if (this.blackoutActive) cutoff = Math.min(cutoff, 480);
      if (this.sensoryStrip > 0.05) {
        const stripCutoff = 14000 * Math.pow(1 - this.sensoryStrip * 0.86, 2.2) + 460;
        cutoff = Math.min(cutoff, stripCutoff);
      }
      this.acousticsFilter.frequency.setTargetAtTime(cutoff, now, 0.2);
    }

    // Sub-harmonic presence drone rises cleanly during blackout or elevated proximity
    if (this.entityDroneGain && this.entityOscB) {
      const blackoutBoost = this.blackoutActive ? 0.075 : 0;
      const droneVol =
        (Math.pow(this.entityProximity, 1.45) * 0.09 + this.sensoryStrip * 0.08 + blackoutBoost) *
        (this.trainHalted ? 0.35 : 1.0);
      this.entityDroneGain.gain.setTargetAtTime(Math.max(0.0001, droneVol), now, 0.35);
      this.entityOscB.frequency.setTargetAtTime(
        62.8 + this.entityProximity * 2.4 + (this.blackoutActive ? 1.6 : 0),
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
      // Drop rail clatter into eerie stillness during blackouts, station stops, or halt
      const deadSilent = this.entityProximity >= 0.72 || this.blackoutActive;
      const railGainScale =
        this.trainHalted || this.inStationMode || deadSilent
          ? 0
          : Math.max(0.04, 1 - this.sensoryStrip * 0.94);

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

  public playCreatureFootstep(distanceM: number, crossCar: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.03, Math.min(1, 1 - distanceM / 30)) * (crossCar ? 0.52 : 1.0);
    const amp = 0.28 * atten;

    // Heavy dull boot thud traveling through steel floorplates
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(crossCar ? 62 : 84, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.14);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);

    // Subtle metallic floor scrape (heavily muffled if in adjacent carriage)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(crossCar ? 240 : 780, now);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(amp * 0.45, now + 0.01);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now, (this.stepCount * 0.19) % 1.2, 0.14);
  }

  public playDoorKnock(crossCar = true): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Unsettling three-tap knock against the bulkhead window frame
    [0, 0.24, 0.5].forEach((offset, idx) => {
      this.triggerRailHit(now + offset, (crossCar ? 0.18 : 0.28) * (1 - idx * 0.1), 220 + idx * 18);
    });
  }

  public playDecoyToss(): void {
    this.start();
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Brass railway coin ringing & bouncing twice across the carriage floor
    [0.14, 0.31, 0.43].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2650 - idx * 140, now + offset);
      osc.frequency.exponentialRampToValueAtTime(1920, now + offset + 0.11);
      const g = this.ctx.createGain();
      const peak = 0.09 / (idx + 1);
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(peak, now + offset + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.12);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.14);
    });
  }

  public playCreatureCue(cue: 'hear' | 'spot' | 'windup' | 'strike' | 'retreat'): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';

    if (cue === 'hear') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.45);
      lp.frequency.setValueAtTime(340, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    } else if (cue === 'spot') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.72);
      lp.frequency.setValueAtTime(480, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    } else if (cue === 'windup') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.65);
      lp.frequency.setValueAtTime(620, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    } else if (cue === 'strike') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(95, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.52);
      lp.frequency.setValueAtTime(380, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(76, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.85);
      lp.frequency.setValueAtTime(260, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.07, now + 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    }

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.95);
  }

  public playIntercomChime(): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Faint vintage railway PA two-tone pre-chime (slightly detuned for unease)
    [587.33, 466.16].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.24);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + idx * 0.24);
      g.gain.linearRampToValueAtTime(0.045, now + idx * 0.24 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.24 + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.24);
      osc.stop(now + idx * 0.24 + 0.48);
    });
  }

  public playPayphoneRing(): void {
    this.start();
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Authentic vintage metallic brass-bell station payphone double-ring (20Hz clapper AM)
    const bursts = [0, 1.35];
    bursts.forEach((burstStart) => {
      if (!this.ctx || !this.masterGain) return;
      const carrierA = this.ctx.createOscillator();
      const carrierB = this.ctx.createOscillator();
      carrierA.type = 'triangle';
      carrierB.type = 'sine';
      carrierA.frequency.setValueAtTime(1180, now + burstStart);
      carrierB.frequency.setValueAtTime(1485, now + burstStart);

      const amLfo = this.ctx.createOscillator();
      amLfo.type = 'square';
      amLfo.frequency.setValueAtTime(21, now + burstStart);
      const lfoDepth = this.ctx.createGain();
      lfoDepth.gain.setValueAtTime(0.045, now + burstStart);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now + burstStart);
      env.gain.linearRampToValueAtTime(0.085, now + burstStart + 0.03);
      env.gain.setValueAtTime(0.08, now + burstStart + 0.72);
      env.gain.exponentialRampToValueAtTime(0.0001, now + burstStart + 0.85);

      amLfo.connect(lfoDepth);
      lfoDepth.connect(env.gain);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1350, now + burstStart);
      bp.Q.setValueAtTime(2.4, now + burstStart);

      carrierA.connect(bp);
      carrierB.connect(bp);
      bp.connect(env);
      env.connect(this.masterGain);

      carrierA.start(now + burstStart);
      carrierB.start(now + burstStart);
      amLfo.start(now + burstStart);
      carrierA.stop(now + burstStart + 0.9);
      carrierB.stop(now + burstStart + 0.9);
      amLfo.stop(now + burstStart + 0.9);
    });
  }

  public playFlashlightDisrupt(): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Electrical arc crackle + destabilized creature shriek when blinded by the flashlight
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3200, now);
    bp.frequency.exponentialRampToValueAtTime(640, now + 0.75);
    bp.Q.setValueAtTime(3.2, now);

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.28, now + 0.025);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);

    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now, 0, 0.86);

    const shriek = this.ctx.createOscillator();
    shriek.type = 'sawtooth';
    shriek.frequency.setValueAtTime(620, now);
    shriek.frequency.exponentialRampToValueAtTime(145, now + 0.68);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.14, now + 0.04);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.74);
    shriek.connect(sg);
    sg.connect(this.masterGain);
    shriek.start(now);
    shriek.stop(now + 0.78);
  }

  public playTelephoneDtmf(digit: string): void {
    this.start();
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const map: Record<string, [number, number]> = {
      '1': [697, 1209],
      '2': [697, 1336],
      '3': [697, 1477],
      '4': [770, 1209],
      '5': [770, 1336],
      '6': [770, 1477],
      '7': [852, 1209],
      '8': [852, 1336],
      '9': [852, 1477],
      '0': [941, 1336],
      CLR: [941, 1209],
      DIAL: [941, 1477],
    };
    const freqs = map[digit];
    if (!freqs) return;
    const now = this.ctx.currentTime;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1250, now);
    bp.Q.setValueAtTime(1.1, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.01);
    g.gain.setValueAtTime(0.09, now + 0.11);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.145);

    bp.connect(g);
    g.connect(this.masterGain);

    for (const hz of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, now);
      osc.connect(bp);
      osc.start(now);
      osc.stop(now + 0.155);
    }
  }

  public playTelephonePickup(): void {
    this.start();
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Crisp Bakelite handset lift click + brief vintage North American dial/carrier tone (350Hz + 440Hz)
    this.triggerRailHit(now, 0.22, 1650);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(950, now);
    bp.Q.setValueAtTime(1.4, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now + 0.05);
    g.gain.linearRampToValueAtTime(0.055, now + 0.09);
    g.gain.setValueAtTime(0.05, now + 0.52);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

    bp.connect(g);
    g.connect(this.masterGain);

    for (const hz of [350, 440]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, now + 0.05);
      osc.connect(bp);
      osc.start(now + 0.05);
      osc.stop(now + 0.75);
    }
  }

  public playTelephoneHangup(): void {
    this.start();
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Hard relay disconnect click followed by three fast off-hook dead-line pulses (480Hz + 620Hz)
    this.triggerRailHit(now, 0.3, 2100);
    [0.22, 0.72, 1.22].forEach((offset) => {
      if (!this.ctx || !this.masterGain) return;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(0.06, now + offset + 0.015);
      g.gain.setValueAtTime(0.055, now + offset + 0.24);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.28);
      g.connect(this.masterGain);

      for (const hz of [480, 620]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, now + offset);
        osc.connect(g);
        osc.start(now + offset);
        osc.stop(now + offset + 0.3);
      }
    });
  }

  public playUnknownCallerStatic(durationSec = 7.5): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Narrowband 300–3100Hz carbon-microphone telephone hiss bed
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(340, now);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2850, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.18);
    g.gain.setValueAtTime(0.058, now + Math.max(0.3, durationSec - 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + durationSec + 0.06);

    // Subtle vintage landline 60Hz AC mains hum + faint 1840Hz carrier whine
    const hum = this.ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.setValueAtTime(120, now);
    const humGain = this.ctx.createGain();
    humGain.gain.setValueAtTime(0.0001, now);
    humGain.gain.linearRampToValueAtTime(0.024, now + 0.2);
    humGain.gain.setValueAtTime(0.022, now + Math.max(0.3, durationSec - 0.2));
    humGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    hum.connect(humGain);
    humGain.connect(this.masterGain);
    hum.start(now);
    hum.stop(now + durationSec + 0.05);
  }

  public playUnnaturalLaugh(): void {
    this.start();
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    // Unsettling warped staccato synthetic laugh cadence followed by hard dead-line cutoff click
    const syllables = [
      { t: 0.0, f0: 310, f1: 240, d: 0.14 },
      { t: 0.18, f0: 365, f1: 260, d: 0.13 },
      { t: 0.35, f0: 295, f1: 195, d: 0.15 },
      { t: 0.54, f0: 410, f1: 215, d: 0.16 },
      { t: 0.74, f0: 255, f1: 130, d: 0.22 },
    ];
    syllables.forEach((s) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(s.f0, now + s.t);
      osc.frequency.exponentialRampToValueAtTime(s.f1, now + s.t + s.d);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(980, now + s.t);
      bp.Q.setValueAtTime(4.8, now + s.t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + s.t);
      g.gain.linearRampToValueAtTime(0.16, now + s.t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + s.t + s.d);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(now + s.t);
      osc.stop(now + s.t + s.d + 0.02);
    });

    // Abrupt line-drop relay click + dead-line pulse
    this.triggerRailHit(now + 1.04, 0.28, 2200);
  }

  // =========================================================================
  // CAR 2 INTERACTIVE GRAMOPHONE: MOZART-STYLE HORROR INSTRUMENTAL (NO LYRICS)
  // =========================================================================
  public isCar2GramophonePlaying(): boolean {
    return this.gramophonePlaying;
  }

  public toggleCar2Gramophone(): boolean {
    if (this.gramophonePlaying) {
      this.stopCar2Gramophone(true);
      return false;
    }
    this.startCar2Gramophone();
    return true;
  }

  public startCar2Gramophone(): void {
    this.start();
    if (!this.ctx || !this.masterGain) return;
    if (this.gramophonePlaying) return;

    this.gramophonePlaying = true;
    this.gramophoneStep = 0;
    const now = this.ctx.currentTime;

    // Antique brass-horn acoustic bandpass & warm resonance
    this.gramophoneFilter = this.ctx.createBiquadFilter();
    this.gramophoneFilter.type = 'bandpass';
    this.gramophoneFilter.frequency.setValueAtTime(1180, now);
    this.gramophoneFilter.Q.setValueAtTime(0.72, now);

    this.gramophoneGain = this.ctx.createGain();
    this.gramophoneGain.gain.setValueAtTime(0.0001, now);
    this.gramophoneGain.gain.linearRampToValueAtTime(0.42, now + 0.35);

    this.gramophoneFilter.connect(this.gramophoneGain);
    this.gramophoneGain.connect(this.masterGain);

    // Subtle needle-drop click on start
    this.triggerRailHit(now + 0.01, 0.14, 1850);

    // Soft vintage shellac vinyl hiss bed
    if (this.noiseBuffer) {
      const crackle = this.ctx.createBufferSource();
      crackle.buffer = this.noiseBuffer;
      crackle.loop = true;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2800, now);
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.018, now);
      crackle.connect(hp);
      hp.connect(cg);
      cg.connect(this.gramophoneFilter);
      crackle.start(now);
      this.gramophoneCrackleSrc = crackle;
    }

    // 32-step Mozart D-minor Requiem / Fantasia chamber motif (100% instrumental)
    // Progression across 8 four-step bars: Dm -> A7/C# -> Dm/C -> G/B -> Bb -> Gm -> A7sus4 -> A7
    const bassHz = [
      146.83, 138.59, 130.81, 123.47, 116.54, 98.0, 110.0, 110.0,
    ];
    const albertiChords: [number, number, number, number][] = [
      [293.66, 349.23, 440.0, 349.23], // Dm: D4 F4 A4 F4
      [277.18, 329.63, 440.0, 329.63], // A7/C#: C#4 E4 A4 E4
      [261.63, 349.23, 440.0, 349.23], // Dm/C: C4 F4 A4 F4
      [246.94, 293.66, 392.0, 293.66], // G/B: B3 D4 G4 D4
      [233.08, 293.66, 349.23, 293.66], // Bb: Bb3 D4 F4 D4
      [196.0, 233.08, 293.66, 233.08], // Gm: G3 Bb3 D4 Bb3
      [220.0, 293.66, 329.63, 293.66], // A7sus4: A3 D4 E4 D4
      [220.0, 277.18, 329.63, 440.0], // A7: A3 C#4 E4 A4
    ];
    // Weeping classical minor violin/celesta lead (0 = rest/sustain)
    const melodyHz: number[] = [
      587.33, 0, 698.46, 659.25, // D5 . F5 E5
      554.37, 0, 659.25, 587.33, // C#5 . E5 D5
      698.46, 659.25, 587.33, 523.25, // F5 E5 D5 C5
      493.88, 0, 587.33, 0, // B4 . D5 .
      466.16, 523.25, 587.33, 698.46, // Bb4 C5 D5 F5
      783.99, 698.46, 659.25, 587.33, // G5 F5 E5 D5
      659.25, 0, 587.33, 554.37, // E5 . D5 C#5
      440.0, 554.37, 659.25, 0, // A4 C#5 E5 .
    ];

    const scheduleStep = () => {
      if (!this.gramophonePlaying || !this.ctx || !this.gramophoneFilter) return;
      if (this.ctx.state !== 'running') {
        this.gramophoneTimer = window.setTimeout(scheduleStep, 300);
        return;
      }

      const step = this.gramophoneStep % 32;
      const bar = Math.floor(step / 4);
      const beat = step % 4;
      const t = this.ctx.currentTime + 0.02;
      // Subtle vintage turntable pitch wow (±0.35%) for eerie haunted realism
      const wow = 1 + Math.sin(this.gramophoneStep * 0.27) * 0.0035;

      // 1. Harpsichord / Antique Fortepiano Alberti Accompaniment
      const harpFreq = albertiChords[bar][beat] * wow;
      this.playGramophonePluck(t, harpFreq, 0.095, 0.34);

      // 2. Chamber Cello Bass on downbeat of each bar
      if (beat === 0) {
        this.playGramophoneCello(t, bassHz[bar] * wow, 0.14, 1.15);
      }

      // 3. Weeping Classical Violin / Music-Box Lead
      const lead = melodyHz[step];
      if (lead > 0) {
        const dur = melodyHz[(step + 1) % 32] === 0 ? 0.62 : 0.31;
        this.playGramophoneViolin(t, lead * wow, 0.11, dur);
        // Ghostly subtle detuned octave-up celesta shimmer on bar peaks
        if (beat === 0 || (bar === 5 && beat === 0)) {
          this.playGramophonePluck(t + 0.01, lead * 2.0 * wow * 0.997, 0.028, 0.55);
        }
      }

      this.gramophoneStep += 1;
      // Classical rubato pacing (~295ms per eighth note, slight ritardando at cadence)
      const stepMs = bar === 7 && beat === 3 ? 390 : 295;
      this.gramophoneTimer = window.setTimeout(scheduleStep, stepMs);
    };

    this.gramophoneTimer = window.setTimeout(scheduleStep, 140);
  }

  private playGramophonePluck(
    time: number,
    freq: number,
    amp: number,
    dur: number,
  ): void {
    if (!this.ctx || !this.gramophoneFilter) return;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    oscA.type = 'triangle';
    oscB.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, time);
    oscB.frequency.setValueAtTime(freq * 2.0, time);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, time);
    lp.frequency.exponentialRampToValueAtTime(680, time + dur);

    const gA = this.ctx.createGain();
    gA.gain.setValueAtTime(0.0001, time);
    gA.gain.linearRampToValueAtTime(amp, time + 0.008);
    gA.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const gB = this.ctx.createGain();
    gB.gain.setValueAtTime(0.0001, time);
    gB.gain.linearRampToValueAtTime(amp * 0.26, time + 0.006);
    gB.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.65);

    oscA.connect(gA);
    oscB.connect(gB);
    gA.connect(lp);
    gB.connect(lp);
    lp.connect(this.gramophoneFilter);

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.04);
    oscB.stop(time + dur + 0.04);
  }

  private playGramophoneCello(
    time: number,
    freq: number,
    amp: number,
    dur: number,
  ): void {
    if (!this.ctx || !this.gramophoneFilter) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, time);
    lp.Q.setValueAtTime(1.2, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(amp, time + 0.09);
    g.gain.setValueAtTime(amp * 0.85, time + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.gramophoneFilter);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private playGramophoneViolin(
    time: number,
    freq: number,
    amp: number,
    dur: number,
  ): void {
    if (!this.ctx || !this.gramophoneFilter) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    // Expressive classical vibrato LFO
    const vib = this.ctx.createOscillator();
    vib.type = 'sine';
    vib.frequency.setValueAtTime(5.6, time);
    const vibDepth = this.ctx.createGain();
    vibDepth.gain.setValueAtTime(freq * 0.0085, time);
    vib.connect(vibDepth);
    vibDepth.connect(osc.frequency);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(Math.min(2600, freq * 1.65), time);
    bp.Q.setValueAtTime(1.6, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(amp, time + 0.065);
    g.gain.setValueAtTime(amp * 0.86, time + dur * 0.68);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.gramophoneFilter);
    osc.start(time);
    vib.start(time);
    osc.stop(time + dur + 0.05);
    vib.stop(time + dur + 0.05);
  }

  public stopCar2Gramophone(withNeedleClick = false): void {
    if (!this.gramophonePlaying && !this.gramophoneGain) return;
    this.gramophonePlaying = false;
    if (this.gramophoneTimer !== null) {
      clearTimeout(this.gramophoneTimer);
      this.gramophoneTimer = null;
    }
    if (this.ctx && this.gramophoneGain) {
      const now = this.ctx.currentTime;
      if (withNeedleClick) {
        this.triggerRailHit(now + 0.005, 0.12, 1620);
      }
      const g = this.gramophoneGain;
      const crackle = this.gramophoneCrackleSrc;
      const filt = this.gramophoneFilter;
      this.gramophoneGain = null;
      this.gramophoneCrackleSrc = null;
      this.gramophoneFilter = null;
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0.0001, now, 0.06);
      } catch {
        // Ignore already-closed context
      }
      window.setTimeout(() => {
        try {
          crackle?.stop();
          crackle?.disconnect();
          filt?.disconnect();
          g.disconnect();
        } catch {
          // Ignore cleanup race
        }
      }, 260);
    } else {
      this.gramophoneCrackleSrc = null;
      this.gramophoneFilter = null;
      this.gramophoneGain = null;
    }
  }

  public setBlackoutMode(active: boolean): void {
    if (this.blackoutActive === active) return;
    this.blackoutActive = active;
    this.applyAcousticEnvelope();
  }

  /** Heavy train power-down rumble + electrical generator spool-down & relay clunk */
  public playPowerLossRumble(): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    // 1. Heavy electrical breaker trip thump
    const breakerOsc = this.ctx.createOscillator();
    breakerOsc.type = 'triangle';
    breakerOsc.frequency.setValueAtTime(145, now);
    breakerOsc.frequency.exponentialRampToValueAtTime(32, now + 0.22);
    const breakerGain = this.ctx.createGain();
    breakerGain.gain.setValueAtTime(0.0001, now);
    breakerGain.gain.linearRampToValueAtTime(0.42, now + 0.012);
    breakerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    breakerOsc.connect(breakerGain);
    breakerGain.connect(this.masterGain);
    breakerOsc.start(now);
    breakerOsc.stop(now + 0.28);

    // 2. Spooling-down carriage transformer/dynamo groan (112Hz -> 28Hz over 1.75s)
    const spoolOsc = this.ctx.createOscillator();
    spoolOsc.type = 'sawtooth';
    spoolOsc.frequency.setValueAtTime(112, now);
    spoolOsc.frequency.exponentialRampToValueAtTime(28, now + 1.75);
    const spoolLP = this.ctx.createBiquadFilter();
    spoolLP.type = 'lowpass';
    spoolLP.frequency.setValueAtTime(260, now);
    spoolLP.frequency.exponentialRampToValueAtTime(68, now + 1.75);
    const spoolGain = this.ctx.createGain();
    spoolGain.gain.setValueAtTime(0.0001, now);
    spoolGain.gain.linearRampToValueAtTime(0.24, now + 0.06);
    spoolGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
    spoolOsc.connect(spoolLP);
    spoolLP.connect(spoolGain);
    spoolGain.connect(this.masterGain);
    spoolOsc.start(now);
    spoolOsc.stop(now + 1.9);

    // 3. Low structural bogie shudder rumble
    const rumbleSrc = this.ctx.createBufferSource();
    rumbleSrc.buffer = this.noiseBuffer;
    const rumbleLP = this.ctx.createBiquadFilter();
    rumbleLP.type = 'lowpass';
    rumbleLP.frequency.setValueAtTime(125, now);
    rumbleLP.frequency.exponentialRampToValueAtTime(48, now + 1.8);
    const rumbleG = this.ctx.createGain();
    rumbleG.gain.setValueAtTime(0.0001, now);
    rumbleG.gain.linearRampToValueAtTime(0.36, now + 0.14);
    rumbleG.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    rumbleSrc.connect(rumbleLP);
    rumbleLP.connect(rumbleG);
    rumbleG.connect(this.masterGain);
    rumbleSrc.start(now, 0, 1.95);
  }

  /** Heavy relay slam + rising transformer hum as train lights surge back online */
  public playPowerRestoreSurge(): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    // 1. Heavy metallic circuit breaker engagement CLUNK
    const clunkOsc = this.ctx.createOscillator();
    clunkOsc.type = 'sawtooth';
    clunkOsc.frequency.setValueAtTime(165, now);
    clunkOsc.frequency.exponentialRampToValueAtTime(58, now + 0.14);
    const clunkLP = this.ctx.createBiquadFilter();
    clunkLP.type = 'lowpass';
    clunkLP.frequency.setValueAtTime(420, now);
    const clunkG = this.ctx.createGain();
    clunkG.gain.setValueAtTime(0.0001, now);
    clunkG.gain.linearRampToValueAtTime(0.32, now + 0.008);
    clunkG.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    clunkOsc.connect(clunkLP);
    clunkLP.connect(clunkG);
    clunkG.connect(this.masterGain);
    clunkOsc.start(now);
    clunkOsc.stop(now + 0.2);

    // 2. Rising electrical ballast hum (46Hz -> 120Hz)
    const humOsc = this.ctx.createOscillator();
    humOsc.type = 'sawtooth';
    humOsc.frequency.setValueAtTime(46, now + 0.04);
    humOsc.frequency.exponentialRampToValueAtTime(120, now + 1.15);
    const humBP = this.ctx.createBiquadFilter();
    humBP.type = 'bandpass';
    humBP.frequency.setValueAtTime(220, now + 0.04);
    humBP.Q.setValueAtTime(2.6, now + 0.04);
    const humG = this.ctx.createGain();
    humG.gain.setValueAtTime(0.0001, now + 0.04);
    humG.gain.linearRampToValueAtTime(0.14, now + 0.35);
    humG.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
    humOsc.connect(humBP);
    humBP.connect(humG);
    humG.connect(this.masterGain);
    humOsc.start(now + 0.04);
    humOsc.stop(now + 1.4);

    // 3. Crisp overhead lamp ignition snap
    const snapSrc = this.ctx.createBufferSource();
    snapSrc.buffer = this.noiseBuffer;
    const snapBP = this.ctx.createBiquadFilter();
    snapBP.type = 'bandpass';
    snapBP.frequency.setValueAtTime(2600, now + 0.08);
    snapBP.Q.setValueAtTime(2.2, now + 0.08);
    const snapG = this.ctx.createGain();
    snapG.gain.setValueAtTime(0.0001, now + 0.08);
    snapG.gain.linearRampToValueAtTime(0.18, now + 0.09);
    snapG.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    snapSrc.connect(snapBP);
    snapBP.connect(snapG);
    snapG.connect(this.masterGain);
    snapSrc.start(now + 0.08, 0.2, 0.16);
  }

  /** Crisp tactile metallic aluminum click when toggling handheld flashlight [F] */
  public playFlashlightClick(turningOn: boolean): void {
    this.start();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(turningOn ? 3400 : 2500, now);
    bp.Q.setValueAtTime(3.2, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0.08, 0.045);
  }

  /**
   * Stereo-panned unseen footsteps walking right past the player in pitch-black darkness.
   * pan: -1 (far left ear) .. 0 (right beside you) .. +1 (far right ear)
   */
  public playBlackoutPassingStep(pan: number, closeness: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;
    const amp = 0.14 + Math.max(0, Math.min(1, closeness)) * 0.26;

    const outNode: AudioNode =
      typeof this.ctx.createStereoPanner === 'function'
        ? (() => {
            const p = this.ctx!.createStereoPanner();
            p.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, pan)), now);
            p.connect(this.masterGain!);
            return p;
          })()
        : this.masterGain;

    // 1. Soft weighty heel thump on carriage wood/carpet
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(86 + closeness * 18, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.11);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.linearRampToValueAtTime(amp * 0.85, now + 0.01);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    thump.connect(tg);
    tg.connect(outNode);
    thump.start(now);
    thump.stop(now + 0.16);

    // 2. Crisp shoe-sole scuff / floorboard creak texture
    const scuff = this.ctx.createBufferSource();
    scuff.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(680 + closeness * 520, now);
    bp.Q.setValueAtTime(2.4, now);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(amp * 0.42, now + 0.018);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    scuff.connect(bp);
    bp.connect(sg);
    sg.connect(outNode);
    scuff.start(now, (Math.abs(pan) * 1.1) % 1.4, 0.15);
  }

  /**
   * Subtle spatial psychological sound in the dark: floorboard creak, close-ear cold breath/cloth brush, or soft knock
   */
  public playDarkCreakOrBrush(
    pan: number,
    kind: 'creak' | 'breath' | 'knock',
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.isMuted) return;
    const now = this.ctx.currentTime;

    const outNode: AudioNode =
      typeof this.ctx.createStereoPanner === 'function'
        ? (() => {
            const p = this.ctx!.createStereoPanner();
            p.pan.setValueAtTime(Math.max(-0.95, Math.min(0.95, pan)), now);
            p.connect(this.masterGain!);
            return p;
          })()
        : this.masterGain;

    if (kind === 'creak') {
      // Groaning carriage timber stress creak
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(178, now);
      osc.frequency.linearRampToValueAtTime(142, now + 0.24);
      osc.frequency.linearRampToValueAtTime(196, now + 0.48);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.Q.setValueAtTime(5.2, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);
      osc.connect(bp);
      bp.connect(g);
      g.connect(outNode);
      osc.start(now);
      osc.stop(now + 0.58);
    } else if (kind === 'breath') {
      // Intimate whisper-quiet cold exhale / coat brush right beside one ear
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1350, now);
      bp.frequency.exponentialRampToValueAtTime(740, now + 0.65);
      bp.Q.setValueAtTime(3.6, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.13, now + 0.16);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      src.connect(bp);
      bp.connect(g);
      g.connect(outNode);
      src.start(now, 0.4, 0.78);
    } else {
      // Double hollow wood/metal knock out in the dark
      [0, 0.24].forEach((offset) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(155, now + offset);
        osc.frequency.exponentialRampToValueAtTime(62, now + offset + 0.08);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + offset);
        g.gain.linearRampToValueAtTime(0.22, now + offset + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.11);
        osc.connect(g);
        g.connect(outNode);
        osc.start(now + offset);
        osc.stop(now + offset + 0.12);
      });
    }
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
    this.stopCar2Gramophone(false);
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
