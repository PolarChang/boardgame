export interface AmbientTrack {
  id: string;
  label: string;
  subtitle: string;
  tempoMs: number;
  /**
   * Midrange frequencies in Hz (strictly >= 220 Hz) tuned for balanced playback
   * across headphones, phone speakers, laptop speakers, and desktop speakers.
   */
  scaleHz: readonly number[];
  /** Soft harmonic accompaniment notes (also >= 220 Hz, plucked briefly — no continuous drone) */
  harmonyHz: readonly number[];
  waveform: OscillatorType;
  /** Optional custom MP3/OGG path under public/audio/ if user adds one later */
  customAudioSrc?: string;
}

export const AMBIENT_TRACKS: readonly AmbientTrack[] = [
  {
    id: "abbey-lute",
    label: "修道院魯特琴",
    subtitle: "歐式中古多利安調式 · 專注思索",
    tempoMs: 1350,
    // D4, E4, F4, G4, A4, B4, C5, D5 (D Dorian, 293–587 Hz — clear on phone & gentle on headphones)
    scaleHz: [293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33],
    // Soft plucked accompaniment roots: D4, C4, A3 (220–294 Hz, never sub-bass)
    harmonyHz: [293.66, 261.63, 220.0, 261.63],
    waveform: "triangle",
  },
  {
    id: "castle-harp",
    label: "古堡豎琴弦樂",
    subtitle: "柔和中古室內樂 · 舒緩沉浸",
    tempoMs: 1650,
    // A4, B4, C5, D5, E5, F#5, G5 (A Dorian, 440–784 Hz — airy harp register)
    scaleHz: [440.0, 493.88, 523.25, 587.33, 659.25, 739.99, 783.99],
    // Soft plucked accompaniment: A3, G3? Keep >= 220 Hz -> A3, C4, D4, E4
    harmonyHz: [220.0, 261.63, 293.66, 329.63],
    waveform: "sine",
  },
] as const;

export const AMBIENT_STORAGE_KEYS = {
  volume: "boardgame-ambient-volume",
  trackId: "boardgame-ambient-track",
} as const;

export const AMBIENT_PAUSE_EVENT = "boardgame:ambient-pause";

export function requestAmbientPause(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(AMBIENT_PAUSE_EVENT));
}

export function getAmbientTrackById(id: string | null | undefined): AmbientTrack {
  return AMBIENT_TRACKS.find((t) => t.id === id) ?? AMBIENT_TRACKS[0];
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0.35;
  return Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;
}

// Gentle medieval stepwise & fifth-leaning Dorian motifs
const MOTIFS: readonly (readonly number[])[] = [
  [0, 2, 4, 3, 2, 4, 5, 4],
  [4, 6, 7, 5, 4, 2, 1, 0],
  [0, 4, 3, 2, 1, 2, 4, 2],
  [2, 4, 5, 4, 3, 2, 1, 0],
];

/**
 * Zero-dependency Web Audio API European medieval plucked lute/harp engine.
 * Master chain: High-pass (220 Hz, removes headphone sub-bass rumble) ->
 * Warm low-pass (2800 Hz, prevents phone/laptop speaker harshness) ->
 * Soft delay reverb -> DynamicsCompressor (consistent loudness across devices).
 */
