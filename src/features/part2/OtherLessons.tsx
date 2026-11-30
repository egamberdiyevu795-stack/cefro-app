"use client";

import { useRef, useState, useEffect } from "react";
import { Card, PillAction, PillButton, cx } from "@/components/ds";
import { CARDS, Q3_FRAME, STORY_SECONDS, buildAnswer, formatClock, type CardFit, type SetId } from "@/domain/part2/answer";
import { PASS_SHARE, matchShare, q3FrameCheck } from "@/domain/part2/speech-match";
import { practiceHref } from "@/features/speaking-practice/lib/practice-flow";
import { AnswerText } from "./AnswerText";
import { Kapi, Step, TimerBar, Tracker } from "./Chrome";
import { DetailsForm } from "./DetailsForm";
import { FullAnswer } from "./ChunkLesson";
import { logRound, nowMs } from "./log";
import { speak, useSpeechCheck } from "./speech";
import { useLessonStats } from "./stats-context";
import { LESSONS, type LessonCtx } from "./types";

/* ------------------------------------------------------------------ Lesson 0: Welcome */

const ROADMAP_STEPS = [
  "Hi, I am Kapi. First, an honest thing: the answer you will learn is a base, not a script. You adapt it with your own details, and some cards will not fit easily.",
  "First, the 3 questions, because every Part 2 card asks three, and each one you skip lowers your best possible band.",
  "Then the START: one intro and one sentence that answers Q1. After that, you can open any card.",
  "The middle is long, so we split it in two. It carries your score and it never changes.",
  "Then the END, which repeats Q2 with the feeling and the result. Then Q3, which needs its own 3-step frame.",
  "Then practice cards, from easy to hard, and the exam-day rules: if this happens, do this.",
  "At the end you have your own 2-minute answer that fits most Part 2 cards, and a retest that shows how your score changed. We do not promise a score. It is about 35 minutes in total, and you can spread it over days.",
  "Speaking clubs and months of general practice are good, and this is not instead of them. It is a shorter path for one exam part: only what you need for Part 2, nothing else.",
];

export function Lesson0({ ctx, skip }: { ctx: LessonCtx; skip: () => void }) {
  const [shown, setShown] = useState(1);
  const [table, setTable] = useState(false);
  return (
    <div className="space-y-4" data-testid="lesson-0">
      <Step title="Welcome" id="welcome">
        {ROADMAP_STEPS.slice(0, shown).map((t) => (
          <Kapi key={t}>{t}</Kapi>
        ))}
        <div className="flex flex-wrap gap-2">
          {shown < ROADMAP_STEPS.length ? (
            <PillAction onClick={() => setShown((n) => n + 1)}>Next</PillAction>
          ) : (
            <PillAction onClick={ctx.finish}>Let’s start</PillAction>
          )}
          <PillAction variant="quiet" onClick={skip}>
            Skip
          </PillAction>
          <PillAction variant="quiet" onClick={() => setTable((t) => !t)}>
            {table ? "Hide the table" : "Full table"}
          </PillAction>
        </div>
        <p className="text-label text-fg-muted">Skip is for returning students and the 1-day plan.</p>
      </Step>
      {table && <RoadmapTable />}
    </div>
  );
}

