/** The flowing wave (option B, owner 23 Dec) as SVG path data. Pure, so the drawing can be tested without a browser. */

export const WAVE_WIDTH = 360;
export const WAVE_HEIGHT = 160;
const STEP = 6;

/**
 * One line of the wave at a moment. `level` 0–1 is how loud the sound is; at 0 the line still breathes a little.
 * The ends are held at the middle, so the line fades into the page instead of being cut off.
 */
export function wavePath(phase: number, level: number, waves: number): string {
  const mid = WAVE_HEIGHT / 2;
  const height = 5 + Math.min(1, Math.max(0, level)) * (mid - 11);
  let d = "";
  for (let x = 0; x <= WAVE_WIDTH; x += STEP) {
    const t = x / WAVE_WIDTH;
    const y = mid + Math.sin(t * Math.PI * 2 * waves + phase) * height * Math.sin(Math.PI * t);
    d += `${d ? "L" : "M"}${x} ${y.toFixed(1)}`;
  }
  return d;
}

/** Loudness 0–1 of one block of samples (bytes, 128 = silence). */
export function loudness(samples: Uint8Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const value of samples) sum += ((value - 128) / 128) ** 2;
  return Math.min(1, Math.sqrt(sum / samples.length) * 4);
}

/** Moves the drawn level towards the heard one: up fast, down slowly, so the wave does not flicker between words. */
export const smooth = (drawn: number, heard: number): number => drawn + (heard - drawn) * (heard > drawn ? 0.35 : 0.08);

export const clock = (ms: number): string => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * Hands-free: has the speaker finished? Speech must be heard first; then this long a quiet ends the turn. Longer than a
 * chat app's, because exam answers have thinking pauses.
 */
export const QUIET_ENDS_MS = 1800;
const SPEECH = 0.14;
const QUIET = 0.08;
export type Ear = { spoke: boolean; quietMs: number };
export const freshEar = (): Ear => ({ spoke: false, quietMs: 0 });
export function hear(ear: Ear, level: number, ms: number): Ear {
  if (level >= SPEECH) return { spoke: true, quietMs: 0 };
  if (!ear.spoke) return ear;
  return { spoke: true, quietMs: level < QUIET ? ear.quietMs + ms : 0 };
}
export const turnOver = (ear: Ear): boolean => ear.spoke && ear.quietMs >= QUIET_ENDS_MS;

/** How many words of a caption are said at `part` (0–1) of the sound: long words take longer. */
export function wordsSaid(words: readonly string[], part: number): number {
  const total = words.reduce((sum, w) => sum + w.length + 1, 0);
  let passed = 0;
  for (let i = 0; i < words.length; i++) {
    if (passed / total > part) return i;
    passed += words[i].length + 1;
  }
  return words.length;
}

/** The little bars of a voice message: `count` averages of the levels heard, 0.12–1. */
export function toBars(levels: readonly number[], count = 28): number[] {
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * levels.length) / count);
    const part = levels.slice(from, Math.max(from + 1, Math.floor(((i + 1) * levels.length) / count)));
    const mean = part.length ? part.reduce((a, b) => a + b, 0) / part.length : 0;
    return Math.min(1, Math.max(0.12, mean));
  });
}
