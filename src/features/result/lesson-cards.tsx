import type { Lesson7Outcome } from "./lesson7";
import { Card, CardHeader, Icon, PillButton } from "@/components/ds";
import { Action, type ActionTarget } from "./sections";
import { FinishPart2Link } from "./FinishPart2Link";
import type { FixCardView } from "./fix-cards";
import type { UsedPhrase } from "./lesson-phrases";
import { PracticeButton } from "@/features/shortcuts/ShortcutActions";
import { ListenButton } from "@/features/lesson-flow/LessonChunks";

/*
 * Cards that come from the Part 2 lessons (Uzbek, like the lessons): the fix card that replaces “Biggest fix”, the
 * lesson lines the student used, and, after the lesson-8 retest, the entry-test comparison and the link that finishes
 * Part 2. Server-safe: the only interactive piece is its own client component.
 */

/** The fix card: what we saw (the student's own words), what it costs, a 1-minute fix, “Qayta urinish”. */
export function FixCardCard({
  card,
  retry,
  moreLesson = null,
  retryNote = null,
  className,
}: {
  /** Next to the retry button on a mock answer: the retries left. */
  retryNote?: string | null;
  card: FixCardView;
  /** The retry of the same task; the second shortcut of a result has none (one retry covers both). */
  retry: ActionTarget | null;
  /** The older “Learn how” lesson for this result, when it has one: kept as a third, quiet link. */
  moreLesson?: { href: string; title: string } | null;
  className?: string;
}) {
  return (
    <Card aria-labelledby={`fixcard-title-${card.id}`} className={className} data-testid="fix-card" data-fix={card.id}>
      <CardHeader id={`fixcard-title-${card.id}`} title="Sizga tavsiya" />
      <p className="text-body font-semibold text-fg">{card.title}</p>
      <p className="mt-3 text-caption text-fg-muted">{card.saw.label}</p>
      <blockquote className="mt-1 border-l-2 border-accent pl-3 text-body text-fg" lang="en">
        “{card.saw.quote}”
      </blockquote>
      <p data-testid="fix-cost" className="mt-3 rounded-tile bg-well px-3 py-2 text-label ring-1 ring-mark">
        {card.cost}
      </p>
      <p className="mt-4 text-caption text-fg-muted">1 daqiqalik tuzatish</p>
      <p className="mt-1 text-lead font-medium text-fg">{card.fix}</p>
      {card.words && (
        <div className="mt-2 flex items-start justify-between gap-2 rounded-tile bg-good px-3 py-2">
          <p lang="en" className="text-body italic" data-testid="fix-words">
            {card.words}
          </p>
          <ListenButton text={card.words} />
        </div>
      )}
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        {retry && (
          <Action target={retry} icon="retry" className="w-full sm:w-auto">
            Qayta urinish
          </Action>
        )}
        {retryNote && <span className="self-center text-label text-fg-muted" data-testid="retry-note">{retryNote}</span>}
        <PracticeButton shortcut={card.id} className="w-full sm:w-auto" />
        {moreLesson && (
          <PillButton href={moreLesson.href} variant="quiet" icon="book" className="w-full sm:w-auto" label={`Qanday qilishni o’rganing: ${moreLesson.title}`}>
            Qanday qilishni o’rganing
          </PillButton>
        )}
      </div>
    </Card>
  );
}

