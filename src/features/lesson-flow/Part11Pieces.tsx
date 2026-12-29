"use client";

import { StopButton } from "./StopButton";
import { useEffect, useRef, useState } from "react";
import { Card, Icon, PillAction, ProgressBar, cx } from "@/components/ds";
import type { Item } from "@/content/lesson-flow";
import {
  BUILD_EXTRA,
  BUILD_ORDER,
  BUILD_SENTENCES,
  FORMULA,
  HOW_TO_FIND,
  MISSING_SET_1,
  MISSING_SET_2,
  decodeQuiz,
  decodeTake11,
  encodeQuiz,
  encodeTake11,
  recallText,
  strongCount,
  structureOf,
  threeHeard,
  type Facts,
  type FormulaPart,
  type StructureNo,
} from "@/content/lesson-flow/part1-1-pieces";
import { heardPhrase } from "@/domain/part2/speech-match";
import { formatClock } from "@/domain/part2/answer";
import { PLACEHOLDER_COPY } from "@/content/lesson-flow/placeholder-copy";
import { useSpeechCheck } from "@/features/part2/speech";
import { Banner, Clock, Rounds, TakeStatus, Row, TimeBar, Tick, useTake, type Take } from "./Part12Pieces";
import { loadFacts, saveFacts } from "./own-facts";
import { HelpNotice, NetworkStop, SpeakButton } from "./LessonHelp";
import { SelfCheckConfirm, SelfCheckIntro } from "./SelfCheck";
import { BuildAnswer, Compare6, Hidden4, Rules11, Set6, Take4 } from "./Part11Answers";

/*
 * Part 1.1 lessons (questions 1–3): the pieces of lessons 2 and 3, in the same design language as Part 1.2 (white cards on the
 * grey page, soft green behind right answers, a thin amber line beside a problem, never red). Every check is free and runs in
 * this browser; where it cannot listen, the student ticks the same rows. Timers start only on a tap. The voice is the browser's.
 */

/** 1-savol · 2-savol · 3-savol for the answer map under the top bar (no times, sentence case: item 30). */
export const PART11_MAP_PARTS = [
  { name: "1-savol" },
  { name: "2-savol" },
  { name: "3-savol" },
] as const;

type Part11Item = Extract<Item, { kind: "p11" }>;

/** The first screen of lesson 4b needs the student's kept words, which only the browser has: shown right after mount. */
function AfterMount({ children }: { children: React.ReactNode }) {
  const [on, setOn] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the server render cannot know this browser's words
  useEffect(() => setOn(true), []);
  return on ? <>{children}</> : null;
}
const clean = (text: string) => text.replace(/[{}]/g, "");

export function Part11View({ item, onDone, onReset, saved, answers, finished }: { item: Part11Item; onDone: (result: string) => void; onReset: () => void; saved?: string; answers: Record<string, string>; finished?: Record<string, Record<string, string>> }) {
  const p = item.piece;
  switch (p.type) {
    case "baseline":
      return <Baseline watch={p.watch} saved={saved} onDone={onDone} />;
    case "tagged":
      return <Tagged question={p.question} sentences={p.sentences} />;
    case "quiz":
      return <Quiz saved={saved} onDone={onDone} />;
    case "build":
      return <Build saved={saved} onDone={onDone} />;
    case "say":
      return <Say watch={p.watch} sentences={p.sentences} saved={saved} onDone={onDone} onReset={onReset} />;
    case "structure":
      return <StructureCard n={p.n} />;
    case "own":
      return <Own n={p.n} saved={saved} onDone={onDone} />;
    case "recall":
      return <Rounds text={recallText(loadFacts())} rounds={p.rounds} stop={p.stop} saved={saved} onDone={onDone} />;
    case "build4":
      return (
        <AfterMount>
          <BuildAnswer q={p.q} saved={saved} onDone={onDone} onReset={onReset} />
        </AfterMount>
      );
    case "take4":
      return <Take4 q={p.q} round={p.round} saved={saved} onDone={onDone} onReset={onReset} />;
    case "hidden":
      return <Hidden4 part={p.part} saved={saved} onDone={onDone} />;
    case "set6":
      return <Set6 set={p.set} simple={p.simple} saved={saved} onDone={onDone} />;
    case "compare6":
      return <Compare6 answers={answers} finished={finished} />;
    case "rules11":
      return <Rules11 />;
  }
}