export class MedievalAmbientEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private motifIndex = 0;
  private track: AmbientTrack = AMBIENT_TRACKS[0];
  private volume = 0.35;
  private running = false;

  public start(track: AmbientTrack, volume: number): boolean {
    if (typeof window === "undefined") return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    this.track = track;
    this.volume = clampVolume(volume);

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.setupMasterChain();
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }

    this.clearTimer();
    this.running = true;

    const now = this.ctx.currentTime;
    this.masterGain?.gain.cancelScheduledValues(now);
    this.masterGain?.gain.setTargetAtTime(Math.max(0.0001, this.volume * 0.55), now, 0.25);

    this.playStep();
    this.timer = window.setInterval(() => {
      if (this.running) this.playStep();
    }, this.track.tempoMs);

    return true;
  }

  public setVolume(volume: number): void {
    this.volume = clampVolume(volume);
    if (!this.ctx || !this.masterGain || !this.running) return;
    this.masterGain.gain.setTargetAtTime(
      Math.max(0.0001, this.volume * 0.55),
      this.ctx.currentTime,
      0.12
    );
  }

  public switchTrack(track: AmbientTrack): void {
    this.track = track;
    if (!this.running) return;
    this.start(track, this.volume);
  }

  public stop(): void {
    this.running = false;
    this.clearTimer();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.15);
    }
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.voiceBus = null;
    }
  }

  private setupMasterChain(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const voiceBus = this.ctx.createGain();
    voiceBus.gain.setValueAtTime(1.0, now);

    // Cut sub-bass (< 220 Hz) so headphones have zero rumble/hum/ear pressure
    const highpass = this.ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.setValueAtTime(220, now);
    highpass.Q.setValueAtTime(0.7, now);

    // Gentle top-end rolloff so phone & laptop speakers stay warm and never piercing
    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(2800, now);
    lowpass.Q.setValueAtTime(0.6, now);

    // Subtle wooden-room echo (soft feedback delay, filtered warm)
    const delay = this.ctx.createDelay(1.0);
    delay.delayTime.setValueAtTime(0.36, now);

    const delayFilter = this.ctx.createBiquadFilter();
    delayFilter.type = "lowpass";
    delayFilter.frequency.setValueAtTime(1100, now);

    const feedback = this.ctx.createGain();
    feedback.gain.setValueAtTime(0.24, now);

    const wetGain = this.ctx.createGain();
    wetGain.gain.setValueAtTime(0.28, now);

    // Gentle compressor for even loudness across IEM headphones and small phone speakers
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-18, now);
    compressor.knee.setValueAtTime(20, now);
    compressor.ratio.setValueAtTime(4, now);
    compressor.attack.setValueAtTime(0.01, now);
    compressor.release.setValueAtTime(0.25, now);

    const masterGain = this.ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);

    // Dry path
    voiceBus.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(compressor);

    // Wet room-reverb path
    lowpass.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delay);
    delayFilter.connect(wetGain);
    wetGain.connect(compressor);

    compressor.connect(masterGain);
    masterGain.connect(this.ctx.destination);

    this.voiceBus = voiceBus;
    this.masterGain = masterGain;
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private pluckNote(freq: number, peakGain: number, durationSec: number, startOffsetSec = 0): void {
    if (!this.ctx || !this.voiceBus) return;
    const now = this.ctx.currentTime + startOffsetSec;

    // Fundamental plucked string
    const osc = this.ctx.createOscillator();
    osc.type = this.track.waveform;
    osc.frequency.setValueAtTime(freq, now);

    // Subtle soft octave overtone for acoustic lute/harp shimmer
    const overtone = this.ctx.createOscillator();
    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 2, now);
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.14, now);

    // Natural string damping: brighter at attack, warmer as it decays
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(650, now + durationSec * 0.85);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + 0.022);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(env);
    env.connect(this.voiceBus);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + durationSec + 0.08);
    overtone.stop(now + durationSec + 0.08);
  }

  private playStep(): void {
    if (!this.ctx || !this.voiceBus) return;
    const motif = MOTIFS[this.motifIndex % MOTIFS.length];
    const stepInBar = this.step % motif.length;
    const noteIdx = motif[stepInBar];
    const scale = this.track.scaleHz;
    const freq = scale[noteIdx % scale.length];

    // Gentle breath on beat 8 for calm focus pacing
    const isRest = stepInBar === 7;
    const isBarStart = stepInBar === 0 || stepInBar === 4;
    const barNumber = Math.floor(this.step / 4);

    this.step += 1;
    if (this.step % 8 === 0) {
      this.motifIndex = (this.motifIndex + 1) % MOTIFS.length;
    }

    // Soft plucked accompaniment chord root on beat 1 & 5 (brief pluck, zero drone hum)
    if (isBarStart && this.track.harmonyHz.length > 0) {
      const harmonyFreq = this.track.harmonyHz[barNumber % this.track.harmonyHz.length];
      this.pluckNote(harmonyFreq, 0.14, 1.9, 0);
    }

    if (isRest) return;

    // Slight strum offset when paired with accompaniment for natural human feel
    this.pluckNote(freq, 0.24, 1.45, isBarStart ? 0.06 : 0);
  }
}
