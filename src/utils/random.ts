/**
 * Seeded random number generator (mulberry32).
 * The same seed always produces the same sequence, which keeps generated
 * artworks reproducible ("artwork #1907" always looks the same).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randRange = (rng: () => number, min: number, max: number) => min + rng() * (max - min);
export const randInt = (rng: () => number, min: number, maxInclusive: number) =>
  Math.floor(randRange(rng, min, maxInclusive + 1));
export const pick = <T,>(rng: () => number, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
