export type MusicTrack = "mua-xuan-dau-tien" | "festive" | "lullaby";

const MUA_XUAN_DAU_TIEN_URL = "/assets/aistudio/MU_A_XUA_N__A__U_TIE_N_0e358dde.mp3";

interface NoteStep {
  melody?: number;
  harmony?: number;
  bass?: number;
  bell?: boolean;
}

const NOTE_FREQ: Record<string, number> = {
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880.0,
  C6: 1046.5,
};

// Bright, upbeat Vietnamese spring-inspired pentatonic celebration loop (C major pentatonic)
const FESTIVE_SCORE: NoteStep[] = [
  { melody: NOTE_FREQ.G5, harmony: NOTE_FREQ.E4, bass: NOTE_FREQ.C3, bell: true },
  { melody: NOTE_FREQ.A5 },
  { melody: NOTE_FREQ.G5, harmony: NOTE_FREQ.G4 },
  { melody: NOTE_FREQ.E5 },
  { melody: NOTE_FREQ.D5, harmony: NOTE_FREQ.G4, bass: NOTE_FREQ.G3, bell: true },
  { melody: NOTE_FREQ.E5 },
  { melody: NOTE_FREQ.G5, harmony: NOTE_FREQ.B4 },
  {},
  { melody: NOTE_FREQ.A5, harmony: NOTE_FREQ.C5, bass: NOTE_FREQ.A3, bell: true },
  { melody: NOTE_FREQ.G5 },
  { melody: NOTE_FREQ.E5, harmony: NOTE_FREQ.C4 },
  { melody: NOTE_FREQ.D5 },
  { melody: NOTE_FREQ.C5, harmony: NOTE_FREQ.E4, bass: NOTE_FREQ.F3, bell: true },
  { melody: NOTE_FREQ.D5 },
  { melody: NOTE_FREQ.E5, harmony: NOTE_FREQ.A4 },
  {},
  { melody: NOTE_FREQ.E5, harmony: NOTE_FREQ.G4, bass: NOTE_FREQ.C3, bell: true },
  { melody: NOTE_FREQ.G5 },
  { melody: NOTE_FREQ.A5, harmony: NOTE_FREQ.C5 },
  { melody: NOTE_FREQ.C6 },
  { melody: NOTE_FREQ.A5, harmony: NOTE_FREQ.C5, bass: NOTE_FREQ.F3, bell: true },
  { melody: NOTE_FREQ.G5 },
  { melody: NOTE_FREQ.E5, harmony: NOTE_FREQ.A4 },
  { melody: NOTE_FREQ.G5 },
  { melody: NOTE_FREQ.D5, harmony: NOTE_FREQ.G4, bass: NOTE_FREQ.G3, bell: true },
  { melody: NOTE_FREQ.E5 },
  { melody: NOTE_FREQ.D5, harmony: NOTE_FREQ.B4 },
  { melody: NOTE_FREQ.A4 },
  { melody: NOTE_FREQ.C5, harmony: NOTE_FREQ.E4, bass: NOTE_FREQ.C3, bell: true },
  { melody: NOTE_FREQ.G5 },
  { melody: NOTE_FREQ.C6, harmony: NOTE_FREQ.E5, bell: true },
  {},
];

// Gentle midnight chimes melody
const LULLABY_SCORE: NoteStep[] = [
  { melody: NOTE_FREQ.E5, harmony: NOTE_FREQ.C4, bass: NOTE_FREQ.C3 },
  {},
  { melody: NOTE_FREQ.G5, harmony: NOTE_FREQ.E4 },
  {},
  { melody: NOTE_FREQ.A5, harmony: NOTE_FREQ.C4, bass: NOTE_FREQ.F3 },
  {},
  { melody: NOTE_FREQ.G5, harmony: NOTE_FREQ.A4 },
  {},
  { melody: NOTE_FREQ.E5, harmony: NOTE_FREQ.G4, bass: NOTE_FREQ.G3 },
  {},
  { melody: NOTE_FREQ.D5, harmony: NOTE_FREQ.B4 },
  {},
  { melody: NOTE_FREQ.C5, harmony: NOTE_FREQ.E4, bass: NOTE_FREQ.A3 },
  {},
  {},
  {},
  { melody: NOTE_FREQ.D5, harmony: NOTE_FREQ.F4, bass: NOTE_FREQ.D3 },
  {},
  { melody: NOTE_FREQ.E5, harmony: NOTE_FREQ.A4 },
  {},
  { melody: NOTE_FREQ.G5, harmony: NOTE_FREQ.B4, bass: NOTE_FREQ.G3 },
  {},
  { melody: NOTE_FREQ.E5, harmony: NOTE_FREQ.G4 },
  {},
  { melody: NOTE_FREQ.C5, harmony: NOTE_FREQ.E4, bass: NOTE_FREQ.C3 },
  { melody: NOTE_FREQ.E5 },
  { melody: NOTE_FREQ.G5, harmony: NOTE_FREQ.E4, bell: true },
  {},
  { melody: NOTE_FREQ.C5, harmony: NOTE_FREQ.G4, bass: NOTE_FREQ.C3 },
  {},
  {},
  {},
];

