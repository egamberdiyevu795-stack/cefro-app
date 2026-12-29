"use client";

import { StopButton } from "./StopButton";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Card, Icon, PillAction, ProgressBar, cx } from "@/components/ds";
import { pickPart11Questions } from "@/content/speaking/part1/part1-1-sets";
import {
  ANSWER_PARTS,
  BANK_PARTS,
  answerComplete,
  bankQuestion,
  buildSentence,
  builtSentences,
  decodeHidden,
  decodePicks,
  encodeHidden,
  encodePicks,
  hasPronoun,
  newAnswer,
  plainAnswer,
  prefill,
  slotInputs,
  strongPhrases,
  ANSWER_ORDER,
  type AnswerResult,
  type BuiltSeg,
  type MyAnswer,
  type Pick3,
} from "@/content/lesson-flow/part1-1-answers";
import {
  FINAL_AVOID,
  FINAL_HINT_SECONDS,
  PART11_RULES,
  SET1_QUESTIONS,
  SET2_QUESTIONS,
  baselineOf,
  decodeSet,
  encodeSet,
  keyWords,
  questionText,
  type SetAnswer,
} from "@/content/lesson-flow/part1-1-practice";
import { FORMULA, STRUCTURES, strongCount } from "@/content/lesson-flow/part1-1-pieces";
import { heardPhrase } from "@/domain/part2/speech-match";
import { formatClock } from "@/domain/part2/answer";
import { Banner, Clock, Row, TakeStatus, RuleSheet12, TimeBar, Tick, Word, useTake, type Take } from "./Part12Pieces";
import { firstLetterToken } from "@/domain/part2/rounds";
import { SelfCheckConfirm, SelfCheckIntro } from "./SelfCheck";
import { SpeakButton } from "./LessonHelp";
import { loadFacts } from "./own-facts";
import { readOwn, saveOwn } from "./progress";

/*
 * Part 1.1 lessons 4–6: the student's own answers to the 10 questions (built from the sentence bank, said aloud, then said
 * with the text hidden), the exam-day rule cards and the practice sets with the final test. Same design language as
 * Part 1.2 (white cards, soft green behind right answers, a thin amber line beside a problem, never red). Every check is
 * free and runs in this browser; where it cannot listen the student ticks the same rows. Timers start only on a tap.
 *
 * What the student types is kept with their lesson progress (20 Dec: before, this tab only, so the next day the sample
 * person's words came back). What they say is never kept.
 */

/* ───────────────────────── the student's answers (kept with their progress) ───────────────────────── */

/** Until 20 Dec the words lived in this tab only; a tab still open from then keeps them. */
const OLD_ANS_KEY = "cefro-p11-ans";
type Store = Record<string, MyAnswer>;

function loadStore(): Store {
  if (typeof window === "undefined") return {};
  let old: Store = {};
  try {
    old = (JSON.parse(window.sessionStorage.getItem(OLD_ANS_KEY) ?? "null") as Store | null) ?? {};
  } catch {
    // Nothing kept.
  }
  const kept = Object.entries(readOwn().answers ?? {}).map(([n, a]) => [n, { picks: decodePicks(`p${a.p}`) ?? [0, 0, 0], slots: a.s, he: a.he }] as const);
  return { ...old, ...Object.fromEntries(kept) };
}
function saveMine(n: number, a: MyAnswer): void {
  saveOwn({ answers: { [n]: { p: a.picks.join(""), s: a.slots, ...(a.he !== undefined && { he: a.he }), at: Date.now() } } });
}
/** The student's answer to question n: what they built, else the first sentences with lesson 3's facts where they match. */
export function loadMine(n: number): MyAnswer {
  const stored = loadStore()[n];
  if (stored) return stored;
  return typeof window === "undefined" ? newAnswer() : prefill(bankQuestion(n), newAnswer(), loadFacts());
}
const isBuilt = (n: number) => !!loadStore()[n];

/* ───────────────────────── showing an answer ───────────────────────── */