export function RoadmapTable() {
  return (
    <Card aria-label="All lessons">
      <ol className="divide-y divide-line" data-testid="roadmap-table">
        {LESSONS.map((l) => (
          <li key={l.id} className="flex items-baseline gap-3 py-2.5">
            <span className="w-6 shrink-0 text-label font-semibold text-fg-muted">{l.id}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-body font-semibold text-fg">{l.title}</span>
              <span className="block text-label text-fg-muted">{l.what}</span>
            </span>
            <span className="shrink-0 text-label text-fg-muted">{l.time}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ------------------------------------------------------------------ Lesson 1: answer all 3 questions */

const SPOT = [
  { title: "Answer A", text: "It was in 2019, at my school, with my best friends. We won the football final, and I scored the last goal. I was so happy that I cried.", missing: 3 },
  { title: "Answer B", text: "It was last summer at the lake, with my cousins. I think money helps, but it is not everything, because family matters more. For example, a rich man can still feel lonely.", missing: 2 },
  { title: "Answer C", text: "My team won and I was so happy. I think money cannot buy happiness, because friends make life better. For example, we laughed all night after the game.", missing: 1 },
] as const;

const KINDS = [
  { q: "When and where was it, and who were you with?", kind: "me" },
  { q: "Does money make people happier? Why or why not?", kind: "general" },
  { q: "What was your role, and how did the team do?", kind: "me" },
  { q: "Do people achieve more working alone or in a team? Why?", kind: "general" },
  { q: "Can failure be useful for young people? Why or why not?", kind: "general" },
  { q: "What was the goal, and why did you choose it?", kind: "me" },
] as const;

export function Lesson1({ ctx }: { ctx: LessonCtx }) {
  const stats = useLessonStats();
  const [phase, setPhase] = useState<"why" | "missing" | "kind" | "done">("why");
  return (
    <div className="space-y-4" data-testid="lesson-1">
      {phase === "why" && (
        <Step title="Answer all 3 questions" id="l1">
          <Kapi>Every Part 2 card has 3 questions. Answer all 3 and you can reach up to band 4. Leave one out and the most you can get is band 3.</Kapi>
          <Kapi>Q1 and Q2 are about you, so your story answers them. Q3 asks for your general opinion, so only retelling your story does not count as an answer.</Kapi>
          <PillAction onClick={() => setPhase("missing")}>Try spotting</PillAction>
        </Step>
      )}
      {phase === "missing" && <SpotMissing onDone={() => setPhase("kind")} ctx={ctx} stats={stats} />}
      {phase === "kind" && <SpotKind onDone={() => setPhase("done")} stats={stats} />}
      {phase === "done" && (
        <Step title="Where each question is answered" id="l1-where">
          <Kapi>In the master answer, Q1 and Q2 are answered in the START, in the first 2–3 sentences, so you are safe even if time runs out. The MIDDLE is the story that supports them. The END repeats Q2 with the feeling or result. Q3 comes last, with its own frame.</Kapi>
          <PillAction onClick={ctx.finish}>Continue</PillAction>
        </Step>
      )}
    </div>
  );
}

function SpotMissing({ onDone, stats }: { onDone: () => void; ctx: LessonCtx; stats: ReturnType<typeof useLessonStats> }) {
  const [i, setI] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [ok, setOk] = useState(false);
  const t0 = useRef(0);
  useEffect(() => {
    t0.current = nowMs();
  }, [i]);
  const item = SPOT[i];
  function pick(q: number) {
    if (q !== item.missing) {
      setWrong((w) => w + 1);
      return;
    }
    const s = { lesson: "1", chunk: "spot-missing", round: i + 1, peeks: 0, retries: wrong, ms: nowMs() - t0.current, matchPct: null, method: "tap" as const, card: CARDS[0].taskId };
    logRound(s);
    stats.add(s);
    setOk(true);
  }
  return (
    <Step title="Which question is missing?" id="l1-missing">
      <p className="rounded-tile bg-well p-3 text-body text-fg">
        <span className="font-semibold">Card: A happy day.</span> Q1 When and where was it, and who were you with? Q2 What happened that made you so happy? Q3 Does money make people happier? Why or why not?
      </p>
      <p className="rounded-tile border border-line p-3 text-body text-fg" data-testid="spot-answer">
        <span className="block text-caption font-semibold text-fg-muted">{item.title} (made up)</span>
        {item.text}
      </p>
      {!ok ? (
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3].map((q) => (
            <PillAction key={q} variant="quiet" onClick={() => pick(q)}>
              Q{q} is missing
            </PillAction>
          ))}
        </div>
      ) : (
        <PillAction onClick={() => (i + 1 < SPOT.length ? (setI(i + 1), setOk(false), setWrong(0)) : onDone())}>{i + 1 < SPOT.length ? "Next answer" : "Next"}</PillAction>
      )}
      {wrong > 0 && !ok && <p role="status" className="text-label text-fg-muted">Not that one. Check each question against the answer.</p>}
      {ok && <p role="status" className="text-label font-semibold text-fg">Yes: Q{item.missing} is the missing one.</p>}
    </Step>
  );
}

function SpotKind({ onDone, stats }: { onDone: () => void; stats: ReturnType<typeof useLessonStats> }) {
  const [i, setI] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [ok, setOk] = useState(false);
  const t0 = useRef(0);
  useEffect(() => {
    t0.current = nowMs();
  }, [i]);
  const item = KINDS[i];
  function pick(kind: "me" | "general") {
    if (kind !== item.kind) return setWrong((w) => w + 1);
    const s = { lesson: "1", chunk: "spot-kind", round: i + 1, peeks: 0, retries: wrong, ms: nowMs() - t0.current, matchPct: null, method: "tap" as const, card: CARDS[0].taskId };
    logRound(s);
    stats.add(s);
    setOk(true);
  }
  return (
    <Step title="“For me…” or “in general…”?" id="l1-kind">
      <p className="text-body text-fg">Your story answers questions about you. For an opinion question, say what people think in general.</p>
      <p className="rounded-tile bg-well p-3 text-body font-semibold text-fg">{item.q}</p>
      {!ok ? (
        <div className="flex flex-wrap gap-2">
          <PillAction variant="quiet" onClick={() => pick("me")}>For me…</PillAction>
          <PillAction variant="quiet" onClick={() => pick("general")}>In general…</PillAction>
        </div>
      ) : (
        <PillAction onClick={() => (i + 1 < KINDS.length ? (setI(i + 1), setOk(false), setWrong(0)) : onDone())}>{i + 1 < KINDS.length ? "Next question" : "Next"}</PillAction>
      )}
      {wrong > 0 && !ok && <p role="status" className="text-label text-fg-muted">Not that one. Does it ask about your own experience?</p>}
      <p className="text-caption text-fg-muted">{i + 1} of {KINDS.length}</p>
    </Step>
  );
}

/* ------------------------------------------------------------------ Lesson 5: Q3 */

export function Lesson5({ ctx }: { ctx: LessonCtx }) {
  const stats = useLessonStats();
  const speech = useSpeechCheck();
  const [phase, setPhase] = useState<"frame" | "practice">("frame");
  const [heard, setHeard] = useState<ReturnType<typeof q3FrameCheck> | null>(null);
  const [tries, setTries] = useState(0);
  const [ok, setOk] = useState(false);
  const t0 = useRef(0);
  useEffect(() => {
    if (phase === "practice") t0.current = nowMs();
  }, [phase]);
  const q3 = "Does money make people happier? Why or why not?";

  function pass(method: "speech" | "tap") {
    const s = { lesson: "5", chunk: "q3", round: 1, peeks: 0, retries: tries, ms: nowMs() - t0.current, matchPct: null, method, card: CARDS[0].taskId };
    logRound(s);
    stats.add(s);
    setOk(true);
  }
  const check = (text: string) => {
    const r = q3FrameCheck(text);
    setHeard(r);
    if (r.all) pass("speech");
    else setTries((n) => n + 1);
  };
  return (
    <div className="space-y-4" data-testid="lesson-5">
      <Card className="space-y-3">
        <Tracker stage={null} learned={["START", "MIDDLE", "END"]} />
        <TimerBar covered={STORY_SECONDS} label="Story ~1:30, then Q3 ~0:30" />
      </Card>
      {phase === "frame" && (
        <Step title="Q3: the 3-step frame" id="l5">
          <Kapi>Your story does not answer Q3. So learn 3 short steps and say “people”, which keeps your answer general.</Kapi>
          <ol className="space-y-1 rounded-tile bg-well p-3 text-body text-fg" data-testid="q3-frame">
            {Q3_FRAME.map((s, i) => (
              <li key={s}><span className="mr-2 font-semibold">{i + 1}.</span>{s}</li>
            ))}
          </ol>
          <div className="rounded-tile border border-line p-3">
            <p className="text-caption font-semibold text-fg-muted">Example on the failure card (made up)</p>
            <p className="text-body font-semibold text-fg">Can failure be useful for young people? Why or why not?</p>
            <p className="mt-1 text-body text-fg" data-testid="q3-example">
              <span className="text-brand">I think people</span> can learn a lot from failure, <span className="text-brand">because</span> it shows them what to improve. <span className="text-brand">For example,</span> after my first mock exam, I found my weak points and worked on them.
            </p>
            <PillAction className="mt-2" variant="quiet" icon="play" onClick={() => speak("I think people can learn a lot from failure, because it shows them what to improve. For example, after my first mock exam, I found my weak points and worked on them.")}>
              Listen
            </PillAction>
          </div>
          <Kapi>Plan your opinion during the 1-minute preparation. Not sure what to say? Most Q3s fit one of these reasons: it teaches people something, it changes how people feel, or it depends on the person.</Kapi>
          <PillAction onClick={() => setPhase("practice")}>Practise on a new Q3</PillAction>
        </Step>
      )}
      {phase === "practice" && (
        <Step title="Your turn" id="l5p">
          <p className="rounded-tile bg-well p-3 text-body font-semibold text-fg">Q3: {q3}</p>
          <p className="text-label text-fg-muted">Say your answer using all 3 steps: I think people… because… For example…</p>
          {heard && (
            <ul className="text-label text-fg-muted" data-testid="q3-checks">
              <li>{heard.think ? "✓" : "○"} I think people…</li>
              <li>{heard.because ? "✓" : "○"} because…</li>
              <li>{heard.example ? "✓" : "○"} For example…</li>
            </ul>
          )}
          {!ok ? (
            <div className="flex flex-wrap gap-2">
              {speech.supported ? (
                speech.listening ? <PillAction icon="stop" onClick={speech.stop}>Stop and check</PillAction> : <PillAction icon="mic" onClick={() => speech.start(check)}>Say it</PillAction>
              ) : (
                <PillAction icon="check" onClick={() => pass("tap")}>I said it</PillAction>
              )}
              {speech.supported && !speech.listening && (
                <button type="button" className="min-h-11 px-1 text-label text-fg-muted underline" onClick={() => pass("tap")}>Tap to confirm</button>
              )}
            </div>
          ) : (
            <>
              <Kapi>That is Q3 answered. It lifts your topic cap from band 3 to band 4.</Kapi>
              <PillAction onClick={ctx.finish}>Continue</PillAction>
            </>
          )}
        </Step>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Lesson 6: practice ladder */

const TIER_LABEL = { easy: "Easy: slot words only", normal: "Normal: slot words + the Q1 sentence", hard: "Hard: add 2–3 bridge sentences" } as const;

/** Cards of the plan: short plan = 1 card per tier (the first of each), full = all 7. */
export function plannedCards(plan: "short" | "full"): CardFit[] {
  if (plan === "full") return [...CARDS];
  return (["easy", "normal", "hard"] as const).map((t) => CARDS.find((c) => c.tier === t)!);
}

export function Lesson6({ ctx }: { ctx: LessonCtx }) {
  const [open, setOpen] = useState<string | null>(null);
  const cards = plannedCards(ctx.plan);
  const allDone = cards.every((c) => ctx.progress.practised[c.taskId]);
  const card = cards.find((c) => c.taskId === open);
  return (
    <div className="space-y-4" data-testid="lesson-6">
      {!card && (
        <>
          <Step title="Practice ladder" id="l6">
            <Kapi>Now the cards. Start easy, then go up. This is practice, not a scored attempt, so it costs nothing and there is no failed score.</Kapi>
            <Kapi>First, look at your whole answer. It is always one tap away from the tracker.</Kapi>
            <div className="flex gap-2">
              {(["short", "full"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={ctx.plan === p}
                  onClick={() => ctx.setPlan(p)}
                  className={cx("min-h-11 rounded-full px-4 text-body focus-visible:outline-2 focus-visible:outline-accent", ctx.plan === p ? "bg-primary text-on-primary" : "bg-well text-fg")}
                >
                  {p === "short" ? "1-day plan: 3 cards" : "All 7 cards"}
                </button>
              ))}
            </div>
            <ul className="divide-y divide-line">
              {cards.map((c) => (
                <li key={c.taskId}>
                  <button type="button" onClick={() => setOpen(c.taskId)} className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-accent">
                    <span className={cx("inline-flex size-6 items-center justify-center rounded-full text-caption font-semibold", ctx.progress.practised[c.taskId] ? "bg-success-soft text-fg" : "bg-well text-fg-muted")}>
                      {ctx.progress.practised[c.taskId] ? "✓" : ""}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-body font-semibold text-fg">{ctx.tasks[c.taskId]?.title ?? c.title}</span>
                      <span className="block text-label text-fg-muted">{TIER_LABEL[c.tier]}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <PillAction disabled={!allDone && !cards.some((c) => ctx.progress.practised[c.taskId])} onClick={ctx.finish}>
              {allDone ? "Done: continue" : "Continue with what I have"}
            </PillAction>
          </Step>
        </>
      )}
      {card && <CardPractice key={card.taskId} card={card} ctx={ctx} onBack={() => setOpen(null)} />}
    </div>
  );
}

function CardPractice({ card, ctx, onBack }: { card: CardFit; ctx: LessonCtx; onBack: () => void }) {
  const stats = useLessonStats();
  const task = ctx.tasks[card.taskId];
  const [set, setSet] = useState<SetId>(card.set);
  const [hq, setHq] = useState<1 | 2 | 3 | null>(null);
  const [triedFirst, setTriedFirst] = useState(card.tier !== "hard");
  const [phase, setPhase] = useState<"setup" | "run" | "done">("setup");
  const needed = Object.keys(
    Object.fromEntries(buildAnswer(card, set, {}).start.concat(buildAnswer(card, set, {}).end, buildAnswer(card, set, {}).middle2).flatMap((s) => s.segments.filter((g) => g.kind === "detail").map((g) => [g.kind === "detail" ? g.key : "", 1] as const))),
  ).filter(Boolean);
  const answer = buildAnswer(card, set, ctx.progress.details);
  const ready = needed.every((k) => ctx.progress.details[k]?.trim());
  return (
    <div className="space-y-4" data-testid="card-practice">
      <Card className="space-y-2">
        <button type="button" onClick={onBack} className="min-h-11 text-label text-fg-muted underline">← All cards</button>
        <h2 className="text-title font-medium text-fg">{task?.title ?? card.title}</h2>
        <ol className="space-y-1" aria-label="The card’s questions (pinned)">
          {(task?.prompts ?? []).map((p, i) => (
            <li key={p}>
              <button type="button" onClick={() => setHq((h) => (h === i + 1 ? null : ((i + 1) as 1 | 2 | 3)))} aria-pressed={hq === i + 1} className={cx("w-full rounded-tile px-2 py-1.5 text-left text-label focus-visible:outline-2 focus-visible:outline-accent", hq === i + 1 ? "bg-brand-soft text-brand" : "text-fg-muted")}>
                <span className="mr-1.5 font-semibold">Q{i + 1}</span>
                {p}
              </button>
            </li>
          ))}
        </ol>
      </Card>

      {phase === "setup" && (
        <Step title={TIER_LABEL[card.tier]} id="setup">
          {card.tier === "hard" && !triedFirst && (
            <>
              <Kapi>This card does not fit the story easily. Try it first: how would you change your answer? Say it out loud for 20 seconds, then tap below.</Kapi>
              <PillAction onClick={() => setTriedFirst(true)}>I tried. Show me the fix</PillAction>
            </>
          )}
          {triedFirst && (
            <>
              {card.tier === "hard" && <Kapi>The fix is small: add 2–3 sentences, do not rewrite the story. The new sentences are in your answer below.</Kapi>}
              <div className="flex gap-2">
                {(["happy", "bad"] as SetId[]).map((s) => (
                  <button key={s} type="button" aria-pressed={set === s} onClick={() => setSet(s)} className={cx("min-h-11 rounded-full px-4 text-body focus-visible:outline-2 focus-visible:outline-accent", set === s ? "bg-brand-soft font-semibold text-brand" : "bg-well text-fg")}>
                    {s === "happy" ? "Story ends well" : "Story ends badly"}
                  </button>
                ))}
              </div>
              {card.tier !== "easy" && needed.length > 0 && <DetailsForm keys={needed} details={ctx.progress.details} onChange={ctx.setDetail} />}
              <FullAnswer answer={answer} highlightQ={hq} />
              <PillAction disabled={!ready} onClick={() => setPhase("run")}>Start my 2 minutes</PillAction>
            </>
          )}
        </Step>
      )}
      {phase === "run" && (
        <TimedRun
          answer={answer}
          card={card}
          onDone={(ms, usedExit) => {
            const s = { lesson: "6", chunk: usedExit ? `card-${card.tier}-exit` : `card-${card.tier}`, round: 1, peeks: 0, retries: 0, ms, matchPct: null, method: "tap" as const, card: card.taskId };
            logRound(s);
            stats.add(s);
            ctx.markPractised(card.taskId);
            setPhase("done");
          }}
        />
      )}
      {phase === "done" && (
        <Step title="Card done" id="done">
          <Kapi>Good. That was practice, with no score. Pick the next card.</Kapi>
          <PillAction onClick={onBack}>Back to the cards</PillAction>
        </Step>
      )}
    </div>
  );
}

/** A visible 2-minute timer. At ~1:30 still in the story: the emergency exit sentence. */
function TimedRun({ answer, card, onDone }: { answer: ReturnType<typeof buildAnswer>; card: CardFit; onDone: (ms: number, usedExit: boolean) => void }) {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(true);
  const [usedExit, setUsedExit] = useState(false);
  const t0 = useRef(0);
  useEffect(() => {
    t0.current = nowMs();
    const id = window.setInterval(() => setElapsed(Math.floor((nowMs() - t0.current) / 1000)), 250);
    return () => window.clearInterval(id);
  }, []);
  const exitNow = elapsed >= STORY_SECONDS;
  return (
    <Step title="Say your answer" id="run">
      <p className="text-center font-mono text-title text-fg" role="timer" aria-label="Time spoken" data-testid="run-timer">{formatClock(Math.min(elapsed, 120))} / 2:00</p>
      <TimerBar covered={Math.min(elapsed, 120)} label="Time used" />
      {exitNow && (
        <div className="rounded-tile bg-brand-soft p-3" role="alert" data-testid="emergency-exit">
          <p className="text-label font-semibold text-brand">1:30. Still in the story? Jump to the emergency exit, then go to Q3:</p>
          <AnswerText sentences={[answer.emergency]} />
          <PillAction className="mt-2" variant="quiet" onClick={() => setUsedExit(true)}>{usedExit ? "Exit used" : "I used the exit"}</PillAction>
        </div>
      )}
      <p className="text-label text-fg-muted">Say it from memory. Open the text only if you are stuck.</p>
      <details className="rounded-tile bg-well p-3">
        <summary className="min-h-11 cursor-pointer text-label font-semibold text-fg">Peek at the answer</summary>
        <div className="mt-2">
          <FullAnswer answer={answer} />
        </div>
      </details>
      <PillAction
        disabled={!running}
        onClick={() => {
          setRunning(false);
          onDone(nowMs() - t0.current, usedExit);
        }}
      >
        I finished
      </PillAction>
      <p className="text-caption text-fg-muted">{card.title}: practice only, no score.</p>
    </Step>
  );
}

/* ------------------------------------------------------------------ Lesson 7: exam-day rules */

interface Rule {
  id: string;
  when: string;
  doThis: string;
  words?: string;
  consequence?: string;
  /** Quick practice: say the exact words ("say") or use the Q3 frame ("frame"). Absent: nothing to say aloud. */
  tryIt?: "say" | "frame";
}

export const RULES: readonly Rule[] = [
  { id: "time", tryIt: "say", when: "Time is running out", doThis: "Jump to the emergency exit, then Q3.", words: "In the end, I got my result, and it was the happiest day of my life.", consequence: "A missed question lowers Part 2’s maximum from band 4 to 3: 1 raw point, about 2–3 points on the final 0–75 score." },
  { id: "fit", tryIt: "say", when: "The card does not fit", doThis: "Add 2–3 bridge sentences. Do not rewrite the story.", words: "My friends and I decided to prepare together, and my role was to check our speaking." },
  { id: "forgot", when: "You forgot a sentence", doThis: "Skip to the next cue word. Never restart.", consequence: "Starting again eats your time, and long silences and repeated self-corrections lower fluency." },
  { id: "blank", tryIt: "say", when: "Your mind goes blank", doThis: "Say the intro, then the next cue.", words: "I have had many happy days, but this one is special for me." },
  { id: "q3", tryIt: "frame", when: "Question 3", doThis: "Use the frame. Never only retell the story.", words: "I think people… because… For example, …", consequence: "If Q3 is only answered with the story, the question counts as missing: the maximum drops from band 4 to 3 (about 2–3 points on the final 0–75 score)." },
  { id: "slip", when: "You make a grammar slip", doThis: "Keep going.", consequence: "Stopping to correct yourself again and again lowers fluency and takes your time." },
  { id: "prep", when: "The preparation minute", doThis: "Note the Q1 details and your Q3 opinion.", words: "Q1: when, where, who. Q3: my opinion and one example." },
  { id: "early", when: "You finish early", doThis: "Add one more example to Q3.", words: "For example, …" },
];

export function Lesson7({ ctx }: { ctx: LessonCtx }) {
  const stats = useLessonStats();
  const speech = useSpeechCheck();
  const [open, setOpen] = useState<string | null>(null);
  const [cheat, setCheat] = useState(false);
  const t0 = useRef(0);
  const [note, setNote] = useState<string | null>(null);
  const rule = RULES.find((r) => r.id === open);
  return (
    <div className="space-y-4" data-testid="lesson-7">
      <Step title="Exam-day rules" id="l7">
        <Kapi>If this happens, do this. Tap a rule to see the exact words, hear them, and try them.</Kapi>
        <ul className="divide-y divide-line">
          {RULES.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => {
                  setOpen(r.id === open ? null : r.id);
                  setNote(null);
                  t0.current = nowMs();
                }}
                aria-expanded={r.id === open}
                className="flex min-h-14 w-full flex-col justify-center py-2 text-left focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="text-body font-semibold text-fg">{r.when}</span>
                <span className="text-label text-fg-muted">{r.doThis}</span>
              </button>
              {rule?.id === r.id && (
                <div className="mb-3 space-y-2 rounded-tile bg-well p-3" data-testid="rule-sheet">
                  {r.words && <p className="text-body text-fg">Say: “{r.words}”</p>}
                  {r.consequence && <p className="text-label text-fg-muted">{r.consequence} Here is the fix: {r.doThis}</p>}
                  <div className="flex flex-wrap gap-2">
                    {r.words && <PillAction variant="light" icon="play" onClick={() => speak(r.words!.replace(/…/g, ""))}>Listen</PillAction>}
                    {r.tryIt && speech.supported && !speech.listening && (
                      <PillAction variant="light" icon="mic" onClick={() => speech.start((heard) => {
                          const ok = r.tryIt === "frame" ? q3FrameCheck(heard).all : matchShare(r.words!.replace(/…/g, ""), heard) >= PASS_SHARE;
                          setNote(ok ? "Good. That is how you say it." : "Not quite yet. Listen once more, then try again.");
                          const s = { lesson: "7", chunk: `rule-${r.id}`, round: 1, peeks: 0, retries: ok ? 0 : 1, ms: nowMs() - t0.current, matchPct: null, method: "speech" as const, card: CARDS[0].taskId };
                          logRound(s);
                          stats.add(s);
                        })}>Try it</PillAction>
                    )}
                    {speech.listening && <PillAction icon="stop" onClick={speech.stop}>Stop</PillAction>}
                  </div>
                  {note && <p role="status" className="text-label text-fg">{note}</p>}
                </div>
              )}
            </li>
          ))}
        </ul>
        <PillAction variant="quiet" onClick={() => setCheat((c) => !c)}>{cheat ? "Hide the cheat sheet" : "Cheat sheet"}</PillAction>
        {cheat && (
          <ul className="space-y-1 rounded-tile bg-well p-3 text-label text-fg" data-testid="cheat-sheet">
            {RULES.map((r) => (
              <li key={r.id}><span className="font-semibold">{r.when}:</span> {r.doThis}</li>
            ))}
          </ul>
        )}
        <PillAction onClick={ctx.finish}>Continue</PillAction>
      </Step>
    </div>
  );
}

/* ------------------------------------------------------------------ Lesson 8: retest */

export function Lesson8({ ctx }: { ctx: LessonCtx }) {
  // A new Part 2 card: the first one not yet practised in the ladder, else the first card.
  const next = CARDS.find((c) => !ctx.progress.practised[c.taskId]) ?? CARDS[0];
  const title = ctx.tasks[next.taskId]?.title ?? next.title;
  return (
    <div className="space-y-4" data-testid="lesson-8">
      <Step title="Retest" id="l8">
        <Kapi>Time to see what changed. You get a new Part 2 card, and it is scored like your first one. Then you see your first and second results side by side.</Kapi>
        <p className="rounded-tile bg-well p-3 text-body text-fg">Your new card: <span className="font-semibold">{title}</span></p>
        <Kapi>Use your answer, adapt it to the card, and keep an eye on the clock. We do not promise a score. We show you the change.</Kapi>
        <PillButton href={practiceHref(next.taskId)}>Start the retest</PillButton>
      </Step>
    </div>
  );
}
