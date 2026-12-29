import Link from "next/link";
import { Icon, Notice, PillButton, StatRow, WordmarkLink } from "@/components/ds";
import { PART2_MAP } from "@/content/lesson-flow/map";
import { mockLink } from "@/features/demo/demo-mode";
import { START_PATH } from "@/features/entry/start";
import { DEMO_HREF, HOME, LANDING, entryHref, examStatus } from "@/features/entry/content";
import { HeroQuestion, PartTabs } from "@/features/entry/LandingParts";
import { LandingVideo } from "@/features/entry/LandingVideo";
import { StudentQuotes } from "@/features/entry/StudentQuotes";
import { SampleResult } from "@/features/entry/SampleResult";
import { ACCOUNT_DELETED } from "@/features/settings/deleted";
import "./landing.css";

/** The four lessons that build one Part 2 answer: beginning, middle, end. */
const LESSONS = ["part-2-lesson-1", "part-2-lesson-2", "part-2-lesson-3a", "part-2-lesson-4"].map((step) => PART2_MAP.find((l) => l.step === step)!);
const PLAN = [["5", "Part 1.1"], ["4", "Part 1.2"], ["3", "Part 2"], ["3", "Part 3"]] as const;
const MOCK = [["Part 1.1", "Ball 5"], ["Part 1.2", "Ball 4"], ["Part 2", "Ball 2"], ["Part 3", "Ball 2"]] as const;

/**
 * The signed-out home page's content (see src/app/(home)/page.tsx and src/app/(entry)/landing/page.tsx). Design approved by Umid
 * 28 Dec 2026; styles in landing.css, words in content.ts (`HOME`, `LANDING`).
 *
 * - Top: a floating bar (wordmark, Darslar, Narxlar, "Kirish", "Bepul boshlash"), the heading, an exam question with the black
 *   "Bepul boshlash" and the grey "Kirish" (Umid, 29 Dec: two calls to action). Every black control opens the same start page: one
 *   question, then the first lesson, no account needed; the account is offered after that lesson, with "Keyinroq".
 * - Then: three steps, the silent film of the app (LandingVideo; a made-up result, so "Namuna natija" stays in it), an example of each exam part, the example result, what is inside, questions, the button again.
 * - `deleted` (after "Hisobimni o’chirish", which signs the browser out): "Your account and all your data were deleted." on top.
 * - `mock`: the same page for a Preview with no variables; links keep `?mock=1`, and "Namuna natijani ko’rish" sits under the box.
 *
 * Students' own words (StudentQuotes): six students who agreed (Umid, 29 Dec). This repository is public, so nobody else's message or
 * name comes into it, not even switched off, before they agree.
 */
