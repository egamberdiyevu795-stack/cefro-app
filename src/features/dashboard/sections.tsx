import Link from "next/link";
import type { PartOffer } from "@/domain/part-offer";
import { OFFER_COPY } from "@/content/copy/offer";
import {
  Card,
  CardHeader,
  DeltaLabel,
  GoalBar,
  Icon,
  PillButton,
  ProgressBar,
  RadarChart,
  StatRow,
  cx,
  styles,
  WordmarkLink,
} from "@/components/ds";
import type { FeatureFlags } from "@/config/features";
import { mockLink } from "@/features/demo/demo-mode";
import { AttemptRow } from "@/features/history/sections";
import { levelOfBand, type HistoryRow } from "@/features/history/view-model";
import { FIRST_VISIT, FIRST_VISIT_FREE_MOCK, FIRST_VISIT_LESSONS, HOME_LESSON_COPY, NOT_SCORED_YET, minutesLabel } from "./mock-data";
import { homeLesson, type HomeLesson } from "@/features/lesson-flow/home-lesson";
import { emptyRadarAxes, radarAxes, RADAR_RINGS, type DashboardFix, type PractiseNext, type Progress, type ProgressPreview } from "./progress";

/*
 * Dashboard cards. Each takes a `className` for its place in the page grid (order on phones, cell on desktop).
 * Everything is built from components/ds and the design-system tokens; the values come from the student's own
 * attempts (progress.ts), except the first visit's wording.
 */

/** The recommended next task, with the screen's one black button. A retry shows its goal. */
export function PractiseNextCard({ next, quiet = false, className }: { next: PractiseNext; quiet?: boolean; className?: string }) {
  return (
    <Card aria-labelledby="next-title" className={cx("flex items-center justify-between gap-4", className)}>
      <div className="min-w-0">
        <p className="text-caption text-fg-muted">{next.goal ? "Keyingi mashq · Qayta urinish" : "Keyingi mashq"}</p>
        <h2 id="next-title" className="mt-0.5 truncate text-title font-medium tracking-[-0.01em] text-fg">
          {next.title}
        </h2>
        <p className="mt-0.5 text-label text-fg-muted">
          {next.partLabel} · {next.minutes} min · {next.reason}
        </p>
        {/* The whole goal, on every screen size: it is what the retry is for. */}
        {next.goal && <p className="mt-1 break-words text-label text-fg" data-testid="next-goal">Maqsadingiz: {next.goal}</p>}
      </div>
      <PillButton href={next.href} variant={quiet ? "quiet" : "primary"} label={`${next.goal ? "Qayta urinish: " : "Boshlash: "}${next.title}`} className="shrink-0">
        Boshlash
      </PillButton>
    </Card>
  );
}

/**
 * Signed out (not mock mode): a quiet card on top of Home, so a student who opens the dashboard link without an account
 * knows where they stand before they practise. Grey "Hisob ochish" (the page's one black button stays its own main
 * action) and a "Kirish" text link; both come back to the dashboard. Signing up keeps this browser's practice.
 */
export function GuestCard({ className }: { className?: string }) {
  return (
    <Card aria-labelledby="guest-title" data-testid="guest-card" className={cx("flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between", className)}>
      <div>
        <h2 id="guest-title" className="text-title font-medium text-fg">
          Siz tizimga kirmagansiz
        </h2>
        <p className="mt-1 text-body text-fg-muted">Mashqlaringiz faqat shu brauzerda saqlanadi. Natijalarni saqlash uchun hisob oching.</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <PillButton href="/register?next=%2Fdashboard" variant="quiet">
          Hisob ochish
        </PillButton>
        <Link
          href="/login?next=%2Fdashboard"
          className={cx("inline-flex min-h-11 items-center px-1 text-body font-medium text-fg underline underline-offset-4", styles.FOCUS_RING)}
        >
          Kirish
        </Link>
      </div>
    </Card>
  );
}

/**
 * No scored answer yet: the first visit, or (`hasAttempts`) a student whose attempts are all still scoring or failed.
 * "Birinchi mashqingizni boshlang" ("Mashqni boshlash" with attempts) is the screen's one black action; it goes to the
 * recommended part (Part 2), whose tile only carries a "Tavsiya etiladi" label. `exam` = the exam-date question (flagged).
 */
