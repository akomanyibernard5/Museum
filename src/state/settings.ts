import { createStore } from '../utils/store';

/** The Grand Hall's light: follow the visitor's clock, or a fixed time of day. */
export type TimeOfDay = 'live' | 'morning' | 'noon' | 'sunset' | 'night';

/** Visitor preferences shared by the whole museum. */
export interface Settings {
  volume: number; // 0..1
  muted: boolean;
  reducedMotion: boolean;
  lowQuality: boolean; // switched on automatically if the frame rate drops
  music: boolean; // soft background music
  effects: boolean; // clicks, footsteps, transitions
  timeOfDay: TimeOfDay;
  /** Show other visitors exploring the museum. */
  crowd: boolean;
}

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const settingsStore = createStore<Settings>({
  volume: 0.7,
  muted: false,
  reducedMotion: prefersReducedMotion,
  lowQuality: false,
  music: true,
  effects: true,
  timeOfDay: 'live',
  crowd: true,
});