export function HomeView({ mock, deleted }: { mock: boolean; deleted: boolean }) {
  const status = examStatus();
  const start = mockLink(START_PATH, mock);
  return (
    <div className="lp">
      <div className="lp-top">
        <header className="lp-bar">
          <WordmarkLink href={mockLink("/", mock)} className="flex h-11 w-fit" />
          <a href="#darslar" className="lp-link lp-far">{LANDING.lessons}</a>
          <Link href={mockLink("/pricing", mock)} className="lp-link lp-far">{LANDING.prices}</Link>
          <Link href={entryHref("/login", { mock })} prefetch className="lp-link">{HOME.signIn}</Link>
          <PillButton href={start}>{HOME.start}</PillButton>
        </header>
        {deleted && (
          <Notice data-testid="account-deleted" className="mx-auto mt-6 max-w-md bg-card font-medium shadow-card">
            {ACCOUNT_DELETED}
          </Notice>
        )}
        <div className="lp-hero">
          <p className="lp-small">{HOME.eyebrow}</p>
          <h1>
            {HOME.heading.slice(0, -LANDING.boxed.length)}
            <span className="lp-boxed">{LANDING.boxed}</span>
          </h1>
          <p className="lp-lead lp-mute max-w-[640px]">{HOME.line}</p>
          <div className="lp-ask">
            <div>
              <HeroQuestion>
                <PillButton href={entryHref("/login", { mock })} variant="quiet" size="lg">{HOME.signIn}</PillButton>
                {/* Fetched as soon as the page is up, so a tap opens it at once on mobile data; it also wakes the server. */}
                <PillButton href={start} size="lg" prefetch>{HOME.start}</PillButton>
              </HeroQuestion>
            </div>
          </div>
          <p className="lp-small mt-5">{LANDING.underButton}</p>
          {mock && <PillButton href={DEMO_HREF} variant="light" className="mt-3">{HOME.demo}</PillButton>}
        </div>
      </div>

      <main id="main">
        <section aria-labelledby="how-it-works" className="lp-wrap px-5">
          <h2 id="how-it-works" className="sr-only">Qanday ishlaydi</h2>
          <ol className="lp-steps">
            {HOME.steps.map((step) => (
              <li key={step.title}>
                <span className="flex size-12 items-center justify-center rounded-full bg-card"><Icon name={step.icon} /></span>
                <div>
                  <h3>{step.title}</h3>
                  <p className="lp-mute">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
          <LandingVideo label={LANDING.video} />
        </section>

        <section className="lp-sec">
          <div className="lp-wrap">
            <div className="text-center">
              <h2>{LANDING.partsHeading}</h2>
              <p className="lp-lead lp-mute">{LANDING.partsLine}</p>
            </div>
            <PartTabs />
            <section aria-labelledby="exam-parts" data-testid="exam-status" className="mx-auto mt-4 max-w-md text-center">
              <h2 id="exam-parts" className="sr-only">Imtihon qismlari</h2>
              {status.kind === "all-open" ? (
                <p className="lp-small">{status.text}</p>
              ) : (
                <dl className="text-left">
                  {status.rows.map((row) => (
                    <StatRow key={row.label} label={row.label} value={row.status} />
                  ))}
                </dl>
              )}
            </section>
          </div>
        </section>

        <div className="lp-sec">
          <div className="lp-wrap">
            <section className="lp-card lp-split">
              <div>
                <p className="lp-small">{LANDING.checkLabel}</p>
                <h2>{LANDING.checkHeading}</h2>
                <p className="lp-mute">{LANDING.checkLine}</p>
              </div>
              <div className="lp-blue">
                <SampleResult />
                <p className="lp-chips">{LANDING.weak.map((w) => <span key={w}>{w}</span>)}</p>
              </div>
            </section>

            <div className="lp-bento" id="darslar">
              <section className="lp-card lp-wide">
                <div>
                  <h2>{LANDING.lessonsHeading}</h2>
                  <p className="lp-mute">{LANDING.lessonsLine}</p>
                </div>
                <ul className="lp-list">
                  {LESSONS.map((l) => (
                    <li key={l.step}>
                      <span>{l.label}: {l.title}</span>
                      <span className="lp-mute">{l.minutes} daqiqa</span>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="lp-card">
                <h2>{LANDING.planHeading}</h2>
                <p className="lp-mute">{LANDING.planLine}</p>
                <div className="lp-plan">
                  {PLAN.map(([points, part]) => <div key={part}><b>{points}</b>{part}</div>)}
                </div>
                <p className="flex justify-between font-semibold"><span>Speaking 54 / 75</span><span className="text-accent-strong">B2</span></p>
              </section>
              <section className="lp-card">
                <h2>{LANDING.textHeading}</h2>
                <p className="lp-mute">{LANDING.textLine}</p>
                <p className="lp-said" lang="en">
                  However, I would like to talk about <span className="lp-fix">one which had a very big influence in my life</span>, and that was learning English. Back in the school days, <span className="lp-good">I was told to learn</span>…
                </p>
              </section>
              <section className="lp-dark lp-wide">
                <div>
                  <h2>{LANDING.mockHeading}</h2>
                  <p className="lp-mute">{LANDING.mockLine}</p>
                </div>
                <div className="rounded-card bg-card p-5 text-fg">
                  <p className="text-body text-fg-muted">{LANDING.mockLabel}</p>
                  <p className="mt-1 flex items-baseline gap-3"><span className="text-display">B1</span><span className="font-semibold">Speaking 49 / 75</span></p>
                  <dl>{MOCK.map(([part, ball]) => [<dt key={part}>{part}</dt>, <dd key={part + ball}>{ball}</dd>])}</dl>
                </div>
              </section>
            </div>
          </div>
        </div>

        <section className="lp-voices">
          <h2>{LANDING.quotesHeading}</h2>
          <p className="lp-lead">{LANDING.quotesLine}</p>
          <StudentQuotes />
        </section>

        <section className="lp-sec">
          <div className="lp-wrap lp-faq">
            <h2>{LANDING.faqHeading}</h2>
            <div>
              {LANDING.faq.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-sec lp-end">
          <h2>{LANDING.endHeading}</h2>
          <div className="lp-ask">
            <div className="items-stretch text-center">
              <PillButton href={start} size="lg">{HOME.start}</PillButton>
            </div>
          </div>
        </section>

        <p className="border-t border-line bg-page px-5 pt-6 pb-2 text-center text-caption text-fg-muted" data-testid="built-by">
          {HOME.builtBy}
        </p>
      </main>
    </div>
  );
}