export function FindYourLevelCard({
  exam,
  hasAttempts = false,
  freeMock = false,
  lessonsFirst = false,
  lesson = homeLesson({ done: {}, resumeAt: {} }),
  mock = false,
  quiet = false,
  className,
}: {
  /** Home's lesson (lessonsFirst): Speakingga tanishtiruv, the lesson left halfway, or the chosen part's next one. */
  lesson?: HomeLesson;
  /** No free scoring at all (no practice answer, no mock left): the button opens the first free lesson (FIRST_VISIT_LESSONS). */
  lessonsFirst?: boolean;
  exam: React.ReactNode;
  /** A teacher's Home: the page's black button is "Sinf ochish", so this one is grey. */
  quiet?: boolean;
  /** The student has attempts, none scored yet: "Xush kelibsiz" and "Mashqni boshlash" (not their first). */
  hasAttempts?: boolean;
  /** No free practice answer left but a full mock is: the button opens the mock (FIRST_VISIT_FREE_MOCK). */
  freeMock?: boolean;
  /** Mock mode: the link keeps ?mock=1. */
  mock?: boolean;
  className?: string;
}) {
  const copy = hasAttempts ? NOT_SCORED_YET : FIRST_VISIT;
  const target = freeMock ? FIRST_VISIT_FREE_MOCK : FIRST_VISIT;
  if (lessonsFirst) {
    const c = lessonCardCopy(lesson);
    return (
      <Card aria-labelledby="find-title" className={cx("flex flex-col justify-center", className)}>
        <p className="text-label text-fg-muted">{copy.welcome}</p>
        <h2 id="find-title" className="mt-2 text-stat font-light tracking-[-0.03em] text-fg">
          {c.title}
        </h2>
        <p className="mt-3 max-w-md text-body text-fg-muted">{c.text}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <PillButton href={mockLink(c.href, mock)} variant={quiet ? "quiet" : "primary"}>{c.button}</PillButton>
        </div>
        {exam && <div className="mt-6 border-t border-line pt-4">{exam}</div>}
      </Card>
    );
  }
  return (
    <Card aria-labelledby="find-title" className={cx("flex flex-col justify-center", className)}>
      <p className="text-label text-fg-muted">{copy.welcome}</p>
      <h2 id="find-title" className="mt-2 text-stat font-light tracking-[-0.03em] text-fg">
        {copy.title}
      </h2>
      <p className="mt-3 max-w-md text-body text-fg-muted">{freeMock ? FIRST_VISIT_FREE_MOCK.text : copy.text}</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <PillButton href={mockLink(target.href, mock)} variant={quiet ? "quiet" : "primary"}>{freeMock ? FIRST_VISIT_FREE_MOCK.button : hasAttempts ? "Mashqni boshlash" : "Birinchi mashqingizni boshlang"}</PillButton>
        <span className="text-label text-fg-muted">{minutesLabel(target.minutes)}</span>
      </div>
      {exam && <div className="mt-6 border-t border-line pt-4">{exam}</div>}
    </Card>
  );
}

/** The first card's words for Home's lesson (spec 11 Dec). */
function lessonCardCopy(lesson: HomeLesson): { title: string; text: string; button: string; href: string } {
  switch (lesson.kind) {
    case "intro":
      return { title: FIRST_VISIT_LESSONS.title, text: HOME_LESSON_COPY.introText, button: FIRST_VISIT_LESSONS.button, href: lesson.href };
    case "continue":
      return { title: HOME_LESSON_COPY.continueTitle, text: HOME_LESSON_COPY.continueText(lesson.name), button: HOME_LESSON_COPY.continueButton, href: lesson.href };
    case "next":
      return lesson.doneInPart === 0
        ? { title: FIRST_VISIT_LESSONS.title, text: lesson.part === "1.2" ? FIRST_VISIT_LESSONS.text : HOME_LESSON_COPY.nextText(lesson.name), button: FIRST_VISIT_LESSONS.button, href: lesson.href }
        : { title: HOME_LESSON_COPY.nextTitle, text: HOME_LESSON_COPY.nextText(lesson.name), button: HOME_LESSON_COPY.nextButton, href: lesson.href };
    case "all-done":
      return { title: HOME_LESSON_COPY.allDoneTitle, text: HOME_LESSON_COPY.allDoneText(lesson.partLabel), button: HOME_LESSON_COPY.allDoneButton, href: "/lessons" };
  }
}

