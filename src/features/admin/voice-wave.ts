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