/** The sentences, the strong structures in bold, the student's words as brand chips; `letters`: bold words show their first letters only. */
function AnswerText({ sentences, letters }: { sentences: BuiltSeg[][]; letters?: boolean }) {
  return (
    <p lang="en" className="text-body leading-7" data-testid="p11-answer-text">
      {sentences.map((sentence, i) => (
        <span key={i}>
          {sentence.map((s, j) =>
            s.kind === "mine" ? (
              <mark key={j} className="rounded bg-accent/10 px-0.5 font-semibold text-fg">
                {s.text}
              </mark>
            ) : s.kind === "bold" ? (
              // P1.1-U5: hidden words look the same here as in lesson 3 (first letters, then a line), not "h… b…".
              <strong key={j}>
                {letters
                  ? s.text.split(/\s+/).filter(Boolean).map((w, k, all) => (
                      <Fragment key={k}>
                        <Word token={firstLetterToken(w)} open={false} />
                        {k < all.length - 1 ? " " : ""}
                      </Fragment>
                    ))
                  : s.text}
              </strong>
            ) : (
              <span key={j}>{s.text}</span>
            ),
          )}{" "}
        </span>
      ))}
    </p>
  );
}

const QuestionCard = ({ text }: { text: string }) => (
  <Card className="max-w-[95%] !p-4 sm:!p-4" data-testid="p11-question">
    <div className="flex items-start gap-2">
      <p lang="en" className="min-w-0 flex-1 text-lead font-semibold">
        “{text}”
      </p>
      <SpeakButton size="sm" variant="quiet" text={text.replace(/\s*\/\s*/g, " or ")} rate={0.85} testId="p11-q-listen">
        {" "}
      </SpeakButton>
    </div>
  </Card>
);

/* ───────────────────────── 4.2 · build the answer ───────────────────────── */

