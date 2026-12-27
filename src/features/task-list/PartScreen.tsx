import Link from "next/link";
import { Card, Icon, PageTitle, PillButton, cx, styles } from "@/components/ds";
import { OFFER_COPY } from "@/content/copy/offer";
import { CREDITS_COPY } from "@/content/copy/uz";
import { leftLabel, type Left } from "@/domain/access";
import { examPartLabel } from "@/domain/speaking/exam-part";
import { OfferBadge } from "@/features/access/OfferBadge";
import type { TaskListPart } from "./TaskList";

/**
 * One part of Mashq (`/practice?part=2`), opened by its row there or its tile on Home (owner, 27 Dec): a random topic, as in the exam, or
 * one the student picks. A screen, not a fold in the list: Part 3 has 20 topics, and the phone's back button must lead back to the parts.
 *
 * The part's own card speaks only of that part (owner, 27 Dec). Free: the black button is a random topic. Paid or used up: it says so in a
 * line as large as a title, then the prices (black) and the part's lessons (grey): a student who came to practise and saw only a lessons
 * button would wonder where the practice went. A mock the student already has is a recommendation in a card of its own, never the part's
 * button: it was pressed for Part 3, and a student could spend their only mock without knowing.
 */
export function PartScreen({ p, top, pricingHref, lessonsHref, mockHref, mocksLeft }: { p: TaskListPart; top?: React.ReactNode; pricingHref: string; /** This part's lessons. */ lessonsHref: string; /** The mock's "before you start" page: opening it spends nothing. */ mockHref: string; mocksLeft: Left }) {
  const paid = p.offer?.kind === "paid";
  const used = p.offer?.kind === "used" ? p.offer : null;
  const label = examPartLabel(p.part);
  const stop = paid || used !== null;
  // Only for who already has a mock: without one "Narxlar" above says it all, and a second price card would repeat it.
  const advise = paid && mocksLeft !== 0;
  return (
    <div className="grid grid-cols-1 gap-4" data-testid="part-screen" data-part={p.part}>
      {top && <div className="flex">{top}</div>}
      <div className="flex items-center justify-between gap-3">
        <PageTitle>
          {label} <span className="sr-only">· {p.name}</span>
        </PageTitle>
        {p.status === "open" && <OfferBadge offer={p.offer} onWell />}
      </div>
      <div className={cx("grid grid-cols-1 gap-4", advise && "lg:grid-cols-[minmax(0,1fr)_minmax(19rem,0.7fr)] lg:items-start")}>
        <Card aria-labelledby="part-name" className="flex flex-col" data-testid="part-card">
          <h2 id="part-name" className="text-title font-medium tracking-[-0.01em] text-fg">
            {p.name}
          </h2>
          <p className="mt-1 text-label text-fg-muted">{p.note}</p>
          <p className="mt-3 flex items-center gap-1.5 text-label font-medium text-fg" data-testid="part-timing">
            <Icon name="clock" size={14} className="shrink-0 text-fg-muted" />
            {p.timing}
          </p>
          {p.status === "demo" && <p className="mt-3 text-label text-fg-muted" data-testid="part-status">Tez kunda. Pastdagi namunani sinab ko’rishingiz mumkin; u baholanmaydi.</p>}
          {p.offer?.kind === "telegram" && <p className="mt-3 text-label text-fg-muted">{OFFER_COPY.telegramBody}</p>}
          {stop ? (
            // The same block as on a paid topic's own page (owner, 27 Dec): what is closed, the prices, then the free lessons.
            <div className="mt-6 border-t border-line pt-5" data-testid="part-stop" data-kind={p.offer!.kind}>
              <p className="flex items-center gap-2 text-title font-medium tracking-[-0.01em] text-fg">
                <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-well text-fg">
                  <Icon name="lock" size={16} />
                </span>
                {paid ? CREDITS_COPY.partPaid(label) : OFFER_COPY.usedTitle([p.part])}
              </p>
              {used && <p className="mt-3 text-body text-fg-muted">{OFFER_COPY.usedBody(used.perDay)}</p>}
              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <PillButton href={pricingHref} size="lg" className="w-full sm:w-auto">
                  {CREDITS_COPY.seePrices}
                </PillButton>
                <PillButton href={lessonsHref} variant="quiet" size="lg" icon="book" className="w-full sm:w-auto">
                  {label} darslari
                </PillButton>
              </div>
            </div>
          ) : (
            p.random && (
              <div className="mt-4">
                {/* Not prefetched: each tap is a fresh pick. */}
                <PillButton href={p.random.href} size="lg" icon="shuffle" className="w-full sm:w-auto" prefetch={false}>
                  {p.random.title}
                </PillButton>
              </div>
            )
          )}
        </Card>
        {advise && (
          <Card aria-labelledby="advice-title" className="flex flex-col" data-testid="mock-advice">
            <div className="flex items-start justify-between gap-3">
              <h2 id="advice-title" className="text-title font-medium tracking-[-0.01em] text-fg">
                To’liq mock imtihon
              </h2>
              <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-label font-semibold text-accent-strong">{CREDITS_COPY.adviceTag}</span>
            </div>
            <p className="mt-1 text-label text-fg-muted">{CREDITS_COPY.adviceOwned(mocksLeft === "unlimited" ? null : leftLabel(mocksLeft), label)}</p>
            <div className="mt-auto pt-4">
              <PillButton href={mockHref} variant="quiet" size="lg" className="w-full sm:w-auto">
                {CREDITS_COPY.adviceButton}
              </PillButton>
            </div>
          </Card>
        )}
      </div>
      {/* The heading stands outside the card, like "Imtihon qismlari" on Home: inside it read as one more topic (owner, 27 Dec). */}
      <section aria-labelledby="topics-title" className="mt-2">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="topics-title" className="text-title font-medium tracking-[-0.01em] text-fg">
            {stop ? "Mavzular" : "Yoki mavzu tanlang"}
          </h2>
          {p.status === "open" && <span className="shrink-0 text-label text-fg-muted">{`${p.practisedCount ?? 0} / ${p.tasks.length} mashq qilindi`}</span>}
        </div>
        {p.sample && (
          <p className="mb-3 text-label text-fg" data-testid="sample-frequency-note">
            <span className="font-medium">Namuna belgilar.</span> G’oyani ko’rsatish uchun o’ylab topilgan, haqiqiy imtihon ma’lumoti emas. Ko’p so’raladigandan kam so’raladiganga qarab tartiblangan.
          </p>
        )}
        <Card aria-label="Mavzular">
          <ul className="-my-2 lg:grid lg:grid-cols-2 lg:gap-x-10">
            {p.tasks.map((task) => (
              <li key={task.id} className="border-b border-line last:border-b-0 lg:nth-last-[2]:odd:border-b-0">
                <Link href={task.href} className={cx("group flex min-h-14 items-center gap-3 py-2 hover:text-fg", styles.FOCUS_RING)} data-testid="task-link">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-well text-fg" aria-hidden="true">
                    <Icon name={task.detail ? "check" : paid ? "lock" : "mic"} size={paid && !task.detail ? 14 : 16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body text-fg">{task.title}</span>
                    {(task.frequency || task.detail) && <span className="block text-caption text-fg-muted">{[task.frequency, task.detail].filter(Boolean).join(" · ")}</span>}
                  </span>
                  <Icon name="chevronRight" size={18} className="shrink-0 text-fg-subtle" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </div>
  );
}
