import type { ShopEventKind } from "@/lib/shop3d";

/**
 * Lightweight synthesized boutique audio cues using Web Audio API (zero external audio files).
 * Muted by default; activates only when staff toggles Sound ON.
 */
class ShopSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;

  setEnabled(on: boolean) {
    this.enabled = on;
    if (on && typeof window !== "undefined") {
      this.ensureCtx();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, startOffset: number, duration: number, gainPeak: number, type: OscillatorType = "sine") {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playForEvent(kind: ShopEventKind) {
    if (!this.enabled) return;
    switch (kind) {
      case "new_order":
      case "quotation":
        // Gentle boutique doorbell two-tone
        this.tone(659.25, 0, 0.28, 0.06, "triangle");
        this.tone(880, 0.14, 0.42, 0.055, "sine");
        break;
      case "payment":
        // Bright warm payment chime
        this.tone(783.99, 0, 0.22, 0.05, "sine");
        this.tone(1046.5, 0.1, 0.36, 0.06, "sine");
        this.tone(1318.5, 0.2, 0.45, 0.04, "sine");
        break;
      case "confirmed":
      case "assembly":
        // Crisp brick click double-tap
        this.tone(523.25, 0, 0.12, 0.045, "triangle");
        this.tone(659.25, 0.09, 0.14, 0.045, "triangle");
        break;
      case "ready":
      case "pickup_handover":
      case "rider_handover":
      case "completed":
        // Warm major chord arpeggio
        this.tone(523.25, 0, 0.3, 0.045, "sine");
        this.tone(659.25, 0.08, 0.35, 0.045, "sine");
        this.tone(783.99, 0.16, 0.45, 0.05, "sine");
        break;
      case "cancelled":
        this.tone(440, 0, 0.22, 0.04, "sine");
        this.tone(349.23, 0.14, 0.32, 0.035, "sine");
        break;
    }
  }

  playClick() {
    if (!this.enabled) return;
    this.tone(720, 0, 0.065, 0.025, "sine");
  }
}

export const shopSound = new ShopSoundEngine();