/* ───────────────────────── 2.1 and 2.4 · one timed answer ───────────────────────── */

/** 5 s of preparation (a countdown), then 30 s of speaking with the 0:20 banner: the clock part of a take. */
function TakeClock({ phase, t, onStop }: { phase: string; t: number; onStop: () => void }) {
  return (
    <>
      {phase === "prep" && (
        <div className="mt-3">
          <TakeStatus phase="prep" />
          <Clock label="Tayyorlanish" elapsed={5 - t} total={5} />
          <ProgressBar value={t / 5} label="Tayyorlanish vaqti" className="mt-2" />
        </div>
      )}
      {phase === "speak" && (
        <div className="mt-3">
          <div className="min-h-8">{t >= 20 && <Banner text="0:20 → Tugating" />}</div>
          <TakeStatus phase="speak" />
          <Clock label="Javobingiz" elapsed={t} total={30} />
          <TimeBar elapsed={t} total={30} marks={[20]} />
          <StopButton size="lg" variant="light" className="mt-3 w-full" onStop={onStop} testId="p11-take-stop" />
        </div>
      )}
    </>
  );
}

const firstHeard = (take: Take, watch: string[]) => watch.some((w) => (take.heard.at[w] ?? Infinity) <= 5);

function Baseline({ watch, saved, onDone }: { watch: string[]; saved?: string; onDone: (result: string) => void }) {
  const [done, setDone] = useState(!!saved);
  const [playback, setPlayback] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const take = useTake({
    prep: 5,
    speak: 30,
    watch,
    onEnd: (t) => {
      setPlayback(t.playback);
      setDone(true);
      // Saved next to the lesson progress, not shown: no judgment before teaching.
      onDone(encodeTake11({ seconds: t.seconds, first: t.checked && firstHeard(t, watch), strong: t.checked ? strongCount(t.heard.text) : 0, three: false, heard: t.checked }));
    },
  });
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-baseline" data-phase={done ? "saved" : take.phase}>
      {!done && take.phase === "idle" && (
        <PillAction size="lg" icon="mic" className="w-full" onClick={take.start} testId="p11-start">
          Tayyorlanishni boshlash
        </PillAction>
      )}
      {!done && <TakeClock phase={take.phase} t={take.elapsed} onStop={() => void take.stop()} />}
      {done && (
        <Card className="space-y-2 !p-4" data-testid="p11-saved">
          <p className="text-body">Saqlandi. Oxirgi darsda solishtiramiz.</p>
          {playback && (
            <PillAction size="md" variant="light" icon="play" onClick={() => setListening((v) => !v)} testId="p11-playback">
              Yozuvimni tinglash
            </PillAction>
          )}
          {playback && listening && <audio controls autoPlay src={playback} className="mt-2 w-full" />}
        </Card>
      )}
    </div>
  );
}

