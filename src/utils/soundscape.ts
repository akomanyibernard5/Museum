import { settingsStore } from '../state/settings';
import { audio } from './audio';

/**
 * The museum's soundscape, synthesised live with the Web Audio API (no audio
 * files, original material):
 *
 *   music     a slow, warm ambient pad in D major with occasional soft bell
 *             notes; its mood changes a little in each space
 *   effects   soft interface clicks, footsteps that depend on the floor,
 *             and a gentle "whoosh" between spaces
 *
 * Everything goes through the same reverb and master volume as the piano.
 */

export type Surface = 'stone' | 'wood' | 'earth' | 'parquet' | 'concrete';
export type Mood = 'home' | 'hall' | 'picasso' | 'chopin' | 'shakespeare' | 'art' | 'music' | 'words';

/** Chords as MIDI notes (D major: Dmaj9 · Bm11 · Gmaj9 · Asus). */
const CHORDS = [
  [50, 57, 61, 64, 66],
  [47, 54, 57, 61, 64],
  [43, 50, 54, 57, 62],
  [45, 52, 57, 59, 64],
];
const BELLS = [74, 76, 78, 81, 83, 86, 88]; // D major pentatonic, high
const CHORD_SECONDS = 11;

/** Per space: transpose, music level, brightness of the filter, how often a bell sounds. */
const MOODS: Record<Mood, { shift: number; level: number; cutoff: number; bellEvery: number }> = {
  home: { shift: 0, level: 1, cutoff: 1300, bellEvery: 6 },
  hall: { shift: 0, level: 0.85, cutoff: 1200, bellEvery: 7 },
  picasso: { shift: 2, level: 0.7, cutoff: 1700, bellEvery: 5 },
  chopin: { shift: 0, level: 0.25, cutoff: 800, bellEvery: 14 }, // the piano and recordings take over
  shakespeare: { shift: -5, level: 0.7, cutoff: 900, bellEvery: 9 },
  art: { shift: 2, level: 0.75, cutoff: 1500, bellEvery: 6 },
  music: { shift: -3, level: 0.35, cutoff: 900, bellEvery: 12 }, // the records take over
  words: { shift: -2, level: 0.6, cutoff: 1000, bellEvery: 9 },
};

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

class Soundscape {
  private musicGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private sfxGain: GainNode | null = null;
  private chord = 0;
  private mood: Mood = 'home';
  private duck = 1; // lowered while a recording plays or the piano is in use
  private nextBell = 0;
  private chordStart = 0;

  constructor() {
    settingsStore.subscribe(() => this.applyLevels());
  }

  /** Start the soundscape. Must be called from a click or key press (browser rule). */
  start() {
    const g = audio.graph();
    if (!g || this.musicGain) {
      this.applyLevels();
      return;
    }
    const { ctx, bus } = g;
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = MOODS[this.mood].cutoff;
    this.filter.Q.value = 0.4;
    this.musicGain.connect(this.filter).connect(bus);
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 1;
    this.sfxGain.connect(bus);
    this.applyLevels();
    this.playChord();
    window.setInterval(() => this.tick(), 500);
  }

  setMood(mood: Mood) {
    this.mood = mood;
    if (!this.musicGain) return;
    const g = audio.graph();
    if (g && this.filter) this.filter.frequency.setTargetAtTime(MOODS[mood].cutoff, g.ctx.currentTime, 2);
    this.applyLevels();
  }

  /** Lower the music (0..1) while something else is playing. */
  setDuck(amount: number) {
    this.duck = amount;
    this.applyLevels();
  }

  private applyLevels() {
    if (!this.musicGain) return; // not started yet (no click so far)
    const g = audio.graph();
    if (!g || !this.musicGain || !this.sfxGain) return;
    const s = settingsStore.get();
    const music = s.music ? 0.16 * MOODS[this.mood].level * this.duck : 0;
    this.musicGain.gain.setTargetAtTime(music, g.ctx.currentTime, 1.6); // slow, smooth fades
    this.sfxGain.gain.setTargetAtTime(s.effects ? 1 : 0, g.ctx.currentTime, 0.05);
  }

  private tick() {
    if (!this.musicGain) return;
    const g = audio.graph();
    if (!g || !settingsStore.get().music) return;
    const now = g.ctx.currentTime;
    if (now >= this.chordStart + CHORD_SECONDS) {
      this.chord = (this.chord + 1) % CHORDS.length;
      this.playChord();
    }
    if (now >= this.nextBell) {
      this.bell();
      const every = MOODS[this.mood].bellEvery;
      this.nextBell = now + every * (0.6 + Math.random() * 0.8);
    }
  }

  /** One chord: soft, slowly swelling detuned voices that overlap with the next chord. */
  private playChord() {
    const g = audio.graph();
    if (!g || !this.musicGain) return;
    const { ctx } = g;
    const t = ctx.currentTime;
    this.chordStart = t;
    const shift = MOODS[this.mood].shift;
    const life = CHORD_SECONDS + 6;
    for (const note of CHORDS[this.chord]) {
      for (const detune of [-6, 5]) {
        const osc = ctx.createOscillator();
        osc.type = note < 52 ? 'sine' : 'triangle';
        osc.frequency.value = hz(note + shift);
        osc.detune.value = detune;
        const env = ctx.createGain();
        const peak = (note < 52 ? 0.22 : 0.11) / 2;
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(peak, t + 4.5);
        env.gain.setValueAtTime(peak, t + CHORD_SECONDS - 1);
        env.gain.linearRampToValueAtTime(0, t + life);
        osc.connect(env).connect(this.musicGain);
        osc.start(t);
        osc.stop(t + life + 0.1);
      }
    }
  }

