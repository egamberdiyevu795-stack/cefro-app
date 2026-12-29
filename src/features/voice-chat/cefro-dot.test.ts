import { describe, expect, it } from "vitest";
import { jumpAt, newDot, stepDot, wantsToLook, type DotPhase } from "./cefro-dot";

const run = (dot: ReturnType<typeof newDot>, frames: number, phase: DotPhase, heard: number, calm = false) => Array.from({ length: frames }, () => stepDot(dot, { ms: 16, phase, heard, calm }));
const scaleY = (transform: string) => Number(/scale\([\d.-]+ ([\d.-]+)\)/.exec(transform)![1]);
const y = (transform: string) => Number(/translate\([\d.-]+ ([\d.-]+)\)/.exec(transform)![1]);
const x = (transform: string) => Number(/translate\(([\d.-]+)/.exec(transform)![1]);

describe("Cefro, the dot", () => {
  it("flattens with his voice and sends rings out", () => {
    const loud = run(newDot(), 40, "speaking", 0.9);
    expect(scaleY(loud.at(-1)!.dot)).toBeLessThan(0.84);
    const first = loud.map((p) => p.rings[0]).filter((r) => r.opacity > 0);
    expect(first.at(-1)!.r).toBeGreaterThan(first[0].r);
    expect(run(newDot(), 40, "speaking", 0).every((p) => p.rings.every((r) => r.opacity === 0))).toBe(true);
  });

  it("listening looks nothing like speaking: no ring, he leans over with a hand at his ear", () => {
    const poses = run(newDot(), 40, "listening", 0.6);
    expect(poses.every((p) => p.rings.every((r) => r.opacity === 0))).toBe(true);
    expect(poses.at(-1)!.hand.opacity).toBe(1);
    expect(x(poses.at(-1)!.dot)).toBeGreaterThan(125);
    expect(run(newDot(), 40, "speaking", 0.6).every((p) => p.hand.opacity === 0)).toBe(true);
    // The hand goes away again when his own turn comes.
    const dot = newDot();
    run(dot, 40, "listening", 0.6);
    expect(run(dot, 40, "thinking", 0).at(-1)!.hand.opacity).toBe(0);
  });

  it("jumps as often as he is asked to, then stands still again", () => {
    const dot = newDot();
    dot.jumps = 2;
    const heights = run(dot, 120, "speaking", 0).map((p) => y(p.dot));
    expect(Math.min(...heights)).toBeLessThan(45);
    expect(heights.filter((h, i) => i > 0 && i < 119 && h < 45 && h < heights[i - 1] && h <= heights[i + 1]).length).toBe(2);
    expect(dot.jump).toBeNull();
    expect(jumpAt(0.1).squash).toBeGreaterThan(0); // crouches first
    expect(jumpAt(0.25).squash).toBeLessThan(0); // then stretches
  });

  it("looks both ways while he thinks and now and then while he waits, never while someone speaks", () => {
    const xs = run(newDot(), 200, "thinking", 0).map((p) => x(p.dot));
    expect(Math.min(...xs)).toBeLessThan(110);
    expect(Math.max(...xs)).toBeGreaterThan(130);
    expect(new Set(Array.from({ length: 64 }, (_, i) => wantsToLook("idle", i * 100)))).toEqual(new Set([0, -1, 1]));
    expect(wantsToLook("listening", 2_500)).toBe(0);
  });

  it("less motion asked: no jump, no glance, no ring", () => {
    const dot = newDot();
    dot.jumps = 2;
    const poses = run(dot, 200, "speaking", 0.8, true);
    expect(poses.every((p) => x(p.dot) === 120 && y(p.dot) > 70 && p.rings.every((r) => r.opacity === 0))).toBe(true);
  });
});