function Say({ watch, sentences, saved, onDone, onReset }: { watch: string[]; sentences: string[]; saved?: string; onDone: (result: string) => void; onReset: () => void }) {
  const [result, setResult] = useState(() => decodeTake11(saved));
  const [self, setSelf] = useState<{ first: boolean; three: boolean; seconds: number } | null>(null);
  const [playback, setPlayback] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  // The peeks of this take (P1.1-U12), kept in the result like every other peek.
  const peekCount = useRef(0);
  const finish = (r: { seconds: number; first: boolean; three: boolean; strong: number; heard: boolean }) => {
    const encoded = encodeTake11({ ...r, peeks: peekCount.current });
    setResult(decodeTake11(encoded));
    onDone(encoded);
  };
  const take = useTake({
    prep: 5,
    speak: 30,
    watch,
    onEnd: (t) => {
      setPlayback(t.playback);
      if (t.checked) finish({ seconds: t.seconds, first: firstHeard(t, watch), three: threeHeard(t.heard.text, sentences), strong: strongCount(t.heard.text), heard: true });
      else setSelf({ first: false, three: false, seconds: t.seconds });
    },
  });
  const again = () => {
    setResult(null);
    setSelf(null);
    setPlayback(null);
    setListening(false);
    peekCount.current = 0;
    take.reset();
    onReset();
  };
  const busy = !result && !self;
  // P1.1-U12: the answer is said from memory, the formula the only cue: three labelled empty slots and a 3-second peek.
  const [peeking, setPeeking] = useState(false);
  const peek = () => {
    peekCount.current += 1;
    setPeeking(true);
    window.setTimeout(() => setPeeking(false), 3000);
  };
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-say" data-phase={result ? "result" : self ? "selfcheck" : take.phase}>
      {busy && (
        <div className="space-y-1.5" data-testid="p11-cue">
          <ol className="space-y-1.5" aria-label="Formula">
            {FORMULA.map((part, i) => (
              <li key={part} className="flex items-start gap-2 rounded-tile bg-well px-3 py-2 text-body" data-testid={`p11-cue-${i + 1}`}>
                <span className="font-semibold">{i + 1}</span>
                <span className="min-w-0">
                  <span lang="uz" className="block text-caption font-medium text-fg-muted">{part}</span>
                  {peeking ? <span lang="en" data-testid={`p11-cue-text-${i + 1}`}>{sentences[i]}</span> : <span aria-hidden="true" className="mt-1 block h-5 border-b border-dashed border-fg-subtle" />}
                </span>
              </li>
            ))}
          </ol>
          <PillAction size="sm" variant="light" icon="eyeOff" onClick={peek} disabled={peeking} testId="p11-peek">
            Ko’rish
          </PillAction>
        </div>
      )}
      {busy && take.phase === "idle" && (
        <PillAction size="lg" icon="mic" className="w-full" onClick={take.start} testId="p11-start">
          Tayyorlanishni boshlash
        </PillAction>
      )}
      {busy && <TakeClock phase={take.phase} t={take.elapsed} onStop={() => void take.stop()} />}
      {self && !result && (
        <Card className="space-y-1 !p-4" data-testid="p11-selfcheck">
          <SelfCheckIntro />
          <Tick checked={self.first} onChange={(v) => setSelf({ ...self, first: v })} testId="p11-tick-first">
            Birinchi gapingiz savolga javob berdimi?
          </Tick>
          <Tick checked={self.three} onChange={(v) => setSelf({ ...self, three: v })} testId="p11-tick-three">
            3 ta gap
          </Tick>
          <SelfCheckConfirm testId="p11-selfcheck-confirm" onClick={() => finish({ seconds: self.seconds, first: self.first, three: self.three, strong: 0, heard: false })} />
        </Card>
      )}
      {result && (
        <>
          <Card className="space-y-1.5 !p-4" data-testid="p11-result">
            <Row ok={result.first} testId="p11-row-first">Birinchi gapda javob</Row>
            <Row ok={result.three} testId="p11-row-three">3 ta gap</Row>
            <p className="flex items-center gap-2 px-2 pt-1 text-label text-fg-muted" data-testid="p11-row-time">
              <Icon name="clock" size={16} /> Vaqt: {formatClock(Math.round(result.seconds))} / 0:30
            </p>
          </Card>
          <div className="flex flex-wrap gap-2">
            {playback && (
              <PillAction size="md" variant="light" icon="play" onClick={() => setListening((v) => !v)} testId="p11-playback">
                Yozuvimni tinglash
              </PillAction>
            )}
            <PillAction size="md" variant="light" icon="retry" onClick={again} testId="p11-again">
              Qayta urinish
            </PillAction>
          </div>
          {playback && listening && <audio controls autoPlay src={playback} className="w-full" />}
        </>
      )}
    </div>
  );
}