export class FestiveAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;
  private mp3Audio: HTMLAudioElement | null = null;
  private stepIndex = 0;
  private playing = false;
  private track: MusicTrack = "mua-xuan-dau-tien";
  private sfxEnabled = true;

  private ensureMp3Audio(): HTMLAudioElement | null {
    if (typeof window === "undefined" || typeof Audio === "undefined") return null;
    if (!this.mp3Audio) {
      const audio = new Audio(MUA_XUAN_DAU_TIEN_URL);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = 0.65;
      this.mp3Audio = audio;
    }
    return this.mp3Audio;
  }

  private async playMp3(): Promise<boolean> {
    const audio = this.ensureMp3Audio();
    if (!audio) return false;
    try {
      await audio.play();
      return true;
    } catch {
      return false;
    }
  }

  private pauseMp3(): void {
    if (this.mp3Audio) {
      this.mp3Audio.pause();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.24;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {
        // Browsers may block resume outside user gestures.
      });
    }

    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 0.6;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public getTrack(): MusicTrack {
    return this.track;
  }

  public setTrack(nextTrack: MusicTrack): void {
    if (this.track === nextTrack) return;
    this.track = nextTrack;
    this.stepIndex = 0;
    if (this.playing) {
      this.stopTimer();
      this.pauseMp3();
      if (this.track === "mua-xuan-dau-tien") {
        void this.playMp3();
      } else {
        const ctx = this.ensureContext();
        if (ctx) {
          this.playStep();
          this.startTimer();
        }
      }
    }
  }

  public async start(): Promise<boolean> {
    if (this.playing) return true;

    if (this.track === "mua-xuan-dau-tien") {
      // Also wake AudioContext for firework SFX when supported.
      this.ensureContext();
      const ok = await this.playMp3();
      if (!ok) return false;
      this.playing = true;
      return true;
    }

    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
    } catch {
      return false;
    }
    this.playing = true;
    this.playStep();
    this.startTimer();
    return true;
  }

  public stop(): void {
    this.playing = false;
    this.stopTimer();
    this.pauseMp3();
  }

  public dispose(): void {
    this.stop();
    if (this.mp3Audio) {
      this.mp3Audio.removeAttribute("src");
      this.mp3Audio.load();
      this.mp3Audio = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
    }
  }

  private startTimer(): void {
    const intervalMs = this.track === "festive" ? 245 : 360;
    this.timerId = window.setInterval(() => this.playStep(), intervalMs);
  }

  private stopTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private playStep(): void {
    if (!this.playing || !this.ctx || !this.masterGain) return;
    const score = this.track === "festive" ? FESTIVE_SCORE : LULLABY_SCORE;
    const step = score[this.stepIndex % score.length];
    this.stepIndex = (this.stepIndex + 1) % score.length;

    const now = this.ctx.currentTime;
    const duration = this.track === "festive" ? 0.42 : 0.78;

    if (step.melody) {
      this.triggerBell(step.melody, now, duration, this.track === "festive" ? 0.24 : 0.18, "triangle");
      this.triggerBell(step.melody * 2, now, duration * 0.55, 0.05, "sine");
    }

    if (step.harmony) {
      this.triggerPad(step.harmony, now, duration * 1.9, 0.09);
    }

    if (step.bass) {
      this.triggerBass(step.bass, now, duration * 2.1, this.track === "festive" ? 0.18 : 0.12);
    }

    if (step.bell && this.track === "festive") {
      this.triggerShaker(now);
    }
  }

  private triggerBell(
    frequency: number,
    time: number,
    duration: number,
    volume: number,
    wave: OscillatorType
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(frequency, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private triggerPad(frequency: number, time: number, duration: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  private triggerBass(frequency: number, time: number, duration: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  private triggerShaker(time: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(6500, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.04, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    source.start(time);
    source.stop(time + 0.08);
  }

  public playFireworkBurst(scale = 1): void {
    if (!this.sfxEnabled || !this.playing) return;
    const ctx = this.ctx;
    const master = this.masterGain;
    const buffer = this.noiseBuffer;
    if (!ctx || !master || !buffer || ctx.state !== "running") return;

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(520 + Math.random() * 480, now);
    filter.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    const peak = Math.min(0.22, 0.1 * scale);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
    source.stop(now + 0.38);

    // Subtle low thump
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    subGain.gain.setValueAtTime(Math.min(0.16, 0.08 * scale), now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    sub.connect(subGain);
    subGain.connect(master);
    sub.start(now);
    sub.stop(now + 0.24);
  }

  public playHorn(frequency = 520, isCar = false): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    const master = this.masterGain;
    if (!ctx || !master) return;

    const now = ctx.currentTime;
    const freqs = isCar ? [frequency, frequency * 1.26] : [frequency];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isCar ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(f, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(isCar ? 0.14 : 0.18, now + 0.015);
      gain.gain.setValueAtTime(isCar ? 0.12 : 0.15, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(isCar ? 1400 : 2200, now);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }

  public playPickupChime(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    const master = this.masterGain;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const notes = [659.25, 880, 1046.5];
    notes.forEach((freq, idx) => {
      this.triggerBell(freq, now + idx * 0.06, 0.28, 0.16, "triangle");
    });
  }

  public playCheer(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    const master = this.masterGain;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.triggerBell(freq, now + idx * 0.08, 0.42, 0.18, "sine");
    });
  }
}