/** Blocks that are their own card on phones and plain halves inside the progress card on desktop. */
const SPLIT_HALF = "rounded-card bg-card p-5 shadow-card lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none";

/**
 * Speaking progress + radar: one card on desktop, two on phones. The wrapper is `display: contents` on phones so its
 * halves become separate grid items with their own `order` (passed in as progressClassName / radarClassName).
 */
export function ProgressCard({
  progress,
  className,
  progressClassName,
  radarClassName,
}: {
  progress: Progress;
  className?: string;
  progressClassName?: string;
  radarClassName?: string;
}) {
  return (
    <section
      aria-labelledby="progress-title"
      className={cx(
        "contents lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] lg:content-start lg:gap-x-8 lg:rounded-card lg:bg-card lg:p-6 lg:shadow-card",
        className,
      )}
    >
      <CardHeader id="progress-title" title="Speaking rivoji" className="hidden lg:col-span-2 lg:flex" />

      <div className={cx(SPLIT_HALF, progressClassName)}>
        <CardHeader title="Speaking rivoji" className="lg:hidden" />
        <div className="flex items-start justify-between gap-3">
          <p className="text-caption text-fg-muted">Hozirgi daraja</p>
          {progress.upFrom && (
            <DeltaLabel label={`Oldingi javoblaringizdan beri darajangiz ${progress.upFrom} dan ko’tarildi`}>{progress.upFrom} dan ko’tarildi</DeltaLabel>
          )}
        </div>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="text-stat font-light tracking-[-0.03em]" data-testid="current-level">
            {progress.levelLabel}
          </span>
          <span className="text-lead font-medium">· target {progress.targetLabel}</span>
        </p>
        <p className="mt-1 text-caption text-fg-muted" data-testid="level-basis">
          {progress.basis}
        </p>
        <dl className="mt-6">
          {progress.stats.map((s) => (
            <StatRow key={s.label} label={s.label} value={s.value} />
          ))}
        </dl>
        <div className="mt-6">
          <GoalBar value={progress.goal.assessed ? progress.goal.atTarget / progress.goal.assessed : 0}>{progress.goal.label}</GoalBar>
        </div>
      </div>

      <div className={cx("lg:self-center", SPLIT_HALF, radarClassName)}>
        <CardHeader title="Darajaga ko’ra ko’nikmalar" className="lg:hidden" />
        <div className="mx-auto max-w-[24rem] lg:max-w-none">
          <RadarChart axes={radarAxes(progress.skills)} rings={RADAR_RINGS} label="Har bir ko’nikma bo’yicha darajangiz" />
        </div>
        <p className="mt-2 text-center text-caption text-fg-muted lg:hidden">{progress.basis}</p>
      </div>
    </section>
  );
}

/**
 * No scored answer yet: the same Speaking progress card, empty, so a new student sees what they will get before they
 * practise (otherwise the radar only appears after the first scored answer). No number that could be read as a
 * result: "—" for the level, the practice numbers at their real values (zero on a first visit), a grey pill (the page's
 * one black button stays "Birinchi mashqingizni boshlang") and a radar with only its skill names. One card on every screen.
 */
export const PREVIEW_PLACEHOLDER = "Hali ma’lumot yo’q";
export const PREVIEW_UNLOCK = "Ko’nikmalar xaritasini ochish uchun 1 ta topshiriqqa javob bering";