/* ───────────────────────── 2.2 · the formula on an example ───────────────────────── */

function Tagged({ question, sentences }: { question: string; sentences: readonly string[] }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p11-tagged">
      <p lang="en" className="text-lead font-semibold">
        “{question}”
      </p>
      {/* 29 Dec (approved drawing): each sentence carries its part's name in a grey chip, so the formula is visible in it. */}
      <ol className="mt-2 space-y-2.5" lang="en">
        {sentences.map((text, i) => (
          <li key={text} className="flex flex-col items-start gap-1 text-body" data-testid={`p11-tagged-${i + 1}`}>
            <span lang="uz" className="rounded-full bg-well px-2 py-0.5 text-caption font-semibold text-fg-muted">
              {i + 1} · {FORMULA[i]}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ol>
      <div className="mt-3">
        <SpeakButton size="sm" variant="light" text={sentences.join(" ")} rate={0.9} testId="p11-tagged-listen">
          Namunani tinglash
        </SpeakButton>
      </div>
    </Card>
  );
}

/* ───────────────────────── 2.3 · what's missing ───────────────────────── */

/** The answer's sentences with `null` where the missing part belongs (the formula's order: Javob · Sabab · Misol). */
function answerLines(item: { answer: string; missing: FormulaPart }): Array<string | null> {
  const sentences = item.answer.match(/[^.!?]+[.!?]+/g)?.map((x) => x.trim()) ?? [item.answer];
  const at = FORMULA.indexOf(item.missing);
  return [...sentences.slice(0, at), null, ...sentences.slice(at)];
}

function Quiz({ saved, onDone }: { saved?: string; onDone: (result: string) => void }) {
  const stored = decodeQuiz(saved);
  const [set, setSet] = useState<1 | 2>(stored?.set2 !== undefined ? 2 : 1);
  const [index, setIndex] = useState(0);
  const [pick, setPick] = useState<FormulaPart | null>(null);
  const [rights, setRights] = useState(0);
  // Which of the set's questions were answered right (for the end screen; unknown after a reload).
  const [marks, setMarks] = useState<boolean[]>([]);
  const [first, setFirst] = useState(stored?.set1 ?? 0);
  const [summary, setSummary] = useState<number | null>(stored ? (stored.set2 ?? stored.set1) : null);
  const [howTo, setHowTo] = useState(false);
  const items = set === 1 ? MISSING_SET_1 : MISSING_SET_2;
  const item = items[index];
  const right = pick === item.missing;

  const choose = (part: FormulaPart) => {
    if (pick) return;
    setPick(part);
    setMarks((m) => [...m.slice(0, index), part === item.missing]);
    if (part === item.missing) setRights((n) => n + 1);
  };
  const next = () => {
    if (index + 1 < items.length) {
      setIndex(index + 1);
      setPick(null);
      return;
    }
    const total = rights;
    setPick(null);
    setSummary(total);
    if (set === 1 && total <= 1) {
      // 1 or 0 right: how to find the missing part, then a second set (never a third).
      setFirst(total);
      setHowTo(true);
    } else onDone(set === 1 ? encodeQuiz(total) : encodeQuiz(first, total));
  };
  const startSecond = () => {
    setSet(2);
    setIndex(0);
    setRights(0);
    setMarks([]);
    setSummary(null);
    setHowTo(false);
  };

  if (summary !== null) {
    return (
      <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-quiz" data-phase={howTo ? "how-to" : "done"}>
        <p className="px-1 text-body font-semibold" data-testid="p11-quiz-score">
          {summary} / 3 to’g’ri
        </p>
        {/* Rule 4: a finished quiz keeps its content: each question, its answer and which part was missing. */}
        {items.map((it, i) => (
          <Card key={it.question} className="space-y-1.5 !p-4 sm:!p-4" data-testid={`p11-quiz-review-${i}`}>
            <p lang="en" className="text-body font-semibold">
              “{it.question}”
            </p>
            <p lang="en" className="text-body">
              {it.answer}
            </p>
            {marks[i] !== undefined ? <Row ok={marks[i]}>{it.line}</Row> : <p className="px-2 text-label text-fg-muted">{it.line}</p>}
          </Card>
        ))}
        {howTo && (
          <>
            <Card className="!p-4 sm:!p-4" data-testid="p11-how-to">
              <p className="text-body font-semibold">Qanday topaman?</p>
              <ul className="mt-1 space-y-1 text-body">
                {HOW_TO_FIND.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </Card>
            <PillAction size="lg" className="w-full" onClick={startSecond} testId="p11-quiz-second">
              Keyingisi
            </PillAction>
          </>
        )}
      </div>
    );
  }
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-quiz" data-phase="question" data-set={set}>
      {/* 29 Dec (Umid: "tushunarsiz"): the task is the heading, not a grey line under the question; the answer sits in its own
          well, so the question and the answer don't read as one block. */}
      <p className="px-1 text-label font-semibold text-fg-muted" data-testid="p11-quiz-header">
        {index + 1}-misol / 3
      </p>
      <p className="px-1 text-lead font-semibold" data-testid="p11-quiz-task">
        {PLACEHOLDER_COPY.missingTask}
      </p>
      <Card className="!p-4 sm:!p-4">
        <p className="text-caption text-fg-muted">Savol</p>
        <p lang="en" className="text-body font-semibold">
          “{item.question}”
        </p>
        <p className="mt-3 text-caption text-fg-muted">Javob</p>
        {/* P1.1-U1: the missing part is a visible dashed gap in its place; after a pick it holds the pick (✓ on a neutral fill when right). */}
        <ol className="mt-1 space-y-1.5 rounded-lg bg-well p-2" lang="en" data-testid="p11-quiz-answer">
          {answerLines(item).map((line, i) =>
            line === null ? (
              <li
                key={i}
                data-testid="p11-quiz-gap"
                data-state={pick ? (right ? "right" : "wrong") : "empty"}
                className={cx(
                  "flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-body",
                  pick ? (right ? "bg-well font-medium" : "border border-mark bg-card text-fg-muted") : "border border-dashed border-fg-subtle text-fg-muted",
                )}
              >
                {pick ? (
                  <>
                    {right && <Icon name="check" size={14} className="shrink-0" />}
                    <span lang="uz">{pick}</span>
                  </>
                ) : (
                  "[ ? ]"
                )}
              </li>
            ) : (
              <li key={i} className="text-body">
                {line}
              </li>
            ),
          )}
        </ol>
      </Card>
      {/* The formula the student met one screen ago, so the options read as its three parts, not three new words. */}
      <p className="px-1 text-label text-fg-muted" data-testid="p11-quiz-formula">
        Formula: {FORMULA.join(" → ")}
      </p>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label="Javob variantlari">
        {FORMULA.map((part) => (
          <button
            key={part}
            type="button"
            role="radio"
            aria-checked={pick === part}
            disabled={!!pick}
            onClick={() => choose(part)}
            data-testid={`p11-quiz-${part.toLowerCase()}`}
            className={cx(
              "flex w-full items-center gap-3 rounded-tile border border-line bg-card px-4 py-3 text-left text-lead font-medium hover:bg-well disabled:cursor-default",
              pick === part && (part === item.missing ? "border-accent bg-accent-soft" : "border-mark"),
            )}
          >
            <span aria-hidden="true" className={cx("flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors", pick === part ? "border-accent" : "border-fg-subtle")}>
              {pick === part && <span className="check-pop size-2.5 rounded-full bg-accent" />}
            </span>
            {part}
          </button>
        ))}
      </div>
      {pick && (
        <>
          <Row ok={right} testId="p11-quiz-line">
            {right ? `To’g’ri! ${item.line}` : item.line}
          </Row>
          <PillAction size="lg" className="w-full" onClick={next} testId="p11-quiz-next">
            Keyingisi
          </PillAction>
        </>
      )}
    </div>
  );
}

/* ───────────────────────── 2.4 · build it ───────────────────────── */

function Build({ saved, onDone }: { saved?: string; onDone: (result: string) => void }) {
  const [placed, setPlaced] = useState(saved ? 3 : 0);
  // 29 Dec (Umid: a wrong pick was unclear, its note sat far below): the feedback is on the sentence that was tapped,
  // red with a cross, and the slot to fill next is outlined, so the student sees what went wrong and where to go on.
  const [miss, setMiss] = useState<{ index: number; note: string; n: number } | null>(null);
  const [faded, setFaded] = useState(false);
  const all = [...BUILD_SENTENCES, BUILD_EXTRA];
  const tap = (index: number) => {
    if (index === 3) {
      setFaded(true);
      setMiss((m) => ({ index, note: "Bu umumiy gap, sizning javobingiz emas.", n: (m?.n ?? 0) + 1 }));
    } else if (index === placed) {
      setMiss(null);
      setPlaced(placed + 1);
      if (placed + 1 === 3) onDone("ok");
    } else setMiss((m) => ({ index, note: `Avval ${placed + 1}-qism: ${FORMULA[placed]}.`, n: (m?.n ?? 0) + 1 }));
  };
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-build" data-placed={placed}>
      <ol className="space-y-1.5" lang="en" aria-label="Javob">
        {FORMULA.map((part, i) => (
          // Placed: a light fill and its part's name. Next to fill: an accent dashed outline. Later: plain grey.
          <li
            key={part}
            className={cx(
              "flex items-start gap-2 rounded-tile px-3 py-2 text-body",
              i < placed ? "border border-line bg-card" : i === placed ? "border-2 border-dashed border-accent bg-card text-fg" : "bg-well text-fg-muted",
            )}
            data-testid={`p11-slot-${i + 1}`}
            data-state={i < placed ? "done" : i === placed ? "next" : "later"}
          >
            <span className="font-semibold">{i + 1}</span>
            <span className="min-w-0">
              {i < placed && <span lang="uz" className="block text-caption font-medium text-fg-muted" data-testid={`p11-slot-label-${i + 1}`}>{part}</span>}
              {i < placed ? all[i] : <span lang="uz" className={cx(i === placed && "font-semibold")}>{part}</span>}
            </span>
          </li>
        ))}
      </ol>
      {placed < 3 && (
        <div className="flex flex-col gap-2" lang="en">
          <p lang="uz" className="px-1 pt-1 text-label text-fg-muted">
            {placed + 1}-qism uchun gapni tanlang: {/* DRAFT (Umid to rewrite) */}
          </p>
          {BUILD_ORDER.filter((i) => i === 3 || i >= placed).map((i) => {
            const wrong = miss?.index === i || (i === 3 && faded);
            return (
              <button
                key={i === miss?.index ? `${i}-${miss.n}` : i}
                type="button"
                onClick={() => tap(i)}
                disabled={i === 3 && faded}
                data-testid={`p11-chip-${i + 1}`}
                data-state={wrong ? "wrong" : "idle"}
                className={cx(
                  "w-full rounded-tile border px-4 py-3 text-left text-body",
                  wrong ? "border-mark bg-card" : "border-line bg-card hover:bg-well", // never red (design-system.css: a mistake is amber)
                  miss?.index === i && "lesson-shake",
                )}
              >
                <span className={cx(i === 3 && faded && "text-fg-muted line-through")}>{all[i]}</span>
                {miss?.index === i && (
                  <span lang="uz" role="status" className="mt-1 flex items-center gap-1.5 text-label font-medium text-fg-muted" data-testid="p11-build-note">
                    <Icon name="cross" size={14} className="shrink-0" />
                    {miss.note}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {placed === 3 && (
        // P1.1-U11: the finished state says what happened (the chips were shuffled).
        <p role="status" className="flex items-center gap-2 rounded-tile bg-well px-3 py-2 text-body" data-testid="p11-build-done">
          <Icon name="check" size={16} className="shrink-0" />
          To’g’ri! {FORMULA.join(" → ")}. Shu tartibni eslab qoling.
        </p>
      )}
    </div>
  );
}

/* ───────────────────────── 3.x · a structure, and the student's own sentence ───────────────────────── */

function StructureCard({ n }: { n: StructureNo }) {
  const s = structureOf(n);
  return (
    <Card className="lesson-pop max-w-[95%] space-y-2 !p-4 sm:!p-4" data-testid="p11-structure" data-structure={n}>
      {/* P1.1-U6: the English model sentence is the largest text on the card, left-aligned; the explanation is smaller. */}
      <div className="flex flex-col items-stretch gap-2" lang="en">
        {s.examples.map((example) => (
          <div key={example} className="flex items-start gap-2">
            <p className="min-w-0 flex-1 text-left text-lead font-semibold" data-testid="p11-example">
              {example}
            </p>
            <SpeakButton size="sm" variant="light" text={example} rate={0.85} testId="p11-say" />
          </div>
        ))}
      </div>
      {s.notes.map((line) => (
        <p key={line} className="text-label text-fg-muted">
          {line}
        </p>
      ))}
    </Card>
  );
}

/** The sentence with the facts as brand chips. */
function Marked({ text }: { text: string }) {
  return (
    <span lang="en">
      {text.split(/(\{\{[^}]*\}\})/).map((part, i) =>
        part.startsWith("{{") ? (
          <mark key={i} className={part.slice(2, -2) === "…" ? "rounded border border-dashed border-fg-subtle px-1 font-normal text-fg-muted" : "rounded bg-accent/10 px-0.5 font-semibold text-fg"}>
            {part.slice(2, -2)}
          </mark>
        ) : (
          part
        ),
      )}
    </span>
  );
}

function Own({ n, saved, onDone }: { n: StructureNo; saved?: string; onDone: (result: string) => void }) {
  const s = structureOf(n);
  const speech = useSpeechCheck();
  const [facts, setFacts] = useState<Facts>(() => (typeof window === "undefined" ? {} : loadFacts()));
  const [phase, setPhase] = useState<"idle" | "result">(saved ? "result" : "idle");
  const [heardOk, setHeardOk] = useState<boolean | null>(saved ? saved === "h" : null);
  const [tapOnly, setTapOnly] = useState(false);
  const attempts = useRef(0);
  const filled = s.fields.every((f) => facts[f.key]?.trim());
  const set = (key: string, value: string) => {
    const next = { ...facts, [key]: clean(value) };
    setFacts(next);
    saveFacts(next);
  };
  const useExample = () => {
    const next = { ...facts, ...Object.fromEntries(s.fields.map((f) => [f.key, f.example])) };
    setFacts(next);
    saveFacts(next);
  };
  const check = (heard: string) => {
    attempts.current += 1;
    if (heard.trim() === "") {
      setTapOnly(true);
      return;
    }
    const ok = s.watch.every((w) => heardPhrase(heard, w));
    setHeardOk(ok);
    if (ok) {
      setPhase("result");
      onDone("h");
    }
  };
  const noCheck = speech.ready && (!speech.supported || tapOnly);
  // STT-1: the connection dropped twice, or the phone is offline: "Qayta urinish" replaces "Aytish".
  const netKind = !speech.listening && !noCheck && (speech.error === "network" || speech.error === "offline") ? speech.error : null;
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-own" data-phase={phase} data-structure={n}>
      <Card className="space-y-3 !p-4 sm:!p-4">
        {s.fields.map((f) => (
          <label key={f.key} className="block">
            <span className="text-label font-semibold">{f.label}</span>
            <input
              type="text"
              lang="en"
              value={facts[f.key] ?? ""}
              onChange={(e) => set(f.key, e.target.value)}
              disabled={phase === "result"}
              data-testid={`p11-field-${f.key}`}
              className="mt-1 block min-h-11 w-full rounded-tile border border-line bg-card px-3 text-body"
            />
            {/* P1.1-U7: the field is empty, with a hint line under it; a grey placeholder read as a filled answer. */}
            {!facts[f.key]?.trim() && phase !== "result" && (
              <span className="mt-1 block text-label text-fg-muted" data-testid={`p11-hint-${f.key}`}>
                {PLACEHOLDER_COPY.exampleHint(f.example)}
              </span>
            )}
            {f.chips && (
              <span className="mt-1.5 flex flex-wrap gap-1.5" lang="en">
                {f.chips.map((chip) => (
                  <button key={chip} type="button" onClick={() => set(f.key, chip)} disabled={phase === "result"} className="rounded-full bg-well px-2.5 py-1 text-label hover:bg-line">
                    {chip}
                  </button>
                ))}
              </span>
            )}
          </label>
        ))}
        {phase !== "result" && (
          <PillAction size="lg" variant="outline" onClick={useExample} testId="p11-use-example">
            Misolni ishlatish
          </PillAction>
        )}
      </Card>
      <Card className="!p-4 sm:!p-4" data-testid="p11-own-sentence">
        <p className="text-lead font-semibold">
          <Marked text={s.template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => `{{${facts[key]?.trim() || "…"}}}`)} />
        </p>
      </Card>
      {phase !== "result" && (
        <div className="space-y-2">
          {netKind && (
            <NetworkStop kind={netKind} onRetry={() => speech.start(check)} onSelfCheck={() => setTapOnly(true)} testId="p11-network" />
          )}
          {noCheck && <HelpNotice>Gapni ovoz chiqarib ayting, keyin “Aytdim” ni bosing.</HelpNotice>}
          {heardOk === false && !speech.listening && (
            <Row ok={false} testId="p11-own-miss">
              {s.watch.map((w) => `“${w}”`).join(" + ")}
            </Row>
          )}
          {speech.listening && (
            <p role="status" className="flex items-center gap-2 px-1 text-label font-medium">
              <span className="size-2 animate-pulse rounded-full bg-mark" aria-hidden="true" />
              Yozilmoqda… Tugatgach “To’xtatish” ni bosing.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {noCheck ? (
              <PillAction icon="check" disabled={!filled} onClick={() => { setPhase("result"); onDone("t"); }} testId="p11-own-tap">
                Aytdim
              </PillAction>
            ) : speech.listening ? (
              <StopButton onStop={speech.stop} testId="p11-own-stop" />
            ) : netKind ? null : (
              <PillAction icon="mic" disabled={!filled || !speech.ready} onClick={() => speech.start(check)} testId="p11-own-say">
                Aytish
              </PillAction>
            )}
            {heardOk === false && !speech.listening && (
              <PillAction variant="light" icon="chevronRight" onClick={() => { setPhase("result"); onDone("s"); }} testId="p11-own-skip">
                Davom etish
              </PillAction>
            )}
          </div>
        </div>
      )}
      {phase === "result" && (
        <Row ok testId="p11-own-ok">
          {s.watch.map((w) => `“${w}”`).join(" + ")}
        </Row>
      )}
    </div>
  );
}

