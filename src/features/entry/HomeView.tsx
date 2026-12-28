import { Card, Icon, Notice, PillButton, StatRow } from "@/components/ds";
import { DEMO_HREF, HOME, entryHref, examStatus } from "@/features/entry/content";
import { EntryFrame, EntryHeading } from "@/features/entry/EntryFrame";
import { SampleResult } from "@/features/entry/SampleResult";
import { ACCOUNT_DELETED } from "@/features/settings/deleted";

/**
 * The signed-out home page's content (see src/app/(home)/page.tsx and src/app/(entry)/landing/page.tsx).
 *
 * - Top row: the CEFRO wordmark, and a small grey "Kirish" on the right.
 * - What it is, the black "Birinchi darsni boshlash" (Start the first lesson, no account needed), an example result (`SampleResult`), three steps, and which exam parts are open (`examStatus`, from `PART_LIVE`).
 * - `deleted` (after "Hisobimni o’chirish", which signs the browser out): "Your account and all your data were
 *   deleted." on top.
 * - `mock`: the same page for a Preview with no variables; Start practising / Sign in keep `?mock=1`, and a grey
 *   "Namuna natijani ko’rish" (a demo result page, `?mock=1`) sits under Start practising. Normal use has no demo link: a
 *   new visitor sees only their own work.
 *
 * One black control: "Birinchi darsni boshlash" (owner, 12 Dec: lesson first, sign-up after the intro's last screen; "Kirish" stays
 * top right for returning students).
 *
 * Layout (`EntryFrame width="wide"`): phones read it as one column, in the order above. From 1024 px it is two columns,
 * like a desktop landing page: left, the pitch and the black button (the larger `text-display` heading); right, the
 * three steps and the exam parts. The "Built by" line stays last, under both.
 */
export function HomeView({ mock, deleted }: { mock: boolean; deleted: boolean }) {
  const status = examStatus();
  return (
    <EntryFrame mock={mock} width="wide">
      {deleted && (
        <Notice data-testid="account-deleted" className="bg-card font-medium shadow-card">
          {ACCOUNT_DELETED}
        </Notice>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-12">
        <div className="flex flex-col gap-6 lg:gap-8 lg:pt-4">
          <section className="space-y-3 lg:space-y-4">
            <p className="text-label font-medium text-fg-muted">{HOME.eyebrow}</p>
            <EntryHeading className="lg:text-display lg:tracking-[-0.025em]">{HOME.heading}</EntryHeading>
            {/* Phones: the example below shows it, so the button and the example fit the first screen. */}
            <p className="hidden text-title text-fg-muted lg:block">{HOME.line}</p>
          </section>

          <div className="flex flex-col gap-3">
            {/*
              The ways on (the first lesson, Kirish) fetch their page as soon as the home page is up,
              so a tap opens it at once instead of waiting for the server (Stockholm, via Hong Kong) on mobile data; it also
              wakes the server before the visitor taps.
            */}
            {/*
              Umid, 28 Dec: two clear ways on. "Bepul boshlash" opens the sign-up page, which also lets a visitor look around the
              app without an account; "Kirish" is for returning students (it was a small link at the top, easy to miss).
            */}
            <PillButton href={entryHref("/register", { mock })} size="lg" className="w-full" prefetch>
              {HOME.start}
            </PillButton>
            <PillButton href={entryHref("/login", { mock })} variant="light" size="lg" className="w-full" prefetch>
              {HOME.signIn}
            </PillButton>
            {mock && (
              <PillButton href={DEMO_HREF} variant="light" size="lg" className="w-full">
                {HOME.demo}
              </PillButton>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <SampleResult />
          <Card aria-labelledby="how-it-works">
            <h2 id="how-it-works" className="sr-only">
              Qanday ishlaydi
            </h2>
            <ol className="flex flex-col gap-5">
              {HOME.steps.map((step) => (
                <li key={step.title} className="flex items-start gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-well text-fg">
                    <Icon name={step.icon} />
                  </span>
                  <div>
                    <h3 className="text-body font-semibold text-fg">{step.title}</h3>
                    <p className="text-body text-fg-muted">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <section aria-labelledby="exam-parts" data-testid="exam-status">
            <h2 id="exam-parts" className="sr-only">
              Imtihon qismlari
            </h2>
            {status.kind === "all-open" ? (
              <p className="text-body text-fg-muted">{status.text}</p>
            ) : (
              <Card className="py-3 sm:py-3">
                <dl>
                  {status.rows.map((row) => (
                    <StatRow key={row.label} label={row.label} value={row.status} />
                  ))}
                </dl>
              </Card>
            )}
          </section>
        </div>
      </div>

      <p className="text-caption text-fg-muted" data-testid="built-by">
        {HOME.builtBy}
      </p>
    </EntryFrame>
  );
}
