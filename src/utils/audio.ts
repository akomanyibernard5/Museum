import { settingsStore } from '../state/settings';
import { clamp } from './random';

/**
 * A small piano-like synthesizer built on the Web Audio API.
 * No recordings are used: every note is generated live.
 *
 * Signal flow:
 *   note voices ─┐
 *   ambience  ───┴─> bus ─┬─> dry ────────────┐
 *                         └─> reverb ─> wet ──┴─> compressor ─> master ─> speakers
 *
 * One piano note = several sine waves at the harmonic frequencies of the note
 * (slightly stretched, as on a real piano), a fast attack, a long decay and a
 * lowpass filter that darkens over time. A tiny burst of filtered noise
 * imitates the felt hammer hitting the string.
 */

interface Voice {
  midi: number;
  output: GainNode;
  sources: AudioScheduledSourceNode[];
  released: boolean;
}

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

const MAX_VOICES = 28;

export const midiToFrequency = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const midiToName = (midi: number) => `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private voices: Voice[] = [];
  private ambience: { gain: GainNode; sources: AudioScheduledSourceNode[] } | null = null;
  sustain = false;

  constructor() {
    // Keep master volume in sync with the visitor's settings.
    settingsStore.subscribe(() => this.applyVolume());
  }

  get supported(): boolean {
    return typeof window !== 'undefined' && !!(window.AudioContext || (window as WebkitWindow).webkitAudioContext);
  }

  get ambienceOn(): boolean {
    return this.ambience !== null;
  }

  /** Create the audio graph on first use. Browsers only allow this after a click or key press. */
  private ensure(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    }
    const Ctor = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 12;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.25;

      const bus = ctx.createGain();
      const dry = ctx.createGain();
      dry.gain.value = 0.85;
      const wet = ctx.createGain();
      wet.gain.value = 0.34;
      const reverb = ctx.createConvolver();
      reverb.buffer = this.makeImpulse(ctx, 3, 2.6);

      bus.connect(dry).connect(compressor);
      bus.connect(reverb).connect(wet).connect(compressor);
      compressor.connect(master).connect(ctx.destination);

      this.noise = this.makeNoise(ctx, 2);
      this.ctx = ctx;
      this.master = master;
      this.bus = bus;
      this.applyVolume();
      return ctx;
    } catch (error) {
      console.warn('[House of Makers] Audio unavailable:', error);
      return null;
    }
  }

  /** A synthetic "concert hall" impulse response: decaying stereo noise. */
  private makeImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buffer;
  }

  private makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  applyVolume() {
    if (!this.ctx || !this.master) return;
    const { volume, muted } = settingsStore.get();
    const target = muted ? 0 : volume * volume * 0.95; // squared feels more natural to the ear
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  /** Must be called from a click/keypress so the browser allows sound. */
  unlock() {
    this.ensure();
  }

  /** The shared audio graph (for the soundscape: music and sound effects). Null until unlocked. */
  graph(): { ctx: AudioContext; bus: GainNode; noise: AudioBuffer } | null {
    const ctx = this.ensure();
    if (!ctx || !this.bus || !this.noise) return null;
    return { ctx, bus: this.bus, noise: this.noise };
  }

  playNote(midi: number, velocity = 0.75) {
    const ctx = this.ensure();
    if (!ctx || !this.bus || !this.noise) return;

    // Voice stealing: if too many notes ring, quickly fade the oldest.
    const active = this.voices.filter((v) => !v.released);
    if (active.length >= MAX_VOICES) this.release(active[0], 0.05);

    const t = ctx.currentTime + 0.005;
    const f = midiToFrequency(midi);
    const v = clamp(velocity, 0.05, 1);

    const output = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.4;
    filter.frequency.setValueAtTime(Math.min(16000, f * 9 + 1800 * v), t);
    filter.frequency.exponentialRampToValueAtTime(Math.min(16000, Math.max(f * 2.5, 500)), t + 1.8);
    filter.connect(output);
    output.connect(this.bus);

    // Low notes ring longer than high notes, like a real piano.
    const decay = clamp(4.4 - (midi - 40) * 0.065, 1.1, 4.6);
    const level = 0.15 * v * (midi > 84 ? 0.8 : 1);
    output.gain.setValueAtTime(0.0001, t);
    output.gain.exponentialRampToValueAtTime(level, t + 0.004);
    output.gain.exponentialRampToValueAtTime(level * 0.4, t + 0.3);
    output.gain.exponentialRampToValueAtTime(0.0008, t + decay);

    const sources: AudioScheduledSourceNode[] = [];
    const partials: Array<[number, number]> = [
      [1, 1],
      [2, 0.5],
      [3, 0.26],
      [4, 0.14],
      [5, 0.08],
      [6, 0.05],
      [7, 0.025],
    ];
    const inharmonicity = 0.00035;
    for (const [n, amp] of partials) {
      const freq = f * n * Math.sqrt(1 + inharmonicity * n * n);
      if (freq > 18000) continue;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(amp, t);
      // Higher harmonics fade sooner, so the tone mellows as it rings.
      g.gain.exponentialRampToValueAtTime(Math.max(amp * 0.001, 0.00001), t + decay / Math.pow(n, 0.55));
      osc.connect(g).connect(filter);
      osc.start(t);
      osc.stop(t + decay + 0.05);
      sources.push(osc);
    }

    // A slightly detuned copy of the fundamental gives a warmer, chorused tone.
    const detuned = ctx.createOscillator();
    detuned.frequency.value = f * 1.0009;
    const dg = ctx.createGain();
    dg.gain.value = 0.32;
    detuned.connect(dg).connect(filter);
    detuned.start(t);
    detuned.stop(t + decay + 0.05);
    sources.push(detuned);

    // Hammer "thump".
    const hammer = ctx.createBufferSource();
    hammer.buffer = this.noise;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = Math.min(f * 3, 6000);
    band.Q.value = 0.9;
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.05 * v, t);
    hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    hammer.connect(band).connect(hg).connect(this.bus);
    hammer.start(t, Math.random() * 1.5, 0.07);

    const voice: Voice = { midi, output, sources, released: false };
    this.voices.push(voice);

    detuned.onended = () => {
      output.disconnect();
      this.voices = this.voices.filter((x) => x !== voice);
    };
  }

  /** Key lifted: damp the note (unless the sustain pedal is down). */
  releaseNote(midi: number) {
    if (this.sustain) return;
    this.voices.filter((v) => v.midi === midi && !v.released).forEach((v) => this.release(v, 0.4));
  }

  private release(voice: Voice, time: number) {
    if (!this.ctx || voice.released) return;
    voice.released = true;
    const now = this.ctx.currentTime;
    const g = voice.output.gain;
    if (typeof g.cancelAndHoldAtTime === 'function') {
      g.cancelAndHoldAtTime(now);
    } else {
      const current = g.value;
      g.cancelScheduledValues(now);
      g.setValueAtTime(current, now);
    }
    g.setTargetAtTime(0.0001, now, time / 4);
    voice.sources.forEach((s) => {
      try {
        s.stop(now + time + 0.1);
      } catch {
        /* already stopped */
      }
    });
  }

  /** Sustain pedal. When lifted, notes whose keys aren't held are damped. */
  setSustain(on: boolean, heldKeys: Set<number>) {
    this.sustain = on;
    if (!on) {
      this.voices.filter((v) => !v.released && !heldKeys.has(v.midi)).forEach((v) => this.release(v, 0.4));
    }
  }

  /** Soft night ambience: a slow D-flat major 7 pad plus a whisper of rain. */
  startAmbience() {
    const ctx = this.ensure();
    if (!ctx || !this.bus || !this.noise || this.ambience) return;
    const t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + 3);
    gain.connect(this.bus);
    const sources: AudioScheduledSourceNode[] = [];

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 1000;
    padFilter.connect(gain);

    [49, 56, 65, 72].forEach((midi, i) => {
      const noteGain = ctx.createGain();
      noteGain.gain.value = 0.03;
      noteGain.connect(padFilter);
      // Each note breathes at its own slow rate.
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.06 + i * 0.023;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.018;
      lfo.connect(lfoDepth).connect(noteGain.gain);
      lfo.start(t);
      sources.push(lfo);
      [-5, 5].forEach((cents) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = midiToFrequency(midi);
        osc.detune.value = cents;
        osc.connect(noteGain);
        osc.start(t);
        sources.push(osc);
      });
    });

    const rain = ctx.createBufferSource();
    rain.buffer = this.noise;
    rain.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 2800;
    rainFilter.Q.value = 0.6;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.022;
    rain.connect(rainFilter).connect(rainGain).connect(gain);
    rain.start(t);
    sources.push(rain);

    this.ambience = { gain, sources };
  }

  stopAmbience() {
    if (!this.ctx || !this.ambience) return;
    const { gain, sources } = this.ambience;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.8);
    sources.forEach((s) => {
      try {
        s.stop(now + 0.9);
      } catch {
        /* ignore */
      }
    });
    setTimeout(() => gain.disconnect(), 1000);
    this.ambience = null;
  }

  /** Silence everything immediately (used by "Stop" and when leaving the exhibit). */
  stopAll() {
    this.voices.forEach((v) => this.release(v, 0.08));
    this.stopAmbience();
  }
}

/** One shared engine for the whole app. */
export const audio = new AudioEngine();
