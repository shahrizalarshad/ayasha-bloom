import type { ShopEventKind } from "@/lib/shop3d";

// Dreamy boutique Rhodes progression: Fmaj9 -> Dm9 -> Gm9 -> C13sus4 (warm, cozy, non-fatiguing)
const LOFI_CHORDS: number[][] = [
  [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
  [146.83, 220.0, 261.63, 329.63, 349.23], // Dm9
  [196.0, 233.08, 293.66, 349.23, 440.0], // Gm9
  [130.81, 233.08, 293.66, 349.23, 440.0], // C13sus4
];
const LOFI_MELODY = [523.25, 587.33, 659.25, 783.99, 880.0, 659.25, 587.33, 523.25];

/**
 * Full procedural Web Audio boutique soundscape (zero external audio files):
 * - Studio-balanced gain staging with built-in DynamicsCompressor limiter
 * - Soft event chimes (doorbell, payment sparkle, brick click, completion chord)
 * - Live foley cues (brass customer doorbell, plant watering sprinkle, ceramic tea mug clink)
 * - Continuous filtered tropical rain ambience synced to 3D rainfall intensity
 * - Optional cozy Rhodes lo-fi boutique background loop (independently toggleable)
 * - Properly awaits AudioContext.resume() on first user gesture (Chrome, Safari, iOS)
 */
class ShopSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = false;
  private musicEnabled = true;
  private suspended = false;
  private isNight = false;

  // Continuous tropical rain soundscape nodes
  private raining = false;
  private rainIntensity = 0.85;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Boutique Rhodes lo-fi background music loop
  private musicTimer: number | null = null;
  private chordStep = 0;

  // Rate limits so crowds never spam foley
  private lastDoorChimeAt = 0;
  private lastSprinkleAt = 0;

  setEnabled(on: boolean, { announce = false } = {}) {
    this.enabled = on;
    if (typeof window === "undefined") return;
    if (on) {
      this.suspended = false;
      const ctx = this.ensureCtx();
      if (!ctx) return;

      const startAll = () => {
        if (!this.enabled || this.suspended || !this.ctx || !this.masterGain) return;
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.05, this.masterGain.gain.value), now);
        this.masterGain.gain.linearRampToValueAtTime(1.0, now + 0.06);
        if (announce) this.playWelcomeChime();
        this.syncRainLoop();
        this.syncMusicLoop();
      };

      if (ctx.state === "running") {
        startAll();
      } else {
        ctx
          .resume()
          .then(startAll)
          .catch(() => {});
      }
    } else {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.06);
      }
      this.stopMusicTimer();
      this.syncRainLoop();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setMusicEnabled(on: boolean) {
    this.musicEnabled = on;
    this.syncMusicLoop();
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  setNight(night: boolean) {
    this.isNight = night;
  }

  setRaining(on: boolean, intensity = 0.85) {
    this.raining = on;
    this.rainIntensity = Math.max(0.35, Math.min(1.0, intensity));
    this.syncRainLoop();
  }

  setSuspended(paused: boolean) {
    this.suspended = paused;
    if (!this.ctx) return;
    if (paused) {
      this.stopMusicTimer();
      if (this.ctx.state === "running") {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.enabled) {
      const resumeAll = () => {
        if (!this.enabled || this.suspended) return;
        this.syncRainLoop();
        this.syncMusicLoop();
      };
      if (this.ctx.state === "suspended") {
        this.ctx.resume().then(resumeAll).catch(() => {});
      } else {
        resumeAll();
      }
    }
  }

  dispose() {
    this.stopMusicTimer();
    this.teardownRainNodes();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(0.0001, now);
    }
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 1.0 : 0.0001;

      // Soft safety compressor prevents clipping when chords + rain + chimes overlap
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 18;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.005;
      limiter.release.value = 0.15;

      this.masterGain.connect(limiter);
      limiter.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended" && !this.suspended && this.enabled) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    // 4-second normalized seamless pink-tinted noise buffer for organic rain & water foley
    const length = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = buf.getChannelData(ch);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        // Normalized to ~0.18 RMS (audible warm texture without needing huge downstream gain)
        out[i] = Math.max(-0.9, Math.min(0.9, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.16));
        b6 = white * 0.115926;
      }
      // Crossfade last 512 samples into start for seamless zero-click loop
      const fade = 512;
      for (let i = 0; i < fade; i++) {
        const t = i / fade;
        out[length - fade + i] = out[length - fade + i] * (1 - t) + out[i] * t;
      }
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private teardownRainNodes() {
    if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {}
      this.rainSource = null;
    }
    if (this.rainFilter) {
      try {
        this.rainFilter.disconnect();
      } catch {}
      this.rainFilter = null;
    }
    if (this.rainGain) {
      try {
        this.rainGain.disconnect();
      } catch {}
      this.rainGain = null;
    }
  }

  private syncRainLoop() {
    if (!this.enabled || !this.raining || this.suspended) {
      if (this.ctx && this.rainGain) {
        const now = this.ctx.currentTime;
        this.rainGain.gain.cancelScheduledValues(now);
        this.rainGain.gain.setTargetAtTime(0.0001, now, 0.35);
      }
      return;
    }

    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;

    if (!this.rainSource || !this.rainGain || !this.rainFilter) {
      this.teardownRainNodes();
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      src.loop = true;

      // Warm boutique awning rain filter (lush natural patter without harsh hiss)
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 180;

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1150 + this.rainIntensity * 950;
      lp.Q.value = 0.65;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      src.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      src.start();

      this.rainSource = src;
      this.rainFilter = lp;
      this.rainGain = gain;
    }

    const now = ctx.currentTime;
    const targetGain = 0.16 + this.rainIntensity * 0.22;
    this.rainFilter.frequency.setTargetAtTime(1150 + this.rainIntensity * 950, now, 0.35);
    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setTargetAtTime(targetGain, now, 0.35);
  }

  private stopMusicTimer() {
    if (this.musicTimer !== null && typeof window !== "undefined") {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private syncMusicLoop() {
    this.stopMusicTimer();
    if (!this.enabled || !this.musicEnabled || this.suspended || typeof window === "undefined") {
      return;
    }
    this.playRhodesBar();
    this.musicTimer = window.setInterval(() => {
      if (!this.enabled || !this.musicEnabled || this.suspended) {
        this.stopMusicTimer();
        return;
      }
      this.playRhodesBar();
    }, 3200);
  }

  /** Plays one warm Rhodes electric piano chord + delicate pentatonic sparkle */
  private playRhodesBar() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === "suspended") {
      ctx
        .resume()
        .then(() => {
          if (this.enabled && this.musicEnabled && !this.suspended) this.playRhodesBar();
        })
        .catch(() => {});
      return;
    }

    const chord = LOFI_CHORDS[this.chordStep % LOFI_CHORDS.length];
    const now = ctx.currentTime + 0.03;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(this.isNight ? 1700 : 2250, now);
    filter.Q.value = 0.7;
    filter.connect(this.masterGain);

    // Warm electric piano chord voicing with staggered harp-like attack & parallel bell overtone
    chord.forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const dur = 2.95;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overGain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(freq * 2, start);
      overtone.detune.setValueAtTime(idx % 2 === 0 ? 3.5 : -3.5, start);

      const peak = (this.isNight ? 0.068 : 0.082) * (idx === 0 ? 1.15 : 0.85);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.028);
      gain.gain.exponentialRampToValueAtTime(peak * 0.48, start + 0.95);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      // Parallel bell tine attack routed directly into filter (not attenuated by main gain!)
      overGain.gain.setValueAtTime(0.0001, start);
      overGain.gain.exponentialRampToValueAtTime(peak * 0.28, start + 0.016);
      overGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);

      osc.connect(gain);
      overtone.connect(overGain);
      gain.connect(filter);
      overGain.connect(filter);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + dur + 0.05);
      overtone.stop(start + 0.75);
    });

    // Sparse cozy bell melody note on half-bars
    if (this.chordStep % 2 === 0 || this.chordStep % 4 === 3) {
      const noteFreq = LOFI_MELODY[this.chordStep % LOFI_MELODY.length];
      const start = now + 1.45;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(noteFreq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.075, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 1.4);
      osc.connect(g);
      g.connect(filter);
      osc.start(start);
      osc.stop(start + 1.45);
    }

    this.chordStep += 1;
  }

  private tone(freq: number, startOffset: number, duration: number, gainPeak: number, type: OscillatorType = "sine") {
    if (!this.enabled || this.suspended) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;
    const schedule = () => {
      if (!this.enabled || this.suspended || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime + startOffset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    };
    if (ctx.state === "running") {
      schedule();
    } else {
      ctx.resume().then(schedule).catch(() => {});
    }
  }

  /** Instant warm boutique chime when user turns Sound ON */
  playWelcomeChime() {
    this.tone(659.25, 0, 0.32, 0.14, "sine");
    this.tone(987.77, 0.11, 0.45, 0.13, "sine");
  }

  /** Brass shop wind-chime when the front glass door swings open for a customer */
  playDoorChime() {
    if (!this.enabled || this.suspended) return;
    const nowMs = Date.now();
    if (nowMs - this.lastDoorChimeAt < 4500) return;
    this.lastDoorChimeAt = nowMs;
    this.tone(1318.5, 0, 0.55, 0.13, "sine");
    this.tone(2637.0, 0, 0.24, 0.04, "sine");
    this.tone(987.77, 0.17, 0.65, 0.12, "sine");
    this.tone(1975.5, 0.17, 0.26, 0.035, "sine");
  }

  /** Gentle filtered water sprinkle burst when Shah or Aisyah waters an indoor plant */
  playWaterSprinkle() {
    if (!this.enabled || this.suspended) return;
    const nowMs = Date.now();
    if (nowMs - this.lastSprinkleAt < 3500) return;
    this.lastSprinkleAt = nowMs;
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;

    const trigger = () => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(this.ctx);
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1900, now);
      bp.frequency.exponentialRampToValueAtTime(1250, now + 0.95);
      bp.Q.value = 1.4;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.32, now + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain);
      src.start(now, Math.random() * 2.0, 1.2);
    };
    if (ctx.state === "running") trigger();
    else ctx.resume().then(trigger).catch(() => {});
  }

  /** Delicate ceramic mug clink when Shah & Aisyah enjoy their cozy tea break */
  playTeaClink() {
    if (!this.enabled || this.suspended) return;
    this.tone(2480, 0, 0.13, 0.11, "sine");
    this.tone(3320, 0.006, 0.1, 0.075, "sine");
    this.tone(2610, 0.16, 0.15, 0.085, "sine");
  }

  playForEvent(kind: ShopEventKind) {
    if (!this.enabled || this.suspended) return;
    switch (kind) {
      case "new_order":
      case "quotation":
        this.tone(659.25, 0, 0.3, 0.16, "triangle");
        this.tone(880, 0.13, 0.46, 0.16, "sine");
        this.tone(1318.5, 0.14, 0.32, 0.07, "sine");
        break;
      case "payment":
        this.tone(783.99, 0, 0.25, 0.15, "sine");
        this.tone(1046.5, 0.09, 0.38, 0.17, "sine");
        this.tone(1318.5, 0.18, 0.5, 0.14, "sine");
        this.tone(1567.98, 0.26, 0.44, 0.09, "sine");
        break;
      case "confirmed":
      case "assembly":
        this.tone(523.25, 0, 0.12, 0.15, "triangle");
        this.tone(659.25, 0.09, 0.15, 0.15, "triangle");
        break;
      case "ready":
      case "pickup_handover":
      case "rider_handover":
      case "completed":
        this.tone(523.25, 0, 0.34, 0.14, "sine");
        this.tone(659.25, 0.08, 0.38, 0.14, "sine");
        this.tone(783.99, 0.16, 0.5, 0.16, "sine");
        this.tone(1046.5, 0.24, 0.54, 0.11, "sine");
        break;
      case "cancelled":
        this.tone(440, 0, 0.24, 0.14, "sine");
        this.tone(349.23, 0.14, 0.36, 0.12, "sine");
        break;
    }
  }

  playClick() {
    if (!this.enabled || this.suspended) return;
    this.tone(740, 0, 0.08, 0.11, "sine");
  }
}

export const shopSound = new ShopSoundEngine();