  /** A soft, high bell note, like a distant chime. */
  private bell() {
    const g = audio.graph();
    if (!g || !this.musicGain) return;
    const { ctx } = g;
    const t = ctx.currentTime;
    const midi = BELLS[Math.floor(Math.random() * BELLS.length)] + MOODS[this.mood].shift;
    for (const [mult, level] of [
      [1, 0.05],
      [2.76, 0.012],
      [5.4, 0.005],
    ]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = hz(midi) * mult;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(level, t + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 4.5 / mult);
      osc.connect(env).connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 5);
    }
  }

  /** A short noise burst through a filter: the basis of clicks and footsteps. */
  private burst(opts: { type: BiquadFilterType; freq: number; q: number; gain: number; attack: number; decay: number; delay?: number; rate?: number }) {
    if (!this.sfxGain) return;
    const g = audio.graph();
    if (!g || !this.sfxGain || !settingsStore.get().effects) return;
    const { ctx, noise } = g;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.playbackRate.value = opts.rate ?? 1;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type;
    filter.frequency.value = opts.freq;
    filter.Q.value = opts.q;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(opts.gain, t + opts.attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + opts.attack + opts.decay);
    src.connect(filter).connect(env).connect(this.sfxGain);
    src.start(t, Math.random() * 1.5);
    src.stop(t + opts.attack + opts.decay + 0.05);
  }

  private tone(freq: number, endFreq: number, gain: number, decay: number, type: OscillatorType = 'sine', delay = 0) {
    if (!this.sfxGain) return;
    const g = audio.graph();
    if (!g || !this.sfxGain || !settingsStore.get().effects) return;
    const { ctx } = g;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + decay);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(env).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + decay + 0.05);
  }

  /** A soft, wooden interface click. */
  click() {
    this.tone(1250, 720, 0.07, 0.07);
    this.burst({ type: 'bandpass', freq: 3200, q: 1.2, gain: 0.025, attack: 0.002, decay: 0.03 });
  }

  /** Opening a panel or a close-up: a gentle rising two-note chime. */
  open() {
    this.tone(hz(81), hz(81), 0.035, 0.9);
    this.tone(hz(86), hz(86), 0.03, 1.1, 'sine', 0.08);
  }

  /** One footstep. `strength` 0..1 grows with walking speed. */
  step(surface: Surface, strength = 0.6) {
    const v = 0.85 + Math.random() * 0.3; // no two steps quite alike
    const s = strength * v;
    switch (surface) {
      case 'stone': // hard soles on limestone: a crisp tap with a little body
        this.burst({ type: 'bandpass', freq: 2400 * v, q: 1.4, gain: 0.07 * s, attack: 0.002, decay: 0.07 });
        this.tone(170 * v, 90, 0.05 * s, 0.06);
        break;
      case 'concrete':
        this.burst({ type: 'bandpass', freq: 1700 * v, q: 1.1, gain: 0.06 * s, attack: 0.002, decay: 0.06 });
        this.tone(140 * v, 80, 0.045 * s, 0.05);
        break;
      case 'parquet': // a warmer knock on wood
        this.burst({ type: 'bandpass', freq: 1100 * v, q: 1.6, gain: 0.06 * s, attack: 0.002, decay: 0.08 });
        this.tone(210 * v, 120, 0.06 * s, 0.08, 'triangle');
        break;
      case 'wood': // old timber boards: hollow, a little creak
        this.burst({ type: 'bandpass', freq: 800 * v, q: 2, gain: 0.07 * s, attack: 0.003, decay: 0.11 });
        this.tone(150 * v, 95, 0.07 * s, 0.1, 'triangle');
        break;
      case 'earth': // packed earth: soft, gritty, no ring
        this.burst({ type: 'lowpass', freq: 900 * v, q: 0.7, gain: 0.09 * s, attack: 0.006, decay: 0.12 });
        this.burst({ type: 'highpass', freq: 4000, q: 0.7, gain: 0.012 * s, attack: 0.004, decay: 0.08, delay: 0.01 });
        break;
    }
  }

  /** The soft swell of air when moving between spaces. */
  whoosh() {
    if (!this.sfxGain) return;
    const g = audio.graph();
    if (!g || !this.sfxGain || !settingsStore.get().effects) return;
    const { ctx, noise } = g;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(300, t);
    filter.frequency.exponentialRampToValueAtTime(1800, t + 0.9);
    filter.frequency.exponentialRampToValueAtTime(400, t + 1.8);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.06, t + 0.8);
    env.gain.linearRampToValueAtTime(0, t + 1.9);
    src.connect(filter).connect(env).connect(this.sfxGain);
    src.start(t);
    src.stop(t + 2);
  }
}

export const sound = new Soundscape();

/**
 * Soft clicks for every button in the interface. One listener for the whole
 * page; the piano keys are excluded (they make their own sound).
 */
export function installClickSounds() {
  const onDown = (e: PointerEvent) => {
    const el = (e.target as HTMLElement | null)?.closest('button, [role="radio"], [role="menuitem"], a, input[type="checkbox"]');
    if (!el || el.closest('.keyboard')) return;
    sound.click();
  };
  window.addEventListener('pointerdown', onDown, true);
  return () => window.removeEventListener('pointerdown', onDown, true);
}

// Development only: let automated tests check the soundscape.
if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __sound?: Soundscape }).__sound = sound;
