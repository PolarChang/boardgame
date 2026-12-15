export interface AmbientTrack {
  id: string;
  label: string;
  subtitle: string;
  tempoMs: number;
  /** Frequencies in Hz (D Dorian / A Dorian European medieval modes) */
  scaleHz: readonly number[];
  droneHz: readonly number[];
  waveform: OscillatorType;
  /** Optional custom MP3/OGG path under public/audio/ if user adds one later */
  customAudioSrc?: string;
}

export const AMBIENT_TRACKS: readonly AmbientTrack[] = [
  {
    id: "abbey-lute",
    label: "修道院魯特琴",
    subtitle: "歐式中古多利安調式 · 專注思索",
    tempoMs: 1450,
    // D3, E3, F3, G3, A3, B3, C4, D4, E4, F4 (D Dorian)
    scaleHz: [146.83, 164.81, 174.61, 196.0, 220.0, 246.94, 261.63, 293.66, 329.63, 349.23],
    droneHz: [73.42, 110.0, 146.83], // D2, A2, D3 fifth drone
    waveform: "triangle",
  },
  {
    id: "castle-harp",
    label: "古堡豎琴弦樂",
    subtitle: "柔和中古室內樂 · 舒緩沉浸",
    tempoMs: 1850,
    // A3, B3, C4, D4, E4, F#4, G4, A4 (A Dorian)
    scaleHz: [220.0, 246.94, 261.63, 293.66, 329.63, 369.99, 392.0, 440.0],
    droneHz: [110.0, 164.81, 220.0], // A2, E3, A3 fifth drone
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

// Gentle medieval motif indices (stepwise & fifth-leaning Dorian phrasing)
const MOTIFS: readonly (readonly number[])[] = [
  [0, 4, 3, 2, 4, 5, 4, 2],
  [4, 6, 7, 5, 4, 2, 1, 0],
  [0, 2, 4, 7, 6, 4, 3, 2],
  [2, 4, 5, 4, 2, 1, 2, 0],
];

/**
 * Zero-dependency Web Audio API procedural European medieval focus music engine.
 * Produces warm low-pass filtered plucked lute/harp notes over a soft fifth drone.
 */
export class MedievalAmbientEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private droneGain: GainNode | null = null;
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
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }

    this.stopVoices();
    this.running = true;

    const now = this.ctx.currentTime;
    this.masterGain?.gain.cancelScheduledValues(now);
    this.masterGain?.gain.setTargetAtTime(Math.max(0.0001, this.volume * 0.45), now, 0.4);

    this.startDrone();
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
      Math.max(0.0001, this.volume * 0.45),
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
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.15);
    }
    this.stopVoices();
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }

  private startDrone(): void {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(340, this.ctx.currentTime);

    const droneGain = this.ctx.createGain();
    droneGain.gain.setValueAtTime(0.16, this.ctx.currentTime);
    filter.connect(droneGain);
    droneGain.connect(this.masterGain);
    this.droneGain = droneGain;

    for (const freq of this.track.droneHz) {
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      osc.connect(filter);
      osc.start();
      this.droneOscs.push(osc);
    }
  }

  private stopVoices(): void {
    for (const osc of this.droneOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already stopped oscillators
      }
    }
    this.droneOscs = [];
    if (this.droneGain) {
      try {
        this.droneGain.disconnect();
      } catch {}
      this.droneGain = null;
    }
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private playStep(): void {
    if (!this.ctx || !this.masterGain) return;
    const motif = MOTIFS[this.motifIndex % MOTIFS.length];
    const noteIdx = motif[this.step % motif.length];
    const scale = this.track.scaleHz;
    const freq = scale[noteIdx % scale.length];

    // Occasional breath/rest for calm focus pacing
    const isRest = this.step % 8 === 7;
    this.step += 1;
    if (this.step % 8 === 0) {
      this.motifIndex = (this.motifIndex + 1) % MOTIFS.length;
    }
    if (isRest) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = this.track.waveform;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 1.1);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.32, now + 0.035);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 1.45);
  }
}
