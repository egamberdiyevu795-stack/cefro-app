import type { SayLine } from "./level-up";

/*
 * A sentence to memorise, cut for drawing: the words that stay (blue) and the gaps the student fills (grey). Pure.
 *   "The most striking difference is that …, while …"  →  phrase, gap "1-rasm" + ",", phrase "while", gap "2-rasm"
 */
export type PhraseBit = { kind: "phrase"; text: string } | { kind: "gap"; label: string; after: string };

export function phraseBits(line: Pick<SayLine, "pattern" | "gaps">): PhraseBit[] {
  const parts = line.pattern.split("…");
  const bits: PhraseBit[] = [];
  parts.forEach((raw, i) => {
    let text = raw;
    if (i > 0) {
      // The comma or full stop right after a gap stays with the gap.
      const after = /^\s*([,.])/.exec(text)?.[1] ?? "";
      if (after) text = text.replace(/^\s*[,.]/, "");
      bits.push({ kind: "gap", label: line.gaps?.[i - 1] ?? "…", after });
    }
    if (text.trim()) bits.push({ kind: "phrase", text: text.trim() });
  });
  return bits;
}

/** The fixed words of a sentence, long enough to be recognised inside an answer ("while" alone is not). */
const anchorOf = (line: Pick<SayLine, "pattern" | "gaps">): string => phraseBits(line).flatMap((b) => (b.kind === "phrase" ? [b.text] : [])).sort((a, b) => b.length - a.length)[0] ?? "";
const plain = (t: string) => t.toLowerCase().replace(/[’‘]/g, "'");

export type BetterBit = { text: string; mark: boolean };
/** At most this many marked places in the better answer: more, and nothing stands out. */
export const MAX_MARKS = 4;

/**
 * The better answer with only what to take from it marked. The sentences the student is told to memorise win: when the
 * answer holds them, only they are marked; otherwise the AI's own changes (**bold**), the longest first, at most `MAX_MARKS`.
 * `known`: how many of the given sentences are in it.
 */
export function betterBits(better: string, say: readonly SayLine[]): { bits: BetterBit[]; known: number } {
  const chunks = better.split("**");
  const bold = chunks.length % 2 === 1;
  const text = better.replaceAll("**", "");
  const found = say.filter((line) => anchorOf(line).length > 12 && plain(text).includes(plain(anchorOf(line))));
  const ranges: [number, number][] = [];
  if (found.length > 0) {
    for (const line of found) {
      let from = plain(text).indexOf(plain(anchorOf(line)));
      for (const bit of phraseBits(line)) {
        if (bit.kind !== "phrase") continue;
        const at = plain(text).indexOf(plain(bit.text), from);
        if (at < 0) continue;
        ranges.push([at, at + bit.text.length]);
        from = at + bit.text.length;
      }
    }
  } else if (bold) {
    let at = 0;
    const all: [number, number][] = [];
    chunks.forEach((c, i) => {
      if (i % 2 === 1 && c.trim()) all.push([at, at + c.length]);
      at += c.length;
    });
    ranges.push(...all.sort((a, b) => b[1] - b[0] - (a[1] - a[0])).slice(0, MAX_MARKS));
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const bits: BetterBit[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start < at) continue;
    if (start > at) bits.push({ text: text.slice(at, start), mark: false });
    bits.push({ text: text.slice(start, end), mark: true });
    at = end;
  }
  if (at < text.length) bits.push({ text: text.slice(at), mark: false });
  return { bits, known: found.length };
}