export function BuildAnswer({ q, saved, onDone, onReset }: { q: number; saved?: string; onDone: (result: string) => void; onReset: () => void }) {
  const bank = bankQuestion(q);
  const [a, setA] = useState<MyAnswer>(() => loadMine(q));
  const [ready, setReady] = useState(!!decodePicks(saved));
  const change = (next: MyAnswer) => {
    setA(next);
    saveMine(q, next);
  };
  const inputs = slotInputs(bank, a);
  const complete = answerComplete(bank, a);
  const pick = (part: number, i: 0 | 1 | 2) => {
    const picks = [...a.picks] as Pick3;
    picks[part] = i;
    change({ ...a, picks });
  };
  // Sherbek's words fill only the empty inputs: what the student already typed (or lesson 3 filled in) stays.
  const useExample = () => change({ ...a, he: a.he ?? false, slots: { ...Object.fromEntries(inputs.map((s) => [s.key, s.example])), ...Object.fromEntries(Object.entries(a.slots).filter(([, v]) => v.trim())) } });
  const sentences = builtSentences(bank, a);

  if (ready) {
    return (
      <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-build4" data-phase="ready">
        <Card className="space-y-2 !p-4 sm:!p-4" data-testid="p11-built">
          <AnswerText sentences={sentences} />
          <SpeakButton size="sm" variant="light" text={plainAnswer(bank, a)} rate={0.85} testId="p11-built-listen" />
        </Card>
        <PillAction
          size="md"
          variant="light"
          icon="retry"
          onClick={() => {
            setReady(false);
            onReset();
          }}
          testId="p11-edit"
        >
          Tahrirlash
        </PillAction>
      </div>
    );
  }
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-build4" data-phase="build">
      {BANK_PARTS.map((name, part) => (
        <section key={name} className="space-y-1.5" aria-label={name}>
          <p className="px-1 text-label font-semibold text-fg-muted">
            {part + 1} · {name}
          </p>
          {bank.parts[part].map((sentence, i) => {
            const on = a.picks[part] === i;
            return (
              <button
                key={sentence}
                type="button"
                aria-pressed={on}
                onClick={() => pick(part, i as 0 | 1 | 2)}
                data-testid={`p11-pick-${part + 1}-${i + 1}`}
                className={cx("w-full rounded-tile border px-4 py-3 text-left text-body hover:bg-well", on ? "border-fg bg-card ring-1 ring-fg" : "border-line bg-card")}
              >
                <span lang="en">
                  {buildSentence(sentence, a).map((s, j) =>
                    s.kind === "bold" ? (
                      <strong key={j}>{s.text}</strong>
                    ) : s.kind === "mine" ? (
                      // P1.1-B4: the option shows the student's own words, as the built answer will.
                      <mark key={j} className="rounded bg-accent/10 px-0.5 font-semibold text-fg">
                        {s.text}
                      </mark>
                    ) : (
                      <span key={j}>{s.text}</span>
                    ),
                  )}
                </span>
              </button>
            );
          })}
        </section>
      ))}
      <Card className="space-y-3 !p-4 sm:!p-4">
        {inputs.map((s) => (
          <label key={s.key} className="block">
            <span className="text-caption font-semibold text-fg-muted">{BANK_PARTS[s.part]}</span>
            <input
              type="text"
              lang="en"
              value={a.slots[s.key] ?? ""}
              placeholder={s.example}
              onChange={(e) => change({ ...a, slots: { ...a.slots, [s.key]: e.target.value.replace(/[{}*]/g, "") } })}
              data-testid={`p11-slot-${s.key.replace(/\W+/g, "-")}`}
              className="mt-1 block min-h-11 w-full rounded-tile border border-line bg-card px-3 text-body"
            />
          </label>
        ))}
        {hasPronoun(bank, a) && (
          <div className="flex gap-2" role="group" aria-label="O’qituvchingiz">
            {(
              [
                ["Ayol", false],
                ["Erkak", true],
              ] as const
            ).map(([label, he]) => (
              <button
                key={label}
                type="button"
                aria-pressed={!!a.he === he}
                onClick={() => change({ ...a, he })}
                data-testid={`p11-gender-${he ? "he" : "she"}`}
                className={cx("rounded-full px-3 py-1.5 text-label", !!a.he === he ? "bg-fg text-on-primary" : "bg-well hover:bg-line")}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <PillAction size="lg" variant="outline" onClick={useExample} testId="p11-use-example">
          Misolni ishlatish
        </PillAction>
      </Card>
      <Card className="space-y-2 !p-4 sm:!p-4" data-testid="p11-preview">
        <AnswerText sentences={sentences} />
        <SpeakButton size="sm" variant="light" text={plainAnswer(bank, a)} rate={0.85} testId="p11-preview-listen" />
      </Card>
      <PillAction
        size="lg"
        icon="check"
        className="w-full"
        disabled={!complete}
        onClick={() => {
          setReady(true);
          onDone(encodePicks(a.picks));
        }}
        testId="p11-built-ok"
      >
        Javobim tayyor
      </PillAction>
    </div>
  );
}

/* ───────────────────────── one timed answer, shared by 4.2, 4.3 and lesson 6 ───────────────────────── */

export interface Outcome {
  first: boolean;
  /** A strong structure was heard (the chosen bold phrases when there are some; else any of lesson 3's five). */
  strong: boolean;
  /** How many of lesson 3's five were heard. */
  strongN: number;
  peeks: number;
  seconds: number;
  playback: string | null;
  /** The simple check (the free test, 3-dars, 29 Dec): "because" and "for example" heard (or ticked). */
  reason?: boolean;
  example?: boolean;
}

/** The formula's own words, for the simple check: “because” = Sabab, “for example / for instance” = Misol. */
export const heardReason = (text: string): boolean => /\bbecause\b/i.test(text);
export const heardExample = (text: string): boolean => /\bfor (example|instance)\b/i.test(text);
/** The formula card of the simple check: the three parts, no structures (they come after the test). DRAFT lines. */
const FORMULA_HELP = ["1 · Javob — savolga to’g’ridan-to’g’ri javob", "2 · Sabab — because…", "3 · Misol — for example…"] as const;

/** Playbacks of the last practice set, for “Yozuvimni tinglash” on the final test's result. */
const playbacks: Record<string, string[]> = {};

function TakeClock({ phase, t, banner, onStop }: { phase: string; t: number; banner: boolean; onStop: () => void }) {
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
          <div className="min-h-8">{banner && t >= 20 && <Banner text="0:20 → Tugating" />}</div>
          <TakeStatus phase="speak" />
          <Clock label="Javobingiz" elapsed={t} total={30} />
          <TimeBar elapsed={t} total={30} marks={banner ? [20] : []} />
          <StopButton size="lg" variant="light" className="mt-3 w-full" onStop={onStop} testId="p11-take-stop" />
        </div>
      )}
    </>
  );
}

export function AnswerTake({
  question,
  keys,
  strongWatch,
  shown,
  peek,
  formula,
  simple = false,
  banner = true,
  onResult,
  onAgain,
}: {
  question: string;
  keys: string[];
  /** The bold phrases the student chose; empty: any of lesson 3's five structures counts. */
  strongWatch: string[];
  /** The answer's text under the question (rounds 1 and 2). */
  shown?: React.ReactNode;
  /** A grey button that shows the answer for 5 seconds (counted). */
  peek?: { label: string; content: React.ReactNode };
  /** A grey “Formula va tuzilmalar” button (counted). */
  formula?: boolean;
  /** The free test right after lesson 2 (29 Dec): checks Javob · Sabab · Misol, and the formula help shows no structures. */
  simple?: boolean;
  banner?: boolean;
  onResult: (outcome: Outcome) => void;
  onAgain?: () => void;
}) {
  const [peeks, setPeeks] = useState(0);
  const [peeking, setPeeking] = useState(false);
  const [showFormula, setShowFormula] = useState(false);
  const [result, setResult] = useState<Outcome | null>(null);
  const [self, setSelf] = useState<{ first: boolean; strong: boolean; reason: boolean; example: boolean; seconds: number; playback: string | null } | null>(null);
  const [listening, setListening] = useState(false);
  const peeksRef = useRef(0);
  const watch = useMemo(() => [...new Set([...keys, ...strongWatch])], [keys, strongWatch]);
  const finish = (o: Omit<Outcome, "peeks">) => {
    const full = { ...o, peeks: peeksRef.current };
    setResult(full);
    onResult(full);
  };
  const take = useTake({
    prep: 5,
    speak: 30,
    watch,
    onEnd: (t: Take) => {
      if (t.checked) {
        const text = t.heard.text;
        const strongN = strongCount(text);
        finish({
          first: keys.some((k) => (t.heard.at[k] ?? Infinity) <= 5),
          strong: strongWatch.length > 0 ? strongWatch.some((p) => heardPhrase(text, p)) : strongN > 0,
          strongN,
          seconds: t.seconds,
          playback: t.playback,
          ...(simple && { reason: heardReason(text), example: heardExample(text) }),
        });
      } else setSelf({ first: false, strong: false, reason: false, example: false, seconds: t.seconds, playback: t.playback });
    },
  });
  const count = () => {
    peeksRef.current += 1;
    setPeeks(peeksRef.current);
  };
  const doPeek = () => {
    if (peeking) return;
    count();
    setPeeking(true);
    window.setTimeout(() => setPeeking(false), 5000);
  };
  const busy = !result && !self;
  const phase = result ? "result" : self ? "selfcheck" : take.phase;
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-take" data-phase={phase}>
      <QuestionCard text={question} />
      {shown && <Card className="!p-4 sm:!p-4">{shown}</Card>}
      {peeking && peek && (
        <Card className="!p-4 sm:!p-4" data-testid="p11-peek-card">
          {peek.content}
        </Card>
      )}
      {showFormula && (
        <Card className="space-y-2 !p-4 sm:!p-4" data-testid="p11-formula-card">
          <p className="text-body font-semibold">{FORMULA.join(" → ")}</p>
          {simple ? (
            <ol className="space-y-1">
              {FORMULA_HELP.map((line) => (
                <li key={line} className="text-body">
                  {line}
                </li>
              ))}
            </ol>
          ) : (
            <ol className="space-y-1" lang="en">
              {STRUCTURES.map((s) => (
                <li key={s.n} className="text-body">
                  {s.n} · {s.title}
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}
      {busy && take.phase === "idle" && (
        <PillAction size="lg" icon="mic" className="w-full" onClick={take.start} testId="p11-start">
          Tayyorlanishni boshlash
        </PillAction>
      )}
      {busy && <TakeClock phase={take.phase} t={take.elapsed} banner={banner} onStop={() => void take.stop()} />}
      {busy && (peek || formula) && (
        <div className="flex flex-wrap gap-2">
          {peek && (
            <PillAction size="md" variant="light" icon="info" onClick={doPeek} disabled={peeking} testId="p11-peek">
              {peek.label}
            </PillAction>
          )}
          {formula && (
            <PillAction
              size="md"
              variant="light"
              icon="book"
              onClick={() => {
                if (!showFormula) count();
                setShowFormula((v) => !v);
              }}
              testId="p11-formula"
            >
              {simple ? "Formula" : "Formula va tuzilmalar"}
            </PillAction>
          )}
        </div>
      )}
      {self && !result && (
        <Card className="space-y-1 !p-4" data-testid="p11-selfcheck">
          <SelfCheckIntro playback={self.playback} />
          <Tick checked={self.first} onChange={(v) => setSelf({ ...self, first: v })} testId="p11-tick-first">
            Birinchi gapingiz savolga javob berdimi?
          </Tick>
          {simple ? (
            <>
              {/* DRAFT */}
              <Tick checked={self.reason} onChange={(v) => setSelf({ ...self, reason: v })} testId="p11-tick-reason">
                Sabab aytdingizmi? (because…)
              </Tick>
              {/* DRAFT */}
              <Tick checked={self.example} onChange={(v) => setSelf({ ...self, example: v })} testId="p11-tick-example">
                Misol keltirdingizmi? (for example…)
              </Tick>
            </>
          ) : (
            <Tick checked={self.strong} onChange={(v) => setSelf({ ...self, strong: v })} testId="p11-tick-strong">
              Kuchli tuzilma ishlatdingizmi? (masalan, who, which, although)
            </Tick>
          )}
          <SelfCheckConfirm
            testId="p11-selfcheck-confirm"
            onClick={() =>
              finish({ first: self.first, strong: self.strong, strongN: self.strong ? 1 : 0, seconds: self.seconds, playback: self.playback, ...(simple && { reason: self.reason, example: self.example }) })
            }
          />
        </Card>
      )}
      {result && (
        <>
          <Card className="space-y-1.5 !p-4" data-testid="p11-result">
            {simple ? (
              <>
                <Row ok={result.first} testId="p11-row-first">Javob</Row>
                <Row ok={!!result.reason} testId="p11-row-reason">Sabab</Row>
                <Row ok={!!result.example} testId="p11-row-example">Misol</Row>
              </>
            ) : (
              <>
                <Row ok={result.first} testId="p11-row-first">Birinchi gapda javob</Row>
                <Row ok={result.strong} testId="p11-row-strong">Kuchli tuzilma</Row>
              </>
            )}
            <p className="flex items-center gap-2 px-2 pt-1 text-label text-fg-muted" data-testid="p11-row-time">
              <Icon name="clock" size={16} /> Vaqt: {formatClock(Math.round(result.seconds))} / 0:30
            </p>
            {result.peeks > 0 && (
              <p className="px-2 text-label text-fg-muted" data-testid="p11-row-peeks">
                Yordamga qaradingiz: {result.peeks} marta
              </p>
            )}
          </Card>
          <div className="flex flex-wrap gap-2">
            {result.playback && (
              <PillAction size="md" variant="light" icon="play" onClick={() => setListening((v) => !v)} testId="p11-playback">
                Yozuvimni tinglash
              </PillAction>
            )}
            {onAgain && (
              <PillAction size="md" variant="light" icon="retry" onClick={onAgain} testId="p11-again">
                Qayta urinish
              </PillAction>
            )}
          </div>
          {result.playback && listening && <audio controls autoPlay src={result.playback} className="w-full" />}
        </>
      )}
      {peeks > 0 && !result && <span className="sr-only">{peeks}</span>}
    </div>
  );
}

/* ───────────────────────── 4.2 · say it: round 1 (text visible) and round 2 (first letters) ───────────────────────── */

export function Take4({ q, round, saved, onDone, onReset }: { q: number; round: 1 | 2; saved?: string; onDone: (result: string) => void; onReset: () => void }) {
  const bank = bankQuestion(q);
  const [a] = useState(() => loadMine(q));
  const [attempt, setAttempt] = useState(0);
  const sentences = builtSentences(bank, a);
  const phrases = useMemo(() => strongPhrases(bank, a), [bank, a]);
  const keys = useMemo(() => [...bank.key], [bank]);
  const [done, setDone] = useState(!!saved);
  return (
    <AnswerTake
      key={attempt}
      question={bank.text}
      keys={keys}
      strongWatch={phrases}
      shown={<AnswerText sentences={sentences} letters={round === 2} />}
      peek={round === 2 ? { label: "Ko’rish", content: <AnswerText sentences={sentences} /> } : undefined}
      onResult={(o) => {
        setDone(true);
        onDone(`f${+o.first}s${+o.strong}k${Math.min(9, o.peeks)}`);
      }}
      onAgain={
        done
          ? () => {
              setAttempt((n) => n + 1);
              setDone(false);
              onReset();
            }
          : undefined
      }
    />
  );
}

/* ───────────────────────── 4.3 · the hidden round ───────────────────────── */

const shuffled = <T,>(items: readonly T[]): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

function Summary({ rows, simple = false }: { rows: Array<{ question: string; first: boolean; strong: boolean; reason?: boolean; example?: boolean; peeks: number; extra?: React.ReactNode }>; simple?: boolean }) {
  return (
    <div className="space-y-2" data-testid="p11-summary">
      {rows.map((r) => (
        <Card key={r.question} className="space-y-1.5 !p-4 sm:!p-4">
          <p lang="en" className="text-label font-semibold">
            {r.question}
          </p>
          {simple ? (
            <>
              <Row ok={r.first}>Javob</Row>
              <Row ok={!!r.reason}>Sabab</Row>
              <Row ok={!!r.example}>Misol</Row>
            </>
          ) : (
            <>
              <Row ok={r.first}>Birinchi gapda javob</Row>
              <Row ok={r.strong}>Kuchli tuzilma</Row>
            </>
          )}
          {r.peeks > 0 && <p className="px-2 text-label text-fg-muted">Yordamga qaradingiz: {r.peeks} marta</p>}
          {r.extra}
        </Card>
      ))}
    </div>
  );
}

export function Hidden4({ part, saved, onDone }: { part: 1 | 2; saved?: string; onDone: (result: string) => void }) {
  const order = ANSWER_PARTS[part - 1];
  const [queue, setQueue] = useState<number[]>(() => shuffled(order));
  const [pos, setPos] = useState(0);
  const [results, setResults] = useState<Record<number, AnswerResult>>({});
  const [again, setAgain] = useState<Set<number>>(new Set());
  const [last, setLast] = useState<Outcome | null>(null);
  const [summary, setSummary] = useState<AnswerResult[] | null>(() => decodeHidden(saved));
  const q = queue[pos];
  const bank = summary ? null : bankQuestion(q);
  const mine = useMemo(() => (bank ? loadMine(q) : null), [bank, q]);
  const keys = useMemo(() => (bank ? [...bank.key] : []), [bank]);
  const phrases = useMemo(() => (bank && mine ? strongPhrases(bank, mine) : []), [bank, mine]);

  const next = () => {
    if (!last) return;
    const prev = results[q];
    const merged: AnswerResult = { first: last.first, strong: last.strong, peeks: (prev?.peeks ?? 0) + last.peeks };
    const all = { ...results, [q]: merged };
    setResults(all);
    let nextQueue = queue;
    if (last.peeks > 0 && !again.has(q)) {
      // A question looked at comes back once at the end.
      nextQueue = [...queue, q];
      setQueue(nextQueue);
      setAgain(new Set(again).add(q));
    }
    setLast(null);
    if (pos + 1 >= nextQueue.length) {
      const rs = order.map((n) => all[n]);
      setSummary(rs);
      onDone(encodeHidden(rs));
    } else setPos(pos + 1);
  };

  if (summary) {
    return (
      <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-hidden" data-phase="summary">
        <Summary rows={order.map((n, i) => ({ question: bankQuestion(n).text, ...summary[i] }))} />
      </div>
    );
  }
  return (
    <div className="space-y-3" data-testid="p11-hidden" data-phase="question" data-index={pos + 1}>
      <p className="px-1 text-label font-semibold text-fg-muted">
        {Math.min(pos + 1, queue.length)}-savol / {queue.length}
      </p>
      <AnswerTake
        key={`${q}-${pos}`}
        question={bank!.text}
        keys={keys}
        strongWatch={phrases}
        peek={{ label: "Ko’rish", content: mine ? <AnswerText sentences={builtSentences(bank!, mine)} /> : null }}
        onResult={setLast}
      />
      {last && (
        <PillAction size="lg" className="w-full" onClick={next} testId="p11-hidden-next">
          Keyingi savol
        </PillAction>
      )}
    </div>
  );
}

/* ───────────────────────── 6.2 · a practice set ───────────────────────── */

const SET_NOTE: Record<1 | 2 | 3, string | null> = { 1: "1/3 tayyor", 2: "2/3 tayyor", 3: null };

export function Set6({ set, simple = false, saved, onDone }: { set: 1 | 2 | 3; simple?: boolean; saved?: string; onDone: (result: string) => void }) {
  const questions = useMemo(
    () => (set === 1 ? [...SET1_QUESTIONS] : set === 2 ? [...SET2_QUESTIONS] : pickPart11Questions(Math.random, { avoid: FINAL_AVOID })),
    [set],
  );
  const [pos, setPos] = useState(0);
  const [done, setDone] = useState<SetAnswer[]>([]);
  const [last, setLast] = useState<Outcome | null>(null);
  const [summary, setSummary] = useState<SetAnswer[] | null>(() => decodeSet(saved));
  const q = questions[pos];
  const keys = useMemo(() => keyWords(q), [q]);
  const mine = useMemo(() => (set === 1 && ANSWER_ORDER.includes(q) ? loadMine(q) : null), [set, q]);

  const next = () => {
    if (!last) return;
    const all = [...done, { first: last.first, strong: last.strongN, peeks: last.peeks, seconds: last.seconds, ...(simple && { reason: !!last.reason, example: !!last.example }) }];
    (playbacks[`s${set}`] ??= [])[pos] = last.playback ?? "";
    setDone(all);
    setLast(null);
    if (all.length >= questions.length) {
      setSummary(all);
      onDone(encodeSet(all));
    } else setPos(pos + 1);
  };

  if (summary) {
    const used = summary.reduce((n, a) => n + a.peeks, 0);
    return (
      <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-set" data-phase="summary" data-set={set}>
        <Summary
          simple={simple}
          rows={summary.map((a, i) => ({
            question: questions[i] && done.length > 0 ? questionText(questions[i]) : `${i + 1}`,
            first: a.first,
            strong: a.strong > 0,
            reason: a.reason,
            example: a.example,
            peeks: a.peeks,
            extra: (
              <p className="flex items-center gap-2 px-2 text-label text-fg-muted">
                <Icon name="clock" size={16} /> Vaqt: {formatClock(Math.round(a.seconds))} / 0:30
              </p>
            ),
          }))}
        />
        {set === 3 && used > 0 && (
          <p className="rounded-tile border-l-2 border-mark bg-well px-3 py-2 text-label" data-testid="p11-set-help-note">
            {/* DRAFT: names the button (Umid, 29 Dec: "qaysi tugma?") */}
            Imtihonda «Formula» tugmasi bo’lmaydi. Keyingi safar unga qaramasdan urinib ko’ring.
          </p>
        )}
        {SET_NOTE[set] && (
          <p className="rounded-lg bg-well px-3 py-2 text-body" data-testid="p11-set-note">
            ✓ {SET_NOTE[set]}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-3" data-testid="p11-set" data-phase="question" data-set={set} data-index={pos + 1}>
      <p className="px-1 text-label font-semibold text-fg-muted">
        {pos + 1}-savol / {questions.length}
      </p>
      <AnswerTake
        key={`${set}-${pos}-${q}`}
        question={questionText(q)}
        keys={keys}
        strongWatch={[]}
        banner={set !== 3}
        peek={set === 1 ? { label: "Ko’rish", content: mine ? <AnswerText sentences={builtSentences(bankQuestion(q), mine)} /> : null } : undefined}
        formula={set !== 1}
        simple={simple}
        onResult={setLast}
      />
      {last && (
        <PillAction size="lg" className="w-full" onClick={next} testId="p11-set-next">
          Keyingi savol
        </PillAction>
      )}
    </div>
  );
}

/** The recordings of the last final test, for “Yozuvimni tinglash” on its result. */
export const finalPlaybacks = (): string[] => (playbacks.s3 ?? []).filter(Boolean);

/* ───────────────────────── 6.3 · the final test, next to lesson 2 ───────────────────────── */

export function Compare6({ answers, finished }: { answers: Record<string, string>; finished?: Record<string, Record<string, string>> }) {
  const final = decodeSet(answers["p11-6-final"]);
  const base = baselineOf({ answers, finished });
  const [listening, setListening] = useState(false);
  if (!final) return null;
  const firsts = final.filter((a) => a.first).length;
  const strong = final.reduce((n, a) => n + a.strong, 0);
  const peeks = final.reduce((n, a) => n + a.peeks, 0);
  const rows: Array<[string, string | null, string]> = [
    ["Birinchi gapda javob", base ? (!base.heard ? "—" : base.first ? "✓" : "!") : null, `${firsts} / 3`],
    ["Kuchli tuzilmalar", base ? `${base.strong} ta` : null, `${strong} ta`],
    ["Vaqtdan foydalanish", base ? formatClock(Math.round(base.seconds)) : null, final.map((a) => formatClock(Math.round(a.seconds))).join(" · ")],
    ["Yordamga qaradingiz", base ? "—" : null, `${peeks} marta`],
  ];
  const urls = finalPlaybacks();
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-compare">
      <Card className="!p-4 sm:!p-4">
        <table className="w-full text-left text-body">
          <thead>
            <tr className="text-label text-fg-muted">
              <th className="pb-1 font-medium">Tekshiruv</th>
              {base && <th className="pb-1 font-medium">2-dars</th>}
              <th className="pb-1 font-medium">Yakuniy sinov</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, before, now]) => (
              <tr key={label} data-testid={`p11-compare-${label}`}>
                <td className="py-1 pr-2">{label}</td>
                {base && <td className="py-1 pr-2">{before}</td>}
                <td className="py-1 font-semibold">{now}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="space-y-2">
        {firsts < 3 && <HintLine title="Birinchi gapda javob yo’q">birinchi gapni savolning so’zlari bilan boshlang.</HintLine>}
        {strong === 0 && <HintLine title="Kuchli tuzilma yo’q">har javobga bittasini qo’shing: “I used to…, but now…” hamma joyga mos.</HintLine>}
        {final.some((a) => a.seconds < FINAL_HINT_SECONDS) && <HintLine title="Javob juda qisqa">formulaning 3-qismini qo’shing: “because…” yoki “I think…”.</HintLine>}
      </div>
      <p className="text-body" data-testid="p11-compare-note">
        Bu tekshiruv javobingiz tuzilishini ko’radi. Grammatika va lug’atingizni baholamaydi.
      </p>
      {urls.length > 0 && (
        <PillAction size="md" variant="light" icon="play" onClick={() => setListening((v) => !v)} testId="p11-compare-playback">
          Yozuvimni tinglash
        </PillAction>
      )}
      {listening && urls.map((u) => <audio key={u} controls src={u} className="w-full" />)}
    </div>
  );
}

function HintLine({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="rounded-tile bg-well px-3 py-2" data-testid="p11-hint">
      <summary className="cursor-pointer text-label font-semibold">{title}</summary>
      <p className="mt-1 text-label">{children}</p>
    </details>
  );
}

/* ───────────────────────── 5.1 · the rule cards ───────────────────────── */

export function Rules11() {
  const [open, setOpen] = useState<string | null>(null);
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const rule = PART11_RULES.find((r) => r.id === open);
  return (
    <>
      <ul className="lesson-pop grid w-full grid-cols-1 gap-2" data-testid="rule-cards">
        {PART11_RULES.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => {
                setOpen(r.id);
                setSeen((s) => ({ ...s, [r.id]: true }));
              }}
              data-testid={`rule-${r.id}`}
              className="flex min-h-14 w-full items-center gap-3 rounded-tile bg-card px-4 py-3 text-left shadow-card transition-colors hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-well text-fg-muted">
                <Icon name={r.icon} size={18} />
              </span>
              <span className="min-w-0 flex-1 text-lead font-medium">{r.title}</span>
              {seen[r.id] ? <Icon name="check" size={16} className="shrink-0" /> : <Icon name="chevronDown" size={16} className="-rotate-90 shrink-0 text-fg-subtle" />}
            </button>
          </li>
        ))}
      </ul>
      {rule && <RuleSheet12 rule={rule} onClose={() => setOpen(null)} />}
    </>
  );
}

/* ───────────────────────── “Mening javoblarim” ───────────────────────── */

/** The sheet with the student's 10 answers, to re-read before the exam. It opens from the Part 1.1 map, the cheat sheet and the end of each part. */
export function MyAnswersSheet({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-fg/30 sm:items-center" data-testid="my-answers-sheet">
      <div role="dialog" aria-modal="true" aria-label="Mening javoblarim" className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-t-2xl bg-card shadow-card sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between px-4 pt-3">
          <h2 className="text-title font-semibold">Mening javoblarim</h2>
          <button
            ref={closeRef}
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="inline-flex size-11 items-center justify-center rounded-full text-fg-muted hover:bg-well hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Icon name="cross" size={20} />
          </button>
        </div>
        <ul className="space-y-4 overflow-y-auto px-4 pb-5">
          {ANSWER_ORDER.map((n) => {
            const bank = bankQuestion(n);
            const built = isBuilt(n);
            const a = loadMine(n);
            return (
              <li key={n} data-testid={`my-answer-${n}`} data-built={built}>
                <p lang="en" className="text-label font-semibold">
                  {bank.text}
                </p>
                {built ? (
                  <div className="mt-1 space-y-1">
                    <AnswerText sentences={builtSentences(bank, a)} />
                    <SpeakButton size="sm" variant="light" text={plainAnswer(bank, a)} rate={0.85} />
                  </div>
                ) : (
                  <p className="mt-1 text-label text-fg-muted">Hali tayyor emas.</p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

