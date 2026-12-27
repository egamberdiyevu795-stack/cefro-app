import { Card, PageTitle, cx } from "@/components/ds";
import { examPartAnchor, type ExamPartId } from "@/domain/speaking/exam-part";
import { OfferBadge, offerBadge } from "@/features/access/OfferBadge";
import { COURSE_CARD, COURSE_LIST, CourseRow } from "@/features/lessons/CourseRow";
import type { TaskListPart } from "./TaskList";

/** Approved by Umid 27 Dec. */
export const PRACTICE_COPY = {
  heading: "Qaysi qismda gapirasiz?",
} as const;

/**
 * Mashq (owner, 27 Dec: "juda ko'p detal, adashib qolish mumkin"). One question, four answers: a tap on a part opens its
 * own screen (PartScreen): a random topic or one from the list. What is free or paid is said once, on the part itself. The full mock is the other thing to do here.
 */
export function PracticeParts({ parts, top, mockCard, mockFirst = false, partHref }: { parts: TaskListPart[]; top?: React.ReactNode; mockCard?: React.ReactNode; /** A mock left halfway comes before the parts. */ mockFirst?: boolean; /** A part's own screen. */ partHref: (part: ExamPartId) => string }) {
  return (
    <div className="grid grid-cols-1 gap-4" data-testid="task-list">
      {top && <div className="flex">{top}</div>}
      <PageTitle>Mashq</PageTitle>
      {mockFirst && mockCard}
      <section aria-labelledby="parts-heading">
        <Card className={COURSE_CARD}>
          <h2 id="parts-heading" className="mb-2 text-title font-medium tracking-[-0.01em] text-fg lg:mb-3">
            {PRACTICE_COPY.heading}
          </h2>
          <ul className={cx(COURSE_LIST, "lg:grid-cols-4")}>
            {parts.map((p) => (
              <CourseRow
                key={p.part}
                id={examPartAnchor(p.part)}
                part={p.part}
                href={p.status === "soon" ? null : partHref(p.part)}
                testId="part-link"
                itemTestId="practice-part"
                end={p.status === "open" && offerBadge(p.offer) ? <OfferBadge offer={p.offer} /> : undefined}
              >
                <span className="block text-caption text-fg-muted">{p.status === "soon" ? "Tez kunda" : p.name}</span>
              </CourseRow>
            ))}
          </ul>
        </Card>
      </section>
      {!mockFirst && mockCard}
    </div>
  );
}