export function ProgressPreviewCard({ preview, className }: { preview: ProgressPreview; className?: string }) {
  return (
    <section
      aria-labelledby="progress-preview-title"
      data-testid="progress-preview"
      className={cx(
        "grid grid-cols-1 gap-6 rounded-card bg-card p-5 shadow-card lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] lg:gap-x-8 lg:gap-y-0 lg:p-6",
        className,
      )}
    >
      <CardHeader id="progress-preview-title" title="Speaking rivoji" className="lg:col-span-2" />

      <div>
        <p className="text-caption text-fg-muted">Hozirgi daraja</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="text-stat font-light tracking-[-0.03em] text-fg-muted" aria-hidden="true">
            —
          </span>
          <span className="sr-only">Hali daraja yo’q</span>
          <span className="text-lead font-medium">· target {preview.targetLabel}</span>
        </p>
        <p className="mt-1 text-caption text-fg-muted">Birinchi baholangan javobingizdan keyin chiqadi</p>
        <dl className="mt-6">
          {preview.stats.map((s) => (
            <StatRow key={s.label} label={s.label} value={s.value} />
          ))}
        </dl>
        <div className="mt-6 flex h-9 items-center gap-2.5 rounded-full bg-well pl-1.5 pr-4">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-card text-fg-muted">
            <Icon name="mic" size={14} />
          </span>
          <span className="text-label text-fg">{PREVIEW_UNLOCK}</span>
        </div>
      </div>

      <div className="lg:self-center">
        <div className="mx-auto max-w-[24rem] lg:max-w-none">
          <RadarChart axes={emptyRadarAxes()} rings={RADAR_RINGS} label="Har bir ko’nikma bo’yicha darajangiz, birinchi baholangan javobgacha bo’sh" placeholder={PREVIEW_PLACEHOLDER} />
        </div>
      </div>
    </section>
  );
}

/** DRAFT (Claude, 15 Dec), for Umid to rewrite: the part tile built on its lessons. */
export const PART_TILE_COPY = {
  lessons: (done: number, total: number) => `${done} / ${total} dars`,
  start: "Darsni boshlash",
  continue: "Davom etish",
  mock: "AI mock →",
  mockFree: "AI mock · bugun bepul →",
} as const;

/** One exam part tile: its latest level and band, or "Boshlash" when nothing is scored in it yet; "Tez kunda" with no task yet. */
export type ExamPartTileView = {
  part: string;
  name: string;
  band: number | null;
  bandLabel: string | null;
  /** Null: the part has no task yet. The tile says "Tez kunda" and has no link. */
  href: string | null;
  /** Set on the one recommended part (first visit): shown on the tile with a "Tavsiya etiladi" label. */
  recommendation?: string;
  /** What this part offers today (free, used, paid…), as a label on the tile (domain/part-offer.ts; owner, 12 Dec). */
  offer?: PartOffer;
  /** The part's lessons (owner, 15 Dec): the tile leads to them; the AI mock is a small link. */
  lessons?: { done: number; total: number; href: string; started: boolean };
};

