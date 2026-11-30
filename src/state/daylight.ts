import { useEffect, useState } from 'react';
import { settingsStore, type TimeOfDay } from './settings';
import { useStore } from '../utils/store';

/**
 * The Grand Hall's fourth dimension: its daylight follows the time of day,
 * by default the visitor's own clock. This module turns an hour (0–24) into
 * the light coming through the oculus and skylights.
 */

export interface Daylight {
  hour: number;
  /** Name of the moment, for the interface ("Golden hour"). */
  label: string;
  /** Sun strength 0..1, its colour, and where it is (radians). */
  sun: number;
  sunColor: string;
  azimuth: number;
  elevation: number;
  /** Colour of the sky seen through the skylights and the oculus. */
  sky: string;
  /** Fill light in the hall, 0..1. */
  ambient: number;
  /** How much the chandeliers' candles count, 0..1 (more at night). */
  candles: number;
}

interface Key {
  h: number;
  sun: number;
  sunColor: string;
  sky: string;
  ambient: number;
  candles: number;
  label: string;
}

/** Keyframes through a day. Between them, everything is blended smoothly. */
const KEYS: Key[] = [
  { h: 0, sun: 0, sunColor: '#8fa2d6', sky: '#141b33', ambient: 0.35, candles: 1, label: 'Night' },
  { h: 5.5, sun: 0, sunColor: '#8fa2d6', sky: '#1d2747', ambient: 0.4, candles: 1, label: 'Night' },
  { h: 7, sun: 0.45, sunColor: '#ffc08a', sky: '#f3c7a4', ambient: 0.6, candles: 0.7, label: 'Dawn' },
  { h: 9, sun: 0.85, sunColor: '#ffe6c7', sky: '#f4e6d2', ambient: 0.85, candles: 0.35, label: 'Morning' },
  { h: 13, sun: 1, sunColor: '#fff4e2', sky: '#f8eedf', ambient: 1, candles: 0.25, label: 'Midday' },
  { h: 17, sun: 0.85, sunColor: '#ffdcae', sky: '#f6dcb8', ambient: 0.9, candles: 0.35, label: 'Afternoon' },
  { h: 19, sun: 0.55, sunColor: '#ff9a5c', sky: '#f2a272', ambient: 0.7, candles: 0.7, label: 'Golden hour' },
  { h: 20.5, sun: 0.1, sunColor: '#c77a8f', sky: '#4a3a5e', ambient: 0.5, candles: 0.95, label: 'Dusk' },
  { h: 22, sun: 0, sunColor: '#8fa2d6', sky: '#141b33', ambient: 0.35, candles: 1, label: 'Night' },
  { h: 24, sun: 0, sunColor: '#8fa2d6', sky: '#141b33', ambient: 0.35, candles: 1, label: 'Night' },
];

const FIXED: Record<Exclude<TimeOfDay, 'live'>, number> = { morning: 9.5, noon: 13, sunset: 19, night: 23 };

function mixColor(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

export function daylightAt(hour: number): Daylight {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = (h - a.h) / (b.h - a.h || 1);
  const s = t * t * (3 - 2 * t); // smooth step between keyframes
  // The sun rises in the east around 6:00 and sets in the west around 20:00.
  const dayT = Math.min(1, Math.max(0, (h - 6) / 14));
  return {
    hour: h,
    label: t < 0.5 ? a.label : b.label,
    sun: a.sun + (b.sun - a.sun) * s,
    sunColor: mixColor(a.sunColor, b.sunColor, s),
    azimuth: -Math.PI / 2 + dayT * Math.PI,
    elevation: 0.35 + Math.sin(dayT * Math.PI) * 0.9,
    sky: mixColor(a.sky, b.sky, s),
    ambient: a.ambient + (b.ambient - a.ambient) * s,
    candles: a.candles + (b.candles - a.candles) * s,
  };
}

const nowHour = () => {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
};

/** The daylight right now (re-evaluated every 20 seconds, and when the setting changes). */
export function useDaylight(): Daylight {
  const mode = useStore(settingsStore, (s) => s.timeOfDay);
  const [hour, setHour] = useState(() => (mode === 'live' ? nowHour() : FIXED[mode]));
  useEffect(() => {
    if (mode !== 'live') {
      setHour(FIXED[mode]);
      return;
    }
    setHour(nowHour());
    const id = window.setInterval(() => setHour(nowHour()), 20000);
    return () => window.clearInterval(id);
  }, [mode]);
  return daylightAt(hour);
}

export const formatHour = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