/** After the retest: the lesson lines the student used, quoted from their own transcript. */
export function LessonPhrasesCard({ phrases, className }: { phrases: UsedPhrase[]; className?: string }) {
  return (
    <Card aria-labelledby="phrases-title" className={className} data-testid="lesson-phrases">
      <CardHeader id="phrases-title" title="Darsdagi gaplar" />
      {phrases.length === 0 ? (
        <p className="text-body text-fg-muted">Bu javobda darsdagi ball ko’taradigan gaplar uchramadi. Keyingi safar ularni ishlatib ko’ring.</p>
      ) : (
        <>
          <p className="text-label text-fg-muted">Siz darsda o’rgangan {phrases.length} ta gapni ishlatdingiz:</p>
          <ul className="mt-2 space-y-2">
            {phrases.map((p) => (
              <li key={p.id} className="flex items-start gap-2" data-phrase={p.id}>
                <Icon name="check" size={16} className="mt-1 shrink-0" />
                <span lang="en" className="rounded-md bg-good px-1.5 text-body">
                  {p.quote}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

/** After the retest: compare with the first (entry) test, and the link that marks Part 2 as finished. */
export function RetestCard({ onCompareEntry, homeHref, className }: { onCompareEntry: ActionTarget | null; homeHref: string; className?: string }) {
  return (
    <Card aria-labelledby="retest-title" className={className} data-testid="retest-card">
      <CardHeader id="retest-title" title="Qayta test" />
      <p className="text-body text-fg">Bu — darslardan keyingi testingiz. Birinchi testingiz bilan yonma-yon ko’ring.</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        {onCompareEntry && (
          <Action target={onCompareEntry} variant="primary" icon="layers" className="w-full sm:w-auto">
            Birinchi test bilan solishtirish
          </Action>
        )}
        <FinishPart2Link href={homeHref} />
      </div>
    </Card>
  );
}

/** Part 1.1 / 1.2 lesson 7: one comparison line with the earliest scored attempt of this part. Never says "failed". */
export function Lesson7Card({
  outcome,
  onCompare,
  className,
  part = null,
  after = null,
}: {
  outcome: Lesson7Outcome;
  onCompare: ActionTarget | null;
  className?: string;
  part?: "1.1" | "1.2" | null;
  /** Part 1.1: the final test's own score (the spec's {Y}). */
  after?: { band: number; max: number } | null;
}) {
  const p11 = part === "1.1" ? lesson7Part11(outcome, after) : null;
  return (
    <Card aria-labelledby="lesson7-title" className={className} data-testid="lesson7-card">
      <CardHeader id="lesson7-title" title="7-dars: yakuniy sinov" />
      {p11 && p11.card && (
        <p className="text-body font-medium text-fg" data-testid="lesson7-score">
          {p11.card}
        </p>
      )}
      <p className={p11 && p11.card ? "mt-2 text-body text-fg" : "text-body text-fg"} data-testid="lesson7-line">
        {p11 ? p11.line : part === "1.2" && outcome.kind === "first" ? LESSON7_P12_LESSON4_LINE : lesson7Line(outcome)}
      </p>
      {p11 && (
        <p className="mt-2 text-caption text-fg-muted" data-testid="lesson7-mock-note">
          Part 1 bo’yicha to’liq bahoni ko’rish uchun mock topshiring.
        </p>
      )}
      {onCompare && (
        <div className="mt-4">
          <Action target={onCompare} variant="primary" icon="layers" className="w-full sm:w-auto">
            Birinchi javob bilan solishtirish
          </Action>
        </div>
      )}
    </Card>
  );
}

/** Part 1.2: with no earlier scored Part 1.2 answer, the result is compared with the student's lesson 4 result. */
export const LESSON7_P12_LESSON4_LINE = "Bu Part 1.2 dagi birinchi baholangan javobingiz. Shuning uchun uni 4-darsdagi natijangiz bilan solishtiramiz.";

/** Part 1.1 lesson 7.3: the card line and the message of each outcome, as in the approved spec. */
export function lesson7Part11(outcome: Lesson7Outcome, after: { band: number; max: number } | null): { card: string | null; line: string } {
  const y = after ? `${after.band}/5` : "";
  if (outcome.kind === "first") {
    return { card: null, line: after ? `Birinchi mock’ingiz yo’q, shuning uchun solishtira olmaymiz. Natijangiz: ${y}.` : lesson7Line(outcome) };
  }
  if (outcome.before === null || outcome.after === null) {
    return { card: null, line: after ? `Birinchi mock’ingiz yo’q, shuning uchun solishtira olmaymiz. Natijangiz: ${y}.` : lesson7Line(outcome) };
  }
  const card = `Birinchi mock: ${outcome.before}/5 → Yakuniy sinov: ${outcome.after}/5`;
  if (outcome.kind === "better") return { card, line: `✓ Tabriklayman! Part 1.1 balingiz ${outcome.before} dan ${outcome.after} ga ko’tarildi.` };
  if (outcome.after === outcome.before) return { card, line: `Balingiz o’zgarmadi: ${outcome.after}/5. Qayerda ball yo’qotganingizni pastda ko’rsatdim.` };
  return { card, line: `Bu safar balingiz ${outcome.after}/5. Bu bitta urinish, xolos: pastda nima to’sqinlik qilganini ko’ring.` };
}

/** The one comparison line (also read by the tests). */
export function lesson7Line(outcome: Lesson7Outcome): string {
  switch (outcome.kind) {
    case "first":
      return "Bu — shu qism bo’yicha birinchi baholangan javobingiz. Keyingi urinishda uni shu natija bilan solishtiramiz.";
    case "better":
      return `Birinchi baholangan javobingiz: ${outcome.before} / ${outcome.max}. Hozir: ${outcome.after} / ${outcome.max}. Ball oshdi.`;
    case "not_better":
      return outcome.before !== null && outcome.after !== null && outcome.max !== null
        ? `Birinchi baholangan javobingiz: ${outcome.before} / ${outcome.max}. Hozir: ${outcome.after} / ${outcome.max}. Ball hali oshmadi: pastdagi eng katta tuzatishdan boshlang.`
        : "Natijani birinchi baholangan javobingiz bilan solishtirib bo’lmadi. Pastdagi eng katta tuzatishdan boshlang.";
  }
}