/** Exam part tiles. `wide` lays the four tiles in one row on larger screens (first visit, full-width card). */
export function ExamPartsCard({ parts, wide = false, className }: { parts: readonly ExamPartTileView[]; wide?: boolean; className?: string }) {
  return (
    <Card aria-labelledby="parts-title" className={className}>
      <CardHeader id="parts-title" title="Imtihon qismlari" />
      <ul className={cx("grid grid-cols-2 gap-3", wide && "sm:grid-cols-4")}>
        {parts.map((p) => {
          const tried = p.band !== null;
          if (p.href === null) {
            return (
              <li key={p.part} className="flex flex-col rounded-tile bg-well p-3" data-testid="part-tile">
                <h3 className="whitespace-nowrap text-caption font-semibold text-fg">{p.part}</h3>
                <p className="truncate text-caption text-fg-muted">{p.name}</p>
                <p className="mt-3 text-label text-fg-muted">Tez kunda</p>
              </li>
            );
          }
          // Owner, 15 Dec (Telegram's way with paid things): the tile is the part's FREE lessons, with their progress and one
          // button; the AI mock is a small link, and its price is said only where it is used, not on every tile.
          if (p.lessons) {
            const l = p.lessons;
            return (
              <li key={p.part} className="flex flex-col rounded-tile bg-well p-3" data-testid="part-tile" data-lessons-done={l.done}>
                <h3 className="text-caption font-semibold text-fg">
                  {p.part} <span className="font-normal text-fg-muted">· {p.name}</span>
                </h3>
                {tried && p.bandLabel && (
                  <p className="text-label text-fg-muted" data-testid="tile-level">
                    {levelOfBand(p.bandLabel)} · Ball {p.band}
                  </p>
                )}
                <p className="mt-3 text-label font-medium text-fg" data-testid="tile-lessons">
                  {PART_TILE_COPY.lessons(l.done, l.total)}
                </p>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-card" aria-hidden="true">
                  <div className="h-full rounded-full bg-fg" style={{ width: `${Math.round((l.done / Math.max(1, l.total)) * 100)}%` }} />
                </div>
                <div className="mt-auto space-y-2 pt-3">
                  <PillButton href={l.href} variant="light" size="sm" label={`${l.started ? PART_TILE_COPY.continue : PART_TILE_COPY.start} ${p.part}`}>
                    {l.started ? PART_TILE_COPY.continue : PART_TILE_COPY.start}
                  </PillButton>
                  <Link href={p.href} className="block text-label font-medium text-fg-muted underline underline-offset-2" data-testid="tile-mock-link">
                    {p.offer?.kind === "free" ? PART_TILE_COPY.mockFree : PART_TILE_COPY.mock}
                  </Link>
                </div>
              </li>
            );
          }
          return (
            <li key={p.part} className="flex flex-col rounded-tile bg-well p-3" data-testid="part-tile">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <h3 className="whitespace-nowrap text-caption font-semibold text-fg">{p.part}</h3>
                {p.recommendation && <span className="rounded-full bg-card px-2 text-caption font-medium text-fg-muted">Tavsiya etiladi</span>}
              </div>
              <p className="truncate text-caption text-fg-muted">{p.name}</p>
              {/* The level leads (as on Home and History); the exam band is the smaller line under it. */}
              <p className="mt-3 text-title font-medium tracking-[-0.01em] text-fg">{tried && p.bandLabel ? levelOfBand(p.bandLabel) : "Daraja yo’q"}</p>
              <p className="text-label text-fg-muted">{tried ? `Ball ${p.band} · ${p.bandLabel}` : (p.recommendation ?? "Hali sinab ko’rilmagan")}</p>
              {tileOfferLine(p.offer) && (
                <p className={cx("mt-1 flex items-center gap-1 text-label font-medium", p.offer?.kind === "paid" ? "text-fg-muted" : "text-fg")} data-testid="tile-offer">
                  {p.offer?.kind === "paid" && <Icon name="lock" size={12} className="shrink-0" />}
                  {tileOfferLine(p.offer)}
                </p>
              )}
              <div className="mt-auto pt-3">
                <PillButton href={p.href} variant="light" size="sm" label={`${tried ? "Mashq qilish" : "Boshlash"} ${p.part}`}>
                  {tried ? "Mashq qilish" : "Boshlash"}
                </PillButton>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** How many attempts the dashboard lists; "Hammasini ko’rish" opens the History page with the rest. */
export const RECENT_ATTEMPT_COUNT = 4;

/**
 * The student's latest attempts, from the same data and rows as the History page (`rows` = its first rows; null when
 * they could not be read). Each row opens its result; "Hammasini ko’rish" opens History (flag `history`).
 */
export function RecentAttemptsCard({
  flags,
  rows,
  mock = false,
  className,
}: {
  flags: FeatureFlags;
  rows: readonly HistoryRow[] | null;
  /** Mock mode: "Hammasini ko’rish" keeps ?mock=1 (the rows carry their own links). */
  mock?: boolean;
  className?: string;
}) {
  return (
    <Card aria-labelledby="attempts-title" className={cx("flex flex-col", className)}>
      <CardHeader
        id="attempts-title"
        title="Oxirgi urinishlar"
        action={
          flags.history ? (
            <Link href={mockLink("/history", mock)} aria-label="Barcha urinishlarni ko’rish" className={cx(styles.SMALL_ACTION, "min-h-11 min-w-11 justify-end px-1")}>
              Hammasini ko’rish
            </Link>
          ) : undefined
        }
      />
      {rows === null ? (
        <p className="text-body text-fg-muted">Urinishlaringizni hozir yuklab bo’lmadi.</p>
      ) : rows.length === 0 ? (
        <p className="text-body text-fg-muted">Hali urinishlar yo’q. Javoblaringiz shu yerda ko’rinadi.</p>
      ) : (
        // Spread over the card's height only when there are enough rows; one or two stay at the top, not floating
        // in the middle of a card stretched to its neighbour's height.
        <ul className={cx("-my-1 flex flex-1 flex-col", rows.length >= 3 ? "justify-around" : "justify-start")}>
          {rows.slice(0, RECENT_ATTEMPT_COUNT).map((row, i) => (
            <AttemptRow
              key={row.id}
              row={row}
              tone={((i % 4) + 1) as 1 | 2 | 3 | 4}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

/** The latest scored answer's biggest fix, as on its result page, and how often the same problem still shows. */
/**
 * No scored answer yet: the Biggest fix card in its place, with what will appear in it, so a new student's Home has the
 * same cards in the same places as a returning student's. No black button and nothing that reads as a result.
 */
export function BiggestFixPreviewCard({ className }: { className?: string }) {
  return (
    <Card aria-labelledby="fix-title" data-testid="fix-preview" className={cx("flex flex-col", className)}>
      <CardHeader id="fix-title" title="Asosiy tuzatish" />
      <p className="text-caption text-fg-muted">Siz aytdingiz</p>
      <blockquote className="mt-1 border-l-2 border-line pl-3 text-body text-fg-muted">O’z so’zlaringiz shu yerda chiqadi.</blockquote>
      <p className="mt-4 text-body text-fg-muted">
        Birinchi javobingizdan keyin bu yerda avval tuzatish kerak bo’lgan bitta narsa va uni yaxshiroq aytish usuli chiqadi.
      </p>
    </Card>
  );
}

export function BiggestFixCard({ fix, className }: { fix: DashboardFix; className?: string }) {
  const { fix: view, stillIn } = fix;
  return (
    <Card aria-labelledby="fix-title" className={cx("flex flex-col", className)}>
      <CardHeader id="fix-title" title="Asosiy tuzatish" />
      <p className="text-caption text-fg-muted">
        {view.label} · {fix.taskTitle}
      </p>
      <p className="mt-3 text-caption text-fg-muted">{view.quoteLabel}</p>
      <blockquote className="mt-1 border-l-2 border-accent pl-3 text-body text-fg">
        {view.quoteKind === "student" ? `“${view.quote}”` : view.quote}
      </blockquote>
      <p className="mt-4 text-caption text-fg-muted">{view.adviceLabel}</p>
      <p className="mt-1 text-body font-medium text-fg">{view.tryInstead}</p>
      {stillIn && (
        <div className="mt-5 border-t border-line pt-4" data-testid="still-in">
          <div className="mb-2 flex items-center justify-between gap-3 text-label">
            <span className="text-fg-muted">
              Oxirgi {stillIn.of} ta javobingizdan {stillIn.count} tasida hali bor
            </span>
            <span className="font-semibold">
              {stillIn.count}/{stillIn.of}
            </span>
          </div>
          <ProgressBar value={stillIn.count / stillIn.of} label={`Oxirgi ${stillIn.of} ta javobingizdan ${stillIn.count} tasida hali bor`} />
        </div>
      )}
      <div className="mt-auto pt-5">
        <PillButton href={fix.retryHref} icon="retry" variant="quiet" className="w-full">
          Qayta urinishni boshlash
        </PillButton>
      </div>
    </Card>
  );
}

export function Wordmark({
  className = "flex",
  mock = false,
  href,
  variant,
}: {
  className?: string;
  mock?: boolean;
  href?: string;
  variant?: "full" | "mark";
}) {
  return (
    <WordmarkLink href={href ?? mockLink("/dashboard", mock)} className={className} variant={variant} />
  );
}

/** The tile's line under the level for a part not tried yet: today's free tries, or that it opens with a package. */
function tileOfferLine(offer: PartOffer | undefined): string | null {
  if (offer?.kind === "free") return OFFER_COPY.tileFreeLine(offer.left);
  if (offer?.kind === "paid") return OFFER_COPY.tilePaidLine;
  if (offer?.kind === "used") return OFFER_COPY.badgeUsed;
  if (offer?.kind === "telegram") return OFFER_COPY.badgeTelegram;
  return null;
}
