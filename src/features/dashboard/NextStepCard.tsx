import { Card, PillButton, cx } from "@/components/ds";
import type { ExamPartId } from "@/domain/speaking/exam-part";

/**
 * DRAFT (Claude, 14 Dec), for Umid to rewrite: Home's first card right after the first lesson, until the student finishes
 * a lesson of the part they said is hardest.
 */
export const NEXT_STEP_COPY = {
  title: (partLabel: string) => `Siz ${partLabel} da qiynalaman dedingiz. Shundan boshlaymiz.`,
  button: "Darsni boshlash",
} as const;

/**
 * Owner, 14 Dec: after the first lesson (and sign-up) the student lands on Home, not straight in a lesson, so they first
 * see where they are (exam countdown, parts), then one clear way on. Not a pop-up: those are closed without reading.
 * The page's one black button while it shows.
 */
export function NextStepCard({ part, partLabel, lessonName, href, className }: { part: ExamPartId; partLabel: string; lessonName: string; href: string; className?: string }) {
  return (
    <Card className={cx("flex flex-col", className)} data-testid="next-step-card" data-part={part}>
      <h2 className="text-title font-medium tracking-[-0.01em] text-fg" lang="uz">
        {NEXT_STEP_COPY.title(partLabel)}
      </h2>
      <p className="mt-1 text-label text-fg-muted">{lessonName}</p>
      <div className="mt-auto pt-4" data-testid="next-step-start" data-href={href}>
        <PillButton href={href} size="lg" className="w-full sm:w-auto">
          {NEXT_STEP_COPY.button}
        </PillButton>
      </div>
    </Card>
  );
}
