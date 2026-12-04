import type { Token } from "@/domain/part2/rounds";
import type { Part3PartLabel } from "./types";

/*
 * The Part 3 skeleton (English, never changes), from docs/lessons/part3-screens.md, lesson 2a. Each sentence is a list of
 * segments: `s` plain skeleton words, `g` a green score line, `c` a connector (bold), `slot` a gap the student's own idea
 * fills. Rounds hide only the skeleton words (s, g, c); the ideas (slots) and the part labels always stay visible.
 */
export type SlotKey = "mavzu" | "for1" | "sabab1" | "for2" | "natija1" | "against1" | "sabab2" | "against2" | "natija2" | "tomon" | "sabab3";
export type SkelSeg = { k: "s" | "g" | "c"; t: string } | { k: "slot"; t: SlotKey };

const s = (t: string): SkelSeg => ({ k: "s", t });
const g = (t: string): SkelSeg => ({ k: "g", t });
const c = (t: string): SkelSeg => ({ k: "c", t });
const slot = (t: SlotKey): SkelSeg => ({ k: "slot", t });

export const PART3_PARTS: readonly Part3PartLabel[] = ["KIRISH", "TARAFDOR", "QARSHI", "XULOSA"];

export const SKELETON: Record<Part3PartLabel, SkelSeg[][]> = {
  KIRISH: [[s("These days, many people argue that"), slot("mavzu"), s(".")], [s("There are good arguments on both sides.")]],
  TARAFDOR: [
    [c("On the one hand,"), g("those who agree with this idea say that"), slot("for1"), s(".")],
    [g("This is important because"), slot("sabab1"), s(".")],
    [c("What's more,"), slot("for2"), s(","), g("which means that"), slot("natija1"), s(".")],
  ],
  QARSHI: [
    [c("On the other hand,"), s("those who disagree also have a point.")],
    [c("First of all,"), slot("against1"), s(".")],
    [g("This is because"), slot("sabab2"), s(".")],
    [c("Moreover,"), slot("against2"), s(","), g("which means that"), slot("natija2"), s(".")],
  ],
  XULOSA: [[g("Taking everything into account, I believe that"), s("the"), slot("tomon"), s("are more important,"), g("because"), slot("sabab3"), s(".")]],
};

/** The gap chips as the lessons show them (lesson 0.2 uses the short {tomon}; lesson 2 spells the choice out). */
export const SLOT_LABEL: Record<SlotKey, string> = {
  mavzu: "mavzu",
  for1: "FOR 1",
  sabab1: "sabab",
  for2: "FOR 2",
  natija1: "natija",
  against1: "AGAINST 1",
  sabab2: "sabab",
  against2: "AGAINST 2",
  natija2: "natija",
  tomon: "tomon",
  sabab3: "sabab",
};
export const SLOT_LABEL_CHOICE = "advantages / disadvantages";

/**
 * Practice card 1 (phones at school), the skeleton's gaps filled in the student's own words: the model answer of lesson
 * 2.2. UMID RECORDS THIS TEXT (about 1:45); it is the transcript shown under the placeholder recording.
 */
export const MODEL_CARD_1: Record<SlotKey, string> = {
  mavzu: "students should be allowed to use phones at school",
  for1: "phones help students find information quickly",
  sabab1: "they can check a fact in a few seconds during a lesson",
  for2: "parents can contact their children",
  natija1: "families feel safer",
  against1: "phones distract students from lessons",
  sabab2: "games and messages are more interesting than the teacher",
  against2: "phones make cheating in tests easier",
  natija2: "exam results are not fair",
  tomon: "disadvantages",
  sabab3: "students learn best when they give lessons their full attention",
};

/** One sentence as plain text, the gaps filled by `fill`. Punctuation segments attach to the word before them. */
export function sentenceText(sentence: SkelSeg[], fill: Record<SlotKey, string> = MODEL_CARD_1): string {
  return sentence
    .map((seg) => (seg.k === "slot" ? fill[seg.t] : seg.t))
    .join(" ")
    .replace(/ ([.,])/g, "$1");
}

export const partSentences = (part: Part3PartLabel, fill: Record<SlotKey, string> = MODEL_CARD_1): string[] => SKELETON[part].map((sentence) => sentenceText(sentence, fill));

/** The model answer of the given parts as one text. */
export const modelText = (parts: readonly Part3PartLabel[] = PART3_PARTS): string => parts.flatMap((part) => partSentences(part)).join(" ");

/**
 * What a memorising round says and shows. Round 1: everything. Round 2: every skeleton word shows only its first
 * letter. Round 3: skeleton words fully hidden (blank lines of the real word width). The ideas and the part labels are
 * always shown; the label is the first token of its part's first sentence.
 */
export function skeletonRound(parts: readonly Part3PartLabel[], round: 1 | 2 | 3): { texts: string[]; tokens: Token[][] } {
  const texts: string[] = [];
  const tokens: Token[][] = [];
  for (const part of parts) {
    SKELETON[part].forEach((sentence, i) => {
      texts.push(sentenceText(sentence));
      const out: Token[] = i === 0 ? [{ word: part, shown: part, hidden: false, cue: false, label: true }] : [];
      for (const seg of sentence) {
        const idea = seg.k === "slot";
        const words = (idea ? MODEL_CARD_1[seg.t] : seg.t).split(/\s+/).filter(Boolean);
        for (const word of words) {
          if (/^[^\p{L}\p{N}]+$/u.test(word) && out.length > 0 && !out[out.length - 1].label) out[out.length - 1].word += word;
          else if (idea || round === 1) out.push({ word, shown: word, hidden: false, cue: false, ...(idea && { idea: true }) });
          else {
            const first = word.match(/\p{L}|\p{N}/u)?.[0] ?? "";
            out.push({ word, shown: round === 2 ? `${first}_` : "_", hidden: true, cue: false });
          }
        }
        // A bare punctuation segment after an idea ("." after the chip) attaches to the chip.
      }
      tokens.push(out);
    });
  }
  return { texts, tokens };
}
