import { isExamPartId } from "@/domain/speaking/exam-part";
import { explainPartScore, PART_MAX } from "@/domain/speaking/part-score-explain";

/*
 * Under a part's band (Umid, 29 Dec): how many marks each part gives, what +1 mark here is worth on the 0-75 scale, and,
 * folded, the 0-75 score IF every part went like this one. No per-part "/75" (the official table converts only the sum).
 * Every Uzbek line below is a DRAFT for Umid to rewrite.
 */
export const PART_SCORE_COPY = {
  // DRAFT
  parts: "Speaking jami 21 ball: Part 1.1 – 5 · Part 1.2 – 5 · Part 2 – 5 · Part 3 – 6",
  // DRAFT
  perPoint: (n: number) => `Bu partda +1 ball ≈ 75 lik shkalada +${n} ball`,
  // DRAFT
  top: "Bu partdan eng yuqori ball oldingiz",
  // DRAFT
  more: "Bu nimani anglatadi?",
  // DRAFT
  projected: (score: number, level: string) => `Boshqa partlarda ham shunday javob bersangiz, speaking taxminan ${score} / 75 (${level}) bo‘ladi.`,
} as const;

const LEVEL: Record<string, string> = { "Below B1": "B1 dan past", B1: "B1", B2: "B2", C1: "C1" };

/** "Part 1.1" → the explanation, or nothing for a label or band it cannot read. */
export function PartScoreLine({ partLabel, band, className }: { partLabel: string; band: number; className?: string }) {
  const id = partLabel.replace(/^Part\s+/, "");
  const e = isExamPartId(id) ? explainPartScore(id, band) : null;
  if (!e) return null;
  const parts = PART_SCORE_COPY.parts;
  return (
    <div data-testid="part-score-line" data-part={e.part} className={className}>
      <p className="text-label text-fg-muted">{parts}</p>
      <p className="mt-0.5 text-label text-fg">{e.perPoint === null ? PART_SCORE_COPY.top : PART_SCORE_COPY.perPoint(e.perPoint)}</p>
      <details className="mt-1 text-label">
        <summary className="cursor-pointer text-accent-strong">{PART_SCORE_COPY.more}</summary>
        <p data-testid="part-score-projected" className="mt-1 text-fg-muted">{PART_SCORE_COPY.projected(e.projected.score, LEVEL[e.projected.level])}</p>
      </details>
    </div>
  );
}

/** For tests: the maxima the first line names. */
export const PART_SCORE_MAXIMA = PART_MAX;
