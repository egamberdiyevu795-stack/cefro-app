/**
 * Cefro as a black dot with no face (Umid, 28 Dec): he lives through movement alone. He flattens on every syllable and thin rings leave
 * him while he speaks, jumps when he is glad, and glances left and right while he thinks or waits. While he listens there is no ring at all: he
 * leans over with a hand behind his ear and nods to the student's voice (Umid, 29 Dec: listening looked the same as speaking).
 * Pure: `stepDot` moves him by one frame, so the drawing can be tested and filmed without a browser.
 */

export const DOT_WIDTH = 240;
export const DOT_HEIGHT = 120;
export const DOT_X = DOT_WIDTH / 2;
/** The middle of the dot when he stands. */
export const DOT_Y = 74;
export const DOT_R = 25;
export const RINGS = 3;

export type DotPhase = "idle" | "listening" | "thinking" | "speaking";

export interface Dot {
  /** Time he has lived, ms. */
  t: number;
  /** Where he looks, -1 left to 1 right, as drawn. */
  look: number;
  /** Jumps still to do, and how far into the present one (ms); null: on the ground. */
  jumps: number;
  jump: number | null;
  /** The age of each ring in ms; Infinity: none. */
  rings: number[];
  sinceRing: number;
  level: number;
  /** How far the hand is at his ear, 0-1. */
  ear: number;
}

export const newDot = (): Dot => ({ t: 0, look: 0, jumps: 0, jump: null, rings: Array(RINGS).fill(Infinity), sinceRing: Infinity, level: 0, ear: 0 });

export interface DotPose {
  /** SVG transform of the dot (drawn round (0, 0) with radius DOT_R). */
  dot: string;
  /** The shadow under him: smaller and paler in the air. */
  shadow: { cx: number; rx: number; opacity: number };
  rings: { r: number; opacity: number }[];
  /** SVG transform of the hand (HAND, drawn round (0, 0)); it slides out from behind him. */
  hand: { transform: string; opacity: number };
}

/** A cupped hand beside the dot: one thick arc. */
export const HAND = `M${(DOT_R + 7.5) * 0.88} ${-(DOT_R + 7.5) * 0.475} A${DOT_R + 7.5} ${DOT_R + 7.5} 0 0 1 ${(DOT_R + 7.5) * 0.88} ${(DOT_R + 7.5) * 0.475}`;

const JUMP_MS = 620;
const HEIGHT = 38;
const RING_MS = 950;
const RING_GAP_MS = 260;

/** One jump at `u` 0–1: he crouches, stretches on the way up, is round at the top, and flattens on landing. */
export function jumpAt(u: number): { up: number; squash: number } {
  if (u <= 0 || u >= 1) return { up: 0, squash: 0 };
  if (u < 0.2) return { up: 0, squash: 0.24 * Math.sin((u / 0.2) * (Math.PI / 2)) };
  if (u < 0.75) {
    const v = (u - 0.2) / 0.55;
    return { up: 4 * v * (1 - v), squash: -0.2 * Math.abs(1 - 2 * v) };
  }
  const v = (u - 0.75) / 0.25;
  return { up: 0, squash: 0.28 * Math.cos(v * Math.PI * 1.5) * (1 - v) };
}

/** Where he wants to look: waiting, a glance now and then; thinking, from side to side; otherwise straight at the student. */
export function wantsToLook(phase: DotPhase, t: number): number {
  if (phase === "thinking") return Math.sin(t / 330) > 0 ? 1 : -1;
  if (phase !== "idle") return 0;
  const at = t % 6_400;
  return at > 2_200 && at < 3_000 ? -1 : at >= 3_000 && at < 3_800 ? 1 : 0;
}

/** `calm`: the phone asks for less motion, so no jumps, glances or rings; he only breathes with the voice. */
export function stepDot(dot: Dot, { ms, phase, heard, calm = false }: { ms: number; phase: DotPhase; /** Loudness 0-1 of this moment, not smoothed. */ heard: number; calm?: boolean }): DotPose {
  dot.t += ms;
  // Quicker than the microphone halo, so each syllable is a movement of its own.
  dot.level += (heard - dot.level) * Math.min(1, ms / (heard > dot.level ? 35 : 90));
  const level = dot.level;
  if (calm) dot.jumps = 0;
  if (dot.jump === null && dot.jumps > 0) {
    dot.jumps -= 1;
    dot.jump = 0;
  } else if (dot.jump !== null) {
    dot.jump += ms;
    if (dot.jump >= JUMP_MS) dot.jump = dot.jumps > 0 ? ((dot.jumps -= 1), 0) : null;
  }
  dot.look += ((calm ? 0 : wantsToLook(phase, dot.t)) - dot.look) * Math.min(1, ms / 90);

  dot.rings = dot.rings.map((age) => (age + ms > RING_MS ? Infinity : age + ms));
  dot.sinceRing += ms;
  dot.ear += ((phase === "listening" ? 1 : 0) - dot.ear) * Math.min(1, ms / 80);
  if (!calm && phase === "speaking" && dot.jump === null && level > 0.16 && dot.sinceRing >= RING_GAP_MS) {
    const free = dot.rings.indexOf(Infinity);
    if (free >= 0) {
      dot.rings[free] = 0;
      dot.sinceRing = 0;
    }
  }

  const { up, squash } = jumpAt(dot.jump === null ? 0 : dot.jump / JUMP_MS);
  const breath = 0.018 * Math.sin(dot.t / 620);
  const said = phase === "speaking" ? 0.23 * Math.min(1, level) : calm ? 0 : 0.1 * Math.min(1, level) * dot.ear;
  // In the air the jump alone shapes him.
  const flat = squash + (dot.jump === null ? breath + said : 0);
  const sy = 1 - flat;
  const sx = 1 + flat * 0.8;
  // His feet stay on the ground: a flatter dot is a lower one.
  const y = DOT_Y + DOT_R * (1 - sy) - up * HEIGHT;
  const loud = calm ? 0 : Math.min(1, level) * dot.ear;
  const lean = dot.look * 5 + dot.ear * 7;
  const x = DOT_X + dot.look * 13 + dot.ear * 7;
  const n = (value: number) => Number(value.toFixed(3));
  return {
    dot: `translate(${n(x)} ${n(y)}) skewX(${n(-lean)}) scale(${n(sx)} ${n(sy)})`,
    shadow: { cx: n(x), rx: n(DOT_R * 0.8 * sx * (1 - 0.45 * up)), opacity: n(0.16 * (1 - 0.6 * up)) },
    rings: dot.rings.map((age) => {
      if (age === Infinity) return { r: DOT_R, opacity: 0 };
      const u = age / RING_MS;
      return { r: n(DOT_R * (1.05 + 0.75 * (1 - (1 - u) ** 2))), opacity: n(0.42 * (1 - u)) };
    }),
    hand: { transform: `translate(${n(x - 16 * (1 - dot.ear))} ${n(y)}) rotate(${n(-20 - 7 * loud)}) scale(${n(1 + 0.07 * loud)})`, opacity: dot.ear < 0.03 ? 0 : 1 },
  };
}
