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
 * - Soft event chimes (doorbell, payment sparkle, brick click, completion chord)
 * - Live foley cues (brass customer doorbell, plant watering sprinkle, ceramic tea mug clink)
 * - Continuous filtered tropical rain ambience synced to 3D rainfall intensity
 * - Optional cozy Rhodes lo-fi boutique background loop (independently toggleable)
 * - Respects browser autoplay rules (muted by default) and auto-pauses when tab is hidden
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

  setEnabled(on: boolean) {
    this.enabled = on;
    if (typeof window === "undefined") return;
    if (on) {
      const ctx = this.ensureCtx();
      if (ctx && this.masterGain) {
        const now = ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(1.0, now, 0.08);
      }
      this.syncRainLoop();
      this.syncMusicLoop();
    } else {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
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
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      this.syncRainLoop();
      this.syncMusicLoop();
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
      this.masterGain.connect(this.ctx.destination);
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
    // 4-second seamless pink-tinted noise buffer for organic rain & water sprinkle foley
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
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
      }
      // Crossfade last 256 samples into start for seamless zero-click loop
      const fade = 256;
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

      // Warm boutique awning rain filter (soft mid-band patter without harsh hiss)
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 180;

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 950 + this.rainIntensity * 700;
      lp.Q.value = 0.7;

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
    const targetGain = 0.045 + this.rainIntensity * 0.085;
    this.rainFilter.frequency.setTargetAtTime(920 + this.rainIntensity * 720, now, 0.4);
    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setTargetAtTime(targetGain, now, 0.45);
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

  /** Plays one soft warm Rhodes electric piano chord + delicate pentatonic sparkle */
  private playRhodesBar() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain || ctx.state !== "running") return;

    const chord = LOFI_CHORDS[this.chordStep % LOFI_CHORDS.length];
    const now = ctx.currentTime + 0.04;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(this.isNight ? 1150 : 1550, now);
    filter.Q.value = 0.6;
    filter.connect(this.masterGain);

    // Warm electric piano chord voicing with gentle staggered harp-like attack
    chord.forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const dur = 2.85;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overGain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(freq * 2, start);
      overtone.detune.setValueAtTime(idx % 2 === 0 ? 3 : -3, start);

      const peak = (this.isNight ? 0.011 : 0.013) * (idx === 0 ? 1.15 : 0.85);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(peak * 0.45, start + 0.9);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      overGain.gain.setValueAtTime(0.0001, start);
      overGain.gain.exponentialRampToValueAtTime(peak * 0.22, start + 0.018);
      overGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(filter);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + dur + 0.05);
      overtone.stop(start + 0.72);
    });

    // Soft sparse melody bell note on alternating half-bars
    if (this.chordStep % 2 === 0 || this.chordStep % 4 === 3) {
      const noteFreq = LOFI_MELODY[this.chordStep % LOFI_MELODY.length];
      const start = now + 1.45;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(noteFreq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.011, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 1.35);
      osc.connect(g);
      g.connect(filter);
      osc.start(start);
      osc.stop(start + 1.4);
    }

    this.chordStep += 1;
  }

  private tone(freq: number, startOffset: number, duration: number, gainPeak: number, type: OscillatorType = "sine") {
    if (!this.enabled || this.suspended) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Soft brass shop wind-chime when the front glass door swings open for a customer */
  playDoorChime() {
    if (!this.enabled || this.suspended) return;
    const nowMs = Date.now();
    if (nowMs - this.lastDoorChimeAt < 4500) return;
    this.lastDoorChimeAt = nowMs;
    // Warm two-note brass bell (E5 + harmonic shimmer -> B4)
    this.tone(1318.5, 0, 0.55, 0.024, "sine");
    this.tone(2637.0, 0, 0.22, 0.008, "sine");
    this.tone(987.77, 0.17, 0.65, 0.022, "sine");
    this.tone(1975.5, 0.17, 0.25, 0.007, "sine");
  }

  /** Gentle filtered water sprinkle burst when Shah or Aisyah waters an indoor plant */
  playWaterSprinkle() {
    if (!this.enabled || this.suspended) return;
    const nowMs = Date.now();
    if (nowMs - this.lastSprinkleAt < 3500) return;
    this.lastSprinkleAt = nowMs;
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2100, now);
    bp.frequency.exponentialRampToValueAtTime(1450, now + 0.9);
    bp.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 2.0, 1.1);
  }

  /** Delicate ceramic mug clink when Shah & Aisyah enjoy their cozy tea break */
  playTeaClink() {
    if (!this.enabled || this.suspended) return;
    this.tone(2480, 0, 0.11, 0.022, "sine");
    this.tone(3320, 0.005, 0.09, 0.015, "sine");
    this.tone(2610, 0.16, 0.14, 0.016, "sine");
  }

  playForEvent(kind: ShopEventKind) {
    if (!this.enabled || this.suspended) return;
    switch (kind) {
      case "new_order":
      case "quotation":
        // Gentle boutique notification chime
        this.tone(659.25, 0, 0.28, 0.055, "triangle");
        this.tone(880, 0.13, 0.44, 0.05, "sine");
        this.tone(1318.5, 0.14, 0.3, 0.018, "sine");
        break;
      case "payment":
        // Bright warm payment sparkle
        this.tone(783.99, 0, 0.24, 0.045, "sine");
        this.tone(1046.5, 0.09, 0.36, 0.055, "sine");
        this.tone(1318.5, 0.18, 0.48, 0.04, "sine");
        this.tone(1567.98, 0.26, 0.42, 0.022, "sine");
        break;
      case "confirmed":
      case "assembly":
        // Crisp wooden brick snap double-tap
        this.tone(523.25, 0, 0.11, 0.042, "triangle");
        this.tone(659.25, 0.09, 0.14, 0.042, "triangle");
        break;
      case "ready":
      case "pickup_handover":
      case "rider_handover":
      case "completed":
        // Warm major chord arpeggio
        this.tone(523.25, 0, 0.32, 0.042, "sine");
        this.tone(659.25, 0.08, 0.36, 0.042, "sine");
        this.tone(783.99, 0.16, 0.48, 0.048, "sine");
        this.tone(1046.5, 0.24, 0.52, 0.028, "sine");
        break;
      case "cancelled":
        this.tone(440, 0, 0.22, 0.036, "sine");
        this.tone(349.23, 0.14, 0.34, 0.032, "sine");
        break;
    }
  }

  playClick() {
    if (!this.enabled || this.suspended) return;
    this.tone(740, 0, 0.06, 0.024, "sine");
  }
}

export const shopSound = new ShopSoundEngine();
