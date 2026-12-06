/*
 * Rule 2 (checks test the skill): options are shuffled per student, so the right answer is not usually last. The order is
 * stable for one student (a seed kept in this browser) and different between students; the same item always shows its
 * options in the same order on that device (a reload does not move them under a finger).
 */

const SEED_KEY = "cefro_shuffle_seed";

/** This browser's shuffle seed (made once). "0" where storage is not available: the order is still valid, just shared. */
export function studentSeed(): string {
  try {
    let seed = window.localStorage.getItem(SEED_KEY);
    if (!seed) {
      seed = Math.random().toString(36).slice(2, 12);
      window.localStorage.setItem(SEED_KEY, seed);
    }
    return seed;
  } catch {
    return "0";
  }
}

/** A string to a 32-bit number (FNV-1a). */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small seeded random generator. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `items` in an order fixed by `seed` and `key` (the item's id). Never changes the input. */
export function shuffleFor<T>(seed: string, key: string, items: readonly T[]): T[] {
  const out = [...items];
  const next = random(hash(`${seed}|${key}`));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
