"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Card, Icon, PillAction, ProgressBar, cx } from "@/components/ds";
import type { Item, LessonContext } from "@/content/lesson-flow";
import {
  BETTER_WORDS,
  MODEL_A,
  PAIRS,
  PATTERNS,
  PLACE_WORDS,
  Q4,
  SKELETON_GAPS,
  SKELETON_GREEN,
  TYPE_SET_1,
  TYPE_SET_2,
  checkPicture,
  decodeFollowUp,
  decodePicture,
  decodeQuiz,
  decodeTimedRead,
  encodeFollowUp,
  encodePicture,
  encodeQuiz,
  encodeTimedRead,
  markedSentences,
  patternOf,
  plainText,
  said,
  segments,
  type FollowUpResult,
  type Part12MapState,
  type Part12Piece,
  type PatternKey,
  type PictureResult,
} from "@/content/lesson-flow/part1-2-pieces";
import { firstLetterToken, hiddenToken, type Token } from "@/domain/part2/rounds";
import { matchShare, PASS_SHARE } from "@/domain/part2/speech-match";
import { formatClock } from "@/domain/part2/answer";
import { withMock } from "@/features/demo/demo-mode";
import { useSpeechCheck } from "@/features/part2/speech";
import { useAudioRecorder } from "@/features/speaking-practice/hooks/useAudioRecorder";
import { HelpNotice, SpeakButton } from "./LessonHelp";

/*
 * Part 1.2 lessons (picture questions 4–6), in the lessons' own design language: white cards on the grey page, the soft
 * green only behind right answers and score lines, a thin amber line beside a problem, never red. Every check is free and
 * runs in this browser (its speech recognition); where it cannot listen, the student ticks the same rows (self-check).
 * Timers start only on a tap. The voice is the browser's until Umid sends recordings.
 */

/* ───────────────────────── the answer map ───────────────────────── */

const MAP_PARTS = [
  { name: "4-SAVOL", time: "0:45" },
  { name: "5-SAVOL", time: "0:30" },
  { name: "6-SAVOL", time: "0:30" },
] as const;

/** 4-SAVOL · 5-SAVOL · 6-SAVOL under the top bar: grey = not reached, blue = done or in progress. */
export function Part12AnswerMap({ map }: { map: Part12MapState }) {
  return (
    <ol aria-label="Javob xaritasi" className="mt-2 grid grid-cols-3 gap-1" data-testid="p12-answer-map">
      {MAP_PARTS.map((part, i) => {
        const state = map[i];
        return (
          <li key={part.name} className="min-w-0" data-state={state ?? "empty"} aria-current={state === "progress" ? "step" : undefined}>
            <span className={cx("block h-1.5 overflow-hidden rounded-full bg-well", state === "progress" && "ring-1 ring-accent ring-offset-1 ring-offset-page")}>
              {state && <span className="block h-full rounded-full bg-accent" style={{ width: state === "done" ? "100%" : "45%" }} />}
            </span>
            <span className={cx("mt-1 flex items-center justify-center gap-0.5 text-[0.6875rem] tracking-wide", state ? "font-semibold text-fg" : "font-medium text-fg-muted")}>
              {state === "done" && <Icon name="check" size={10} className="shrink-0" />}
              {state === "progress" && <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />}
              <span className="truncate">{part.name}</span>
              {!state && <span className="shrink-0 tabular-nums">{part.time}</span>}
              {state === "done" && <span className="sr-only">tayyor</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ───────────────────────── one piece ───────────────────────── */

export function Part12View({
  item,
  ctx,
  onDone,
  onReset,
}: {
  item: Extract<Item, { kind: "p12" }>;
  ctx: LessonContext;
  /** The piece is done: its result is kept as the item's answer (and the black button appears). */
  onDone: (result: string) => void;
  /** "Qayta urinish": the result is cleared (the black button waits again). */
  onReset: () => void;
}) {
  const p: Part12Piece = item.piece;
  const saved = item.id ? ctx.answers[item.id] : undefined;
  switch (p.type) {
    case "pictures":
      return <Pictures pair={p.pair} label={p.label} question={p.question} />;
    case "misol":
      return <Misol />;
    case "phrases":
      return <Phrases phrases={p.phrases} />;
    case "better-words":
      return <BetterWords />;
    case "place-words":
      return <PlaceWords />;
    case "gaps":
      return <GapsCard text={p.text} green={p.green} title={p.title} />;
    case "model":
      return <ModelCard text={p.text} green={p.green} seconds={p.seconds} />;
    case "time-marks":
      return <TimeMarks />;
    case "rounds":
      return <Rounds text={p.text} rounds={p.rounds} stop={p.stop} saved={saved} onDone={onDone} />;
    case "timed-read":
      return <TimedRead saved={saved} onDone={onDone} />;
    case "picture-task":
      return <PictureTask saved={saved} onDone={onDone} onReset={onReset} />;
    case "type-quiz":
      return <TypeQuiz saved={saved} onDone={onDone} />;
    case "follow-up":
      return <FollowUp question={p.question} questionType={p.questionType} saved={saved} onDone={onDone} />;
    case "peek":
      return <PeekToggle what={p.what} />;
  }
}

/* ───────────────────────── static pieces ───────────────────────── */

function Pictures({ pair, label, question }: { pair: "A" | "B"; label?: string; question?: string }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-3 sm:!p-3" data-testid="p12-pictures" data-pair={pair}>
      <div className="grid grid-cols-2 gap-2">
        {PAIRS[pair].map((picture) => (
          <Image key={picture.src} src={picture.src} alt={picture.alt} width={480} height={360} className="h-auto w-full rounded-tile bg-well" />
        ))}
      </div>
      {(label || question) && (
        <p className="mt-2 text-body">
          {label && <span className="mr-1 text-label font-medium text-fg-muted">{label}:</span>}
          {question && (
            <span lang="en" className="font-semibold" data-testid="p12-question">
              “{question}”
            </span>
          )}
        </p>
      )}
    </Card>
  );
}

function Misol() {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p12-misol">
      <h2 className="mb-2 text-body font-semibold">MISOL</h2>
      <div className="grid grid-cols-2 gap-2">
        {PAIRS.A.map((picture) => (
          <Image key={picture.src} src={picture.src} alt={picture.alt} width={480} height={360} className="h-auto w-full rounded-tile bg-well" />
        ))}
      </div>
      <div className="mt-3 space-y-3 text-body">
        <div>
          <p className="font-semibold">4-savol · Rasm savoli</p>
          <p lang="en">“{Q4}”</p>
          <p className="text-label text-fg-muted">10 soniya tayyorlanish, 45 soniya gapirish</p>
        </div>
        <div>
          <p className="font-semibold">5 va 6-savollar · Qo’shimcha savollar</p>
          <p>rasmlar mavzusi haqida</p>
          <p className="text-label text-fg-muted">5 soniya tayyorlanish, 30 soniya gapirish</p>
        </div>
      </div>
    </Card>
  );
}

/** A small speaker button for one English word or phrase (tap to hear it). */
function Say({ text }: { text: string }) {
  return (
    <SpeakButton size="sm" variant="light" text={text} rate={0.85} testId="p12-say">
      {text}
    </SpeakButton>
  );
}

function Phrases({ phrases }: { phrases: string[] }) {
  return (
    <div className="lesson-pop flex max-w-[95%] flex-wrap gap-1.5" lang="en" data-testid="p12-phrases">
      {phrases.map((phrase) => (
        <Say key={phrase} text={phrase} />
      ))}
    </div>
  );
}

function BetterWords() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p12-better-words">
      <h2 className="mb-2 text-body font-semibold">Oddiy → yaxshiroq</h2>
      <ul className="space-y-1.5" lang="en">
        {BETTER_WORDS.map((w) => (
          <li key={w.better}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-expanded={open === w.better}
                onClick={() => setOpen((o) => (o === w.better ? null : w.better))}
                className="min-h-11 flex-1 rounded-lg px-1 text-left text-body hover:bg-well"
                data-testid={`p12-word-${w.better.replace(/\s+/g, "-")}`}
              >
                <span className="text-fg-muted">{w.plain}</span> → <strong className="font-semibold">{w.better}</strong>
              </button>
              <SpeakButton size="sm" variant="quiet" text={w.better} rate={0.85} testId="p12-say">
                {" "}
              </SpeakButton>
            </div>
            {open === w.better && <p className="px-1 pb-1 text-label italic text-fg-muted">{w.example}</p>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PlaceWords() {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p12-place-words">
      <h2 className="mb-2 text-body font-semibold">Joy so’zlari</h2>
      <div className="flex flex-wrap gap-1.5" lang="en">
        {PLACE_WORDS.map((w) => (
          <Say key={w} text={w} />
        ))}
      </div>
    </Card>
  );
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Plain text with the green score lines on the soft green. */
function Greened({ text, green }: { text: string; green: string[] }) {
  if (green.length === 0) return <>{text}</>;
  const re = new RegExp(`(\\b(?:${[...green].sort((a, b) => b.length - a.length).map(escape).join("|")})\\b)`, "i");
  return (
    <>
      {text.split(re).map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="rounded bg-good px-0.5 font-semibold" data-testid="p12-green">
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/** The green phrases that appear in this text (for their speaker buttons). */
const greenIn = (text: string, green: string[]) => green.filter((g) => new RegExp(`\\b${escape(g)}\\b`, "i").test(plainText(text)));

function GapsCard({ text, green, title }: { text: string; green: string[]; title?: string }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p12-gaps">
      {title && <h2 className="mb-2 text-body font-semibold">{title}</h2>}
      <p lang="en" className="text-body leading-8">
        {segments(text).map((s, i) =>
          s.slot ? (
            <span key={i} className="mx-0.5 inline-block rounded-full bg-well px-2 text-label leading-6 text-fg-muted" lang="uz">
              {s.text}
            </span>
          ) : (
            <Greened key={i} text={s.text} green={green} />
          ),
        )}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5" lang="en">
        {greenIn(text, green).map((g) => (
          <Say key={g} text={g} />
        ))}
      </div>
    </Card>
  );
}

function ModelCard({ text, green, seconds }: { text: string; green: string[]; seconds?: number }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p12-model">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-well text-fg-muted">
          <Icon name="quote" size={16} />
        </span>
        <p className="min-w-0 flex-1 text-label font-medium text-fg-muted">Javob{seconds !== undefined && ` · ~0:${String(seconds).padStart(2, "0")}`}</p>
        <SpeakButton size="sm" text={plainText(text)} rate={0.9} testId="audio-listen" />
      </div>
      <p lang="en" className="mt-2 text-body leading-7" data-testid="p12-model-text">
        {segments(text).map((s, i) =>
          s.slot ? (
            <span key={i} className="rounded-md border border-accent/40 bg-accent/10 px-1 py-px">
              {s.text}
            </span>
          ) : (
            <Greened key={i} text={s.text} green={green} />
          ),
        )}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5" lang="en">
        {greenIn(text, green).map((g) => (
          <Say key={g} text={g} />
        ))}
      </div>
    </Card>
  );
}

/** The 45-second bar with its two marks (0:15, 0:30); filled blue as far as `elapsed`. */
function TimeBar({ elapsed, total = 45, marks = [15, 30] }: { elapsed: number; total?: number; marks?: number[] }) {
  return (
    <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-well" data-testid="p12-time-bar" aria-hidden="true">
      <span className="block h-full bg-accent" style={{ width: `${Math.min(100, (elapsed / total) * 100)}%` }} />
      {marks.map((m) => (
        <span key={m} className="absolute top-0 h-full w-0.5 bg-fg-subtle" style={{ left: `${(m / total) * 100}%` }} />
      ))}
    </div>
  );
}

function TimeMarks() {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p12-time-marks">
      <h2 className="mb-2 text-body font-semibold">Vaqt belgilari</h2>
      <TimeBar elapsed={0} />
      <div className="mt-1 flex justify-between text-caption tabular-nums text-fg-muted">
        <span>0:00</span>
        <span>0:15</span>
        <span>0:30</span>
        <span>0:45</span>
      </div>
      <ul className="mt-3 space-y-1.5 text-body">
        <li>0:00–0:15 — birinchi rasm: “The first picture depicts… They appear to be…”</li>
        <li>0:15 → ikkinchi rasm: “In contrast, the second picture shows…”</li>
        <li>0:30 → farq: “The most striking difference is that…”</li>
        <li>0:45 — tugadi.</li>
      </ul>
    </Card>
  );
}

/** A grey pill above the timer at a time mark (“0:15 → Ikkinchi rasm”). No sound. */
function Banner({ text }: { text: string }) {
  return (
    <p role="status" className="inline-flex rounded-full bg-well px-3 py-1 text-label font-semibold" data-testid="p12-banner">
      {text}
    </p>
  );
}

function SkeletonOrPatterns({ what }: { what: "skeleton" | "patterns" }) {
  return what === "skeleton" ? (
    <GapsCard text={SKELETON_GAPS} green={SKELETON_GREEN} />
  ) : (
    <div className="space-y-2">
      {PATTERNS.map((p) => (
        <GapsCard key={p.key} text={p.gaps} green={p.green} title={p.label} />
      ))}
    </div>
  );
}

/** The grey “Skeletni ko’rish” on a lesson's last screen: open to compare with the notebook. */
function PeekToggle({ what }: { what: "skeleton" | "patterns" }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="max-w-[95%] space-y-2">
      <PillAction size="md" variant="light" onClick={() => setOpen((o) => !o)} testId="p12-peek">
        Skeletni ko’rish
      </PillAction>
      {open && <SkeletonOrPatterns what={what} />}
    </div>
  );
}

/** “Skeletni ko’rish” during a task: shown for 5 seconds, and counted. */
function useSkeletonPeek(): { open: boolean; peeks: number; peek: () => void } {
  const [open, setOpen] = useState(false);
  const [peeks, setPeeks] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const peek = useCallback(() => {
    setPeeks((n) => n + 1);
    setOpen(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), 5000);
  }, []);
  return { open, peeks, peek };
}

/** “Keyinroq davom etaman”: a stop point (where the student is is already kept). */
function StopLink() {
  const [href, setHref] = useState("/dashboard");
  useEffect(() => {
    // Mock mode keeps every link in mock mode.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (new URLSearchParams(window.location.search).get("mock") === "1") setHref(withMock("/dashboard"));
  }, []);
  return (
    <Link href={href} className="inline-flex h-11 items-center px-1 text-label font-medium text-fg-muted underline underline-offset-2 hover:text-fg" data-testid="p12-stop">
      Keyinroq davom etaman
    </Link>
  );
}

/* ───────────────────────── memorising rounds ───────────────────────── */

/** A round's words: the skeleton (or pattern) words change by round; the details (slots) always stay visible. */
function roundTokens(sentence: string, round: 1 | 2 | 3): Token[] {
  return segments(sentence).flatMap((s) =>
    s.text
      .split(/\s+/)
      .filter(Boolean)
      .map((word): Token => (s.slot || round === 1 ? { word, shown: word, hidden: false, cue: s.slot } : round === 2 ? firstLetterToken(word) : hiddenToken(word))),
  );
}

function Word({ token, open }: { token: Token; open: boolean }) {
  if (!token.hidden || open) return <span className={cx(token.cue && "rounded-md bg-accent/10 px-0.5")}>{token.word}</span>;
  const m = token.word.match(/^([^\p{L}\p{N}]*)([\s\S]*?)([^\p{L}\p{N}]*)$/u);
  const [lead, body, trail] = m ? [m[1], m[2], m[3]] : ["", token.word, ""];
  const keep = token.shown.replace(/^[^\p{L}\p{N}_]*/u, "").match(/^[\p{L}\p{N}]*/u)?.[0].length ?? 0;
  return (
    <span>
      {lead}
      {body.slice(0, keep)}
      <span aria-hidden="true" className="text-transparent underline decoration-fg-subtle decoration-1 underline-offset-[5px] [text-decoration-skip-ink:none]">
        {body.slice(keep)}
      </span>
      <span className="sr-only">…</span>
      {trail}
    </span>
  );
}

const TRIES_BEFORE_CONTINUE = 3;

/**
 * Rounds of one text, harder each time: 1 read aloud → 2 first letters → 3 hidden. A round is done after one run with no
 * peek; a run with a peek ends with “Ko’rishsiz yana bir marta”, and after 3 tries “Davom etish” appears too. The speech
 * check passes a sentence at ~80% of its words heard; where it cannot listen, the student taps “Hammasini aytdim”.
 */
function Rounds({ text, rounds, stop, saved, onDone }: { text: string; rounds: Array<1 | 2 | 3>; stop?: boolean; saved?: string; onDone: (result: string) => void }) {
  const speech = useSpeechCheck();
  const sentences = markedSentences(text);
  const [at, setAt] = useState(0);
  const [done, setDone] = useState(!!saved);
  const [passed, setPassed] = useState<boolean[]>(() => sentences.map(() => false));
  const [peeks, setPeeks] = useState(0);
  const [allPeeks, setAllPeeks] = useState(0);
  const [tries, setTries] = useState(0);
  const [peeking, setPeeking] = useState(false);
  const [tried, setTried] = useState(false);
  const [tapOnly, setTapOnly] = useState(false);
  const [repeatOffer, setRepeatOffer] = useState(false);
  const round = rounds[at];
  const multi = rounds.length > 1;

  const resetRun = () => {
    setPassed(sentences.map(() => false));
    setPeeks(0);
    setTried(false);
    setRepeatOffer(false);
  };

  const next = (total: number) => {
    if (at + 1 < rounds.length) {
      setAt(at + 1);
      setTries(0);
      resetRun();
    } else {
      setDone(true);
      setPassed(sentences.map(() => true));
      onDone(`peek-${total}`);
    }
  };

  const finishRun = (extraPeeks = 0) => {
    const runPeeks = peeks + extraPeeks;
    const total = allPeeks + runPeeks;
    setAllPeeks(total);
    if (round > 1 && runPeeks > 0) {
      setTries((t) => t + 1);
      setPassed(sentences.map(() => true));
      setRepeatOffer(true);
      return;
    }
    next(total);
  };

  const check = (heard: string) => {
    if (heard.trim() === "") {
      setTapOnly(true);
      return;
    }
    setTried(true);
    const now = passed.map((p, i) => p || matchShare(plainText(sentences[i]), heard) >= PASS_SHARE);
    setPassed(now);
    if (now.every(Boolean)) finishRun();
  };

  const peek = () => {
    if (peeking) return;
    setPeeks((n) => n + 1);
    setPeeking(true);
    window.setTimeout(() => setPeeking(false), 3000);
  };

  const noCheck = speech.ready && (!speech.supported || tapOnly);
  const failed = tried && !done && !repeatOffer && !speech.listening && !passed.every(Boolean);

  return (
    <div className="lesson-pop space-y-3" data-testid="p12-rounds" data-round={done ? "done" : round}>
      {multi && !done && <p className="px-1 text-label font-semibold text-fg-muted">{round}-bosqich</p>}
      <Card className="max-w-[95%] !p-4 sm:!p-4">
        <p lang="en" className="text-body leading-7" aria-live="polite" data-testid="p12-round-text">
          {sentences.map((sentence, i) => (
            <span key={i} className={cx("rounded", (passed[i] || done) && "bg-good px-0.5")}>
              {roundTokens(sentence, done ? 1 : round).map((t, j) => (
                <Fragment key={j}>
                  <Word token={t} open={peeking || passed[i] || done} />{" "}
                </Fragment>
              ))}
            </span>
          ))}
        </p>
      </Card>
      {done ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex items-center gap-1 px-1 text-label font-medium" data-testid="p12-round-passed">
            <Icon name="check" size={14} /> {multi ? "3-bosqich" : `${rounds[0]}-bosqich`}
          </p>
          {stop && <StopLink />}
        </div>
      ) : repeatOffer ? (
        <div className="space-y-2" data-testid="p12-round-repeat">
          <p role="status" className="px-1 text-label text-fg-muted">
            “Ko’rish” ishlatildi. Endi ko’rmasdan yana bir marta ayting.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <PillAction icon="retry" onClick={resetRun} testId="p12-round-again">
              Ko’rishsiz yana bir marta
            </PillAction>
            {tries >= TRIES_BEFORE_CONTINUE && (
              <PillAction variant="light" icon="chevronRight" onClick={() => next(allPeeks)} testId="p12-round-continue">
                Davom etish
              </PillAction>
            )}
          </div>
        </div>
      ) : (
        speech.ready && (
          <div className="space-y-2">
            {noCheck && <HelpNotice>Har bir gapni ovoz chiqarib ayting, keyin “Hammasini aytdim” ni bosing.</HelpNotice>}
            {failed && (
              <p role="status" className="px-1 text-label text-fg-muted">
                {passed.filter(Boolean).length} / {sentences.length} gap eshitildi. Belgilanmaganlarini qayta o’qing.
              </p>
            )}
            {speech.listening && (
              <p role="status" className="flex items-center gap-2 px-1 text-label font-medium">
                <span className="size-2 animate-pulse rounded-full bg-mark" aria-hidden="true" />
                Yozilmoqda… Tugatgach “To’xtatish” ni bosing.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {round === 1 ? (
                <SpeakButton text={plainText(text)} />
              ) : (
                <PillAction variant="quiet" icon="eyeOff" onClick={peek} disabled={peeking} testId="p12-round-peek">
                  Ko’rish
                </PillAction>
              )}
              {noCheck ? (
                <PillAction icon="check" onClick={() => finishRun()} testId="p12-round-tap">
                  Hammasini aytdim
                </PillAction>
              ) : speech.listening ? (
                <PillAction icon="stop" onClick={speech.stop} testId="p12-round-stop">
                  To’xtatish
                </PillAction>
              ) : (
                <PillAction icon="mic" onClick={() => speech.start(check)} testId="p12-round-say">
                  {round === 1 ? "O’qish" : "Aytish"}
                </PillAction>
              )}
              {failed && (
                // After a failed try the student may go on (counted quietly, like a peek).
                <PillAction variant="light" icon="chevronRight" onClick={() => finishRun(1)} testId="p12-round-skip">
                  Davom etish
                </PillAction>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}

/* ───────────────────────── timed speech (free checks) ───────────────────────── */

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionCtor = new () => Recognition;
const recognitionCtor = (): RecognitionCtor | undefined => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export interface Heard {
  text: string;
  /** When each watched phrase was first heard (seconds from the start). */
  at: Record<string, number>;
}

interface TimedRun {
  active: boolean;
  base: string;
  text: string;
  at: Record<string, number>;
  watch: string[];
  t0: number;
  onEnd: (() => void) | null;
}

/** Starts one recognition into `run`; Chrome stops by itself after a silence, so it opens again until the take ends. */
function openRecognition(rec: React.RefObject<Recognition | null>, run: React.RefObject<TimedRun>, onFail: () => void): void {
  const Ctor = recognitionCtor();
  if (!Ctor) return;
  const r = new Ctor();
  r.lang = "en-GB";
  r.continuous = true;
  r.interimResults = true;
  r.onresult = (event) => {
    const s = run.current;
    const now = Array.from(event.results)
      .map((res) => res[0]?.transcript ?? "")
      .join(" ");
    s.text = `${s.base} ${now}`.trim();
    const t = (performance.now() - s.t0) / 1000;
    for (const phrase of s.watch) if (s.at[phrase] === undefined && said(s.text, phrase)) s.at[phrase] = t;
  };
  r.onerror = (event) => {
    if (event.error === "not-allowed" || event.error === "service-not-allowed" || event.error === "network" || event.error === "audio-capture") {
      run.current.active = false;
      onFail();
    }
  };
  r.onend = () => {
    const s = run.current;
    rec.current = null;
    if (s.active) {
      s.base = s.text;
      openRecognition(rec, run, onFail);
      return;
    }
    s.onEnd?.();
    s.onEnd = null;
  };
  rec.current = r;
  try {
    r.start();
  } catch {
    run.current.active = false;
    onFail();
  }
}

/**
 * The browser's speech recognition with timing: what was said and when each watched phrase was first heard (for the
 * time-mark checks). `usable` is false where there is no recognition or it failed: the lesson asks for a self-check.
 */
function useTimedSpeech() {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const run = useRef<TimedRun>({ active: false, base: "", text: "", at: {}, watch: [], t0: 0, onEnd: null });

  useEffect(() => {
    // Support can only be known in the browser, after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAvailable(Boolean(recognitionCtor()));
    const r = run.current;
    return () => {
      r.active = false;
      // The recognition running now (it is replaced while it listens), stopped when the piece goes away.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      rec.current?.stop();
    };
  }, []);

  const listen = useCallback(() => openRecognition(rec, run, () => setFailed(true)), []);

  const start = useCallback(
    (watch: string[]) => {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // Nothing playing.
      }
      run.current = { active: true, base: "", text: "", at: {}, watch, t0: performance.now(), onEnd: null };
      if (recognitionCtor()) listen();
    },
    [listen],
  );

  /** Ends listening; resolves with what was heard once the last results are in (at most ~1.5 s). */
  const stop = useCallback(
    () =>
      new Promise<Heard>((resolve) => {
        const s = run.current;
        s.active = false;
        const finish = () => resolve({ text: s.text, at: { ...s.at } });
        if (!rec.current) return finish();
        const timer = window.setTimeout(finish, 1500);
        s.onEnd = () => {
          window.clearTimeout(timer);
          finish();
        };
        rec.current.stop();
      }),
    [],
  );

  return { ready: available !== null, usable: available === true && !failed, start, stop };
}

type TakePhase = "idle" | "prep" | "speak" | "end";

export interface Take {
  seconds: number;
  heard: Heard;
  /** The browser could listen and heard something: the free check decides; otherwise the student self-checks. */
  checked: boolean;
  playback: string | null;
}

/**
 * One timed answer: an optional preparation countdown, then speaking (recorded for “Yozuvimni tinglash” and listened to
 * for the free check) until the time is up or “To’xtatish”. Starts only on a tap.
 */
function useTake({ prep, speak, watch, onEnd }: { prep: number; speak: number; watch: string[]; onEnd: (take: Take) => void }) {
  const speech = useTimedSpeech();
  const recorder = useAudioRecorder();
  const [phase, setPhase] = useState<TakePhase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const began = useRef(0);
  const ending = useRef(false);
  const latest = useRef({ onEnd, recorder, speech });
  useEffect(() => {
    latest.current = { onEnd, recorder, speech };
  });

  const end = useCallback(async () => {
    if (ending.current) return;
    ending.current = true;
    const seconds = Math.min(speak, (performance.now() - began.current) / 1000);
    setElapsed(seconds);
    setPhase("end");
    const { recorder: rec, speech: sp } = latest.current;
    const [heard, recording] = await Promise.all([sp.stop(), rec.stop().catch(() => null)]);
    const playback = recording?.blob ? URL.createObjectURL(recording.blob) : null;
    rec.discard();
    rec.releaseStream();
    latest.current.onEnd({ seconds, heard, checked: sp.usable && heard.text.trim() !== "", playback });
  }, [speak]);

  const beginSpeaking = useCallback(async () => {
    began.current = performance.now();
    setElapsed(0);
    setPhase("speak");
    const { recorder: rec, speech: sp } = latest.current;
    sp.start(watch);
    if (await rec.requestMicrophone()) rec.start();
  }, [watch]);

  useEffect(() => {
    if (phase !== "prep" && phase !== "speak") return;
    const id = window.setInterval(() => {
      const t = (performance.now() - began.current) / 1000;
      if (phase === "prep") {
        if (t >= prep) void beginSpeaking();
        else setElapsed(t);
      } else if (t >= speak) void end();
      else setElapsed(t);
    }, 200);
    return () => window.clearInterval(id);
  }, [phase, prep, speak, beginSpeaking, end]);

  const start = useCallback(() => {
    ending.current = false;
    began.current = performance.now();
    setElapsed(0);
    if (prep > 0) setPhase("prep");
    else void beginSpeaking();
  }, [prep, beginSpeaking]);

  const reset = useCallback(() => {
    ending.current = false;
    setElapsed(0);
    setPhase("idle");
  }, []);

  return { phase, elapsed, start, stop: end, reset };
}

/** A result row: ✓ on the soft green, or ! with the thin amber line. */
function Row({ ok, children, testId }: { ok: boolean; children: React.ReactNode; testId?: string }) {
  return (
    <p className={cx("flex items-start gap-2 rounded-lg px-2 py-1.5 text-body", ok ? "bg-good" : "border-l-2 border-mark")} data-testid={testId} data-ok={ok}>
      <span aria-hidden="true" className="w-3 shrink-0 font-semibold">
        {ok ? "✓" : "!"}
      </span>
      <span className="sr-only">{ok ? "Bor:" : "Yo’q:"}</span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function Hint({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="rounded-tile bg-well px-3 py-2" data-testid="p12-hint">
      <summary className="cursor-pointer text-label font-semibold">{title} ⌄</summary>
      <p className="mt-1 text-label">{children}</p>
    </details>
  );
}

function Tick({ checked, onChange, children, testId }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; testId: string }) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-body">
      <input type="checkbox" className="size-5" checked={checked} onChange={(e) => onChange(e.target.checked)} data-testid={testId} />
      {children}
    </label>
  );
}

function Clock({ label, elapsed, total }: { label: string; elapsed: number; total: number }) {
  return (
    <p className="flex items-baseline justify-between text-label text-fg-muted">
      <span className="font-medium text-fg">{label}</span>
      <span className="tabular-nums" data-testid="p12-clock">
        {formatClock(Math.floor(elapsed))} / {formatClock(total)}
      </span>
    </p>
  );
}

/* ───────────────────────── 2.5 · read against the clock ───────────────────────── */

/** The time-mark phrases listened for (2.5 and 2.6). */
const WATCH_PICTURE = ["in contrast", "difference"];

function TimedRead({ saved, onDone }: { saved?: string; onDone: (result: string) => void }) {
  const [result, setResult] = useState(() => decodeTimedRead(saved));
  const [self, setSelf] = useState<{ contrast: boolean; difference: boolean } | null>(null);
  const take = useTake({
    prep: 0,
    speak: 45,
    watch: WATCH_PICTURE,
    onEnd: (t) => {
      if (t.checked) {
        const r = { contrast: (t.heard.at["in contrast"] ?? Infinity) <= 20, difference: (t.heard.at["difference"] ?? Infinity) <= 30 };
        setResult(r);
        onDone(encodeTimedRead(r.contrast, r.difference));
      } else setSelf({ contrast: false, difference: false });
    },
  });
  const t = take.elapsed;
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p12-timed-read" data-phase={result ? "result" : self ? "selfcheck" : take.phase}>
      <Card className="!p-4 sm:!p-4">
        <p className="mb-2 text-label font-semibold text-fg-muted">Mashq · Vaqtga qarab o’qing</p>
        <p lang="en" className="text-body leading-7">
          {plainText(MODEL_A)}
        </p>
        <div className="mt-3 min-h-8">{take.phase === "speak" && t >= 30 ? <Banner text="0:30 → Farq" /> : take.phase === "speak" && t >= 15 ? <Banner text="0:15 → Ikkinchi rasm" /> : null}</div>
        <Clock label="Vaqt" elapsed={take.phase === "idle" ? 0 : t} total={45} />
        <TimeBar elapsed={take.phase === "idle" ? 0 : t} />
        {!result && !self && take.phase === "idle" && (
          <PillAction size="lg" icon="clock" className="mt-3 w-full" onClick={take.start} testId="p12-timer-start">
            Vaqtni boshlash
          </PillAction>
        )}
        {!result && !self && take.phase === "speak" && (
          <PillAction size="lg" variant="light" icon="stop" className="mt-3 w-full" onClick={() => void take.stop()} testId="p12-timer-stop">
            To’xtatish
          </PillAction>
        )}
      </Card>
      {self && !result && (
        <Card className="space-y-1 !p-4" data-testid="p12-selfcheck">
          <Tick checked={self.contrast} onChange={(v) => setSelf({ ...self, contrast: v })} testId="p12-tick-contrast">
            “In contrast” — 0:20 gacha
          </Tick>
          <Tick checked={self.difference} onChange={(v) => setSelf({ ...self, difference: v })} testId="p12-tick-difference">
            “difference” — 0:30 gacha
          </Tick>
          <PillAction
            size="lg"
            className="w-full"
            testId="p12-selfcheck-confirm"
            onClick={() => {
              setResult(self);
              onDone(encodeTimedRead(self.contrast, self.difference));
            }}
          >
            Tekshirish
          </PillAction>
        </Card>
      )}
      {result && (
        <Card className="space-y-1.5 !p-4" data-testid="p12-result">
          <Row ok={result.contrast}>“In contrast” — 0:20 gacha</Row>
          <Row ok={result.difference}>“difference” — 0:30 gacha</Row>
        </Card>
      )}
    </div>
  );
}

/* ───────────────────────── 2.6 · rasm savoli on a new pair ───────────────────────── */

function PictureTask({ saved, onDone, onReset }: { saved?: string; onDone: (result: string) => void; onReset: () => void }) {
  const [result, setResult] = useState<PictureResult | null>(() => decodePicture(saved));
  const [self, setSelf] = useState<{ both: boolean; skeleton: boolean; words: string[]; seconds: number } | null>(null);
  const [playback, setPlayback] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [wordsOpen, setWordsOpen] = useState(false);
  const skeleton = useSkeletonPeek();
  const peeks = useRef(0);
  useEffect(() => {
    peeks.current = skeleton.peeks;
  }, [skeleton.peeks]);
  useEffect(() => () => void (playback && URL.revokeObjectURL(playback)), [playback]);
  const take = useTake({
    prep: 10,
    speak: 45,
    watch: WATCH_PICTURE,
    onEnd: (t) => {
      setPlayback(t.playback);
      if (t.checked) {
        const c = checkPicture(t.heard.text);
        const r: PictureResult = { ...c, seconds: t.seconds, peeks: peeks.current, contrastAt: t.heard.at["in contrast"] ?? null };
        setResult(r);
        onDone(encodePicture(r));
      } else setSelf({ both: false, skeleton: false, words: [], seconds: t.seconds });
    },
  });
  const again = () => {
    onReset();
    setResult(null);
    setSelf(null);
    setPlayback(null);
    setListening(false);
    take.reset();
  };
  const t = take.elapsed;
  const busy = !result && !self;
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p12-picture-task" data-phase={result ? "result" : self ? "selfcheck" : take.phase}>
      {busy && (
        <Card className="!p-4 sm:!p-4">
          {take.phase === "prep" ? (
            <>
              <Clock label="Tayyorlanish" elapsed={10 - t} total={10} />
              <ProgressBar value={t / 10} label="Tayyorlanish vaqti" className="mt-2" />
            </>
          ) : (
            <>
              <div className="min-h-8">{take.phase === "speak" && t >= 30 ? <Banner text="0:30 → Farq" /> : take.phase === "speak" && t >= 15 ? <Banner text="0:15 → Ikkinchi rasm" /> : null}</div>
              <Clock label="Javobingiz" elapsed={take.phase === "speak" ? t : 0} total={45} />
              <TimeBar elapsed={take.phase === "speak" ? t : 0} />
            </>
          )}
          {take.phase === "idle" && (
            <PillAction size="lg" icon="clock" className="mt-3 w-full" onClick={take.start} testId="p12-prep-start">
              Tayyorlanishni boshlash
            </PillAction>
          )}
          {take.phase === "speak" && (
            <PillAction size="lg" variant="light" icon="stop" className="mt-3 w-full" onClick={() => void take.stop()} testId="p12-take-stop">
              To’xtatish
            </PillAction>
          )}
        </Card>
      )}
      {busy && take.phase !== "end" && (
        <div className="flex flex-wrap gap-2">
          <PillAction size="md" variant="light" onClick={skeleton.peek} disabled={skeleton.open} testId="p12-skeleton-peek">
            Skeletni ko’rish
          </PillAction>
          <PillAction size="md" variant="light" onClick={() => setWordsOpen((o) => !o)} testId="p12-words">
            So’zlar
          </PillAction>
        </div>
      )}
      {busy && skeleton.open && <GapsCard text={SKELETON_GAPS} green={SKELETON_GREEN} />}
      {busy && wordsOpen && (
        <Card className="!p-3" data-testid="p12-word-chips">
          <div className="flex flex-wrap gap-1.5" lang="en">
            {[...BETTER_WORDS.map((w) => w.better), ...PLACE_WORDS].map((w) => (
              <span key={w} className="rounded-full bg-well px-2.5 py-1 text-label">
                {w}
              </span>
            ))}
          </div>
        </Card>
      )}
      {self && !result && (
        <Card className="space-y-1 !p-4" data-testid="p12-selfcheck">
          <Tick checked={self.both} onChange={(v) => setSelf({ ...self, both: v })} testId="p12-tick-both">
            Ikkala rasm
          </Tick>
          <Tick checked={self.skeleton} onChange={(v) => setSelf({ ...self, skeleton: v })} testId="p12-tick-skeleton">
            Skelet
          </Tick>
          <p className="pt-1 text-label font-semibold">Yaxshiroq so’zlar</p>
          <div className="flex flex-wrap gap-1.5" lang="en">
            {BETTER_WORDS.map(({ better }) => {
              const on = self.words.includes(better);
              return (
                <button
                  key={better}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSelf({ ...self, words: on ? self.words.filter((w) => w !== better) : [...self.words, better] })}
                  className={cx("min-h-9 rounded-full border px-3 text-label", on ? "border-line bg-good" : "border-line bg-card")}
                  data-testid={`p12-tick-word-${better.replace(/\s+/g, "-")}`}
                >
                  {better}
                </button>
              );
            })}
          </div>
          <PillAction
            size="lg"
            className="mt-2 w-full"
            testId="p12-selfcheck-confirm"
            onClick={() => {
              const r: PictureResult = { both: self.both, skeleton: self.skeleton, words: self.words.length, seconds: self.seconds, peeks: peeks.current, contrastAt: null };
              setResult(r);
              onDone(encodePicture(r));
            }}
          >
            Tekshirish
          </PillAction>
        </Card>
      )}
      {result && (
        <Card className="space-y-1.5 !p-4" data-testid="p12-result">
          <Row ok={result.both} testId="p12-row-both">Ikkala rasm</Row>
          <Row ok={result.skeleton} testId="p12-row-skeleton">Skelet</Row>
          <Row ok={result.words >= 2} testId="p12-row-words">Yaxshiroq so’zlar: {result.words} ta</Row>
          <p className="flex items-center gap-2 px-2 pt-1 text-label text-fg-muted" data-testid="p12-row-time">
            <Icon name="clock" size={16} /> Vaqt: {formatClock(Math.round(result.seconds))} / 0:45
          </p>
          <div className="space-y-1.5 pt-1">
            {result.seconds < 30 && <Hint title="Javob biroz qisqa">Har bir rasmdagi odamlar qanday ko’rinishini ham ayting: “They appear to be…”, “they seem to be…”.</Hint>}
            {result.seconds >= 45 && <Hint title="Vaqt tugadi">Farq haqidagi gapni 0:30 da boshlang: “The most striking difference is that…”</Hint>}
            {result.contrastAt !== null && result.contrastAt > 20 && (
              <Hint title="Ikkinchi rasmga kech o’tdingiz">Birinchi rasm haqidagi gapni 0:15 gacha tugating, keyin ayting: “In contrast, the second picture shows…”</Hint>
            )}
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            {playback && (
              <PillAction size="md" variant="light" icon="play" onClick={() => setListening((v) => !v)} testId="p12-playback">
                Yozuvimni tinglash
              </PillAction>
            )}
            <PillAction size="md" variant="light" icon="retry" onClick={again} testId="p12-again">
              Qayta urinish
            </PillAction>
          </div>
          {playback && listening && <audio controls autoPlay src={playback} className="mt-2 w-full" />}
        </Card>
      )}
    </div>
  );
}

/* ───────────────────────── 3.2 · tap the type ───────────────────────── */

const TYPE_BUTTONS: Array<{ key: PatternKey; label: string }> = PATTERNS.map((p) => ({ key: p.key, label: p.label }));

function bolded(text: string): React.ReactNode {
  return text.split("**").map((part, i) => (i % 2 === 1 ? <mark key={i} className="rounded bg-good px-0.5 font-semibold text-fg">{part}</mark> : part));
}

/** A wrong pick: the right type in one line. */
const WRONG_TYPE: Record<PatternKey, string> = {
  sabab: "Bu sabab haqidagi savol.",
  tanlash: "Bu tanlash haqidagi savol.",
  ozim: "Bu o’zingiz haqingizdagi savol.",
};

function TypeQuiz({ saved, onDone }: { saved?: string; onDone: (result: string) => void }) {
  const stored = decodeQuiz(saved);
  const [set, setSet] = useState<1 | 2>(stored?.set2 != null ? 2 : 1);
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<PatternKey[]>([]);
  const [set1Score, setSet1Score] = useState<number | null>(stored?.set1 ?? null);
  const [finalScore, setFinalScore] = useState<number | null>(stored ? (stored.set2 ?? stored.set1) : null);
  const questions = set === 1 ? TYPE_SET_1 : TYPE_SET_2;
  const q = questions[index];
  const pick = picks[index];

  const next = () => {
    if (index + 1 < questions.length) return setIndex(index + 1);
    const score = picks.filter((p, i) => p === questions[i].type).length;
    if (set === 1 && score <= 3) {
      setSet1Score(score);
      setSet(2);
      setIndex(0);
      setPicks([]);
      return;
    }
    setFinalScore(score);
    onDone(set === 1 ? encodeQuiz(score, null) : encodeQuiz(set1Score ?? 0, score));
  };

  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p12-type-quiz" data-set={set}>
      {set === 2 && (
        <>
          <div className="lesson-pop flex max-w-[90%] items-start gap-2 rounded-2xl rounded-bl-md bg-card px-4 py-2.5 shadow-card" data-testid="lesson-msg">
            <p className="text-lead">Hechqisi yo’q, savol turini tanish birinchi marta qiyin. Mana oson yo’li:</p>
          </div>
          <Card className="!p-4 sm:!p-4" data-testid="p12-rule-card">
            <h2 className="mb-2 text-body font-semibold">Qanday taniymiz?</h2>
            <ul className="space-y-1.5 text-body">
              <li>why / advantages / benefits → Sabab</li>
              <li>prefer / which / … or …? → Tanlash</li>
              <li>you + last time / how often → O’zingiz haqingizda</li>
            </ul>
          </Card>
        </>
      )}
      {finalScore === null ? (
        <Card className="!p-4 sm:!p-4">
          <p className="text-label font-medium text-fg-muted" data-testid="p12-quiz-step">
            Savol {index + 1}/6
          </p>
          <p lang="en" className="mt-1 text-lead font-semibold">
            {bolded(q.text)}
          </p>
          <div className="mt-3 space-y-2">
            {TYPE_BUTTONS.map((b) => {
              const chosen = pick === b.key;
              return (
                <button
                  key={b.key}
                  type="button"
                  disabled={!!pick}
                  aria-pressed={chosen}
                  onClick={() => setPicks((ps) => [...ps.slice(0, index), b.key])}
                  data-testid={`p12-type-${b.key}`}
                  className={cx(
                    "w-full rounded-tile border px-4 py-3 text-left text-lead font-medium transition-colors disabled:cursor-not-allowed",
                    chosen && b.key === q.type ? "border-line bg-good" : chosen ? "border-mark bg-card opacity-70" : "border-line bg-card hover:bg-well",
                  )}
                >
                  {b.label}
                </button>
              );
            })}
          </div>
          {pick && (
            <div className="mt-3 space-y-2">
              {pick === q.type ? (
                <p className="flex items-center gap-2 text-body" data-testid="p12-quiz-right">
                  <Icon name="check" size={16} /> To’g’ri!
                </p>
              ) : (
                <p className="border-l-2 border-mark pl-2 text-body" data-testid="p12-quiz-wrong">
                  {WRONG_TYPE[q.type]}
                </p>
              )}
              <PillAction size="md" variant="light" icon="chevronRight" onClick={next} testId="p12-quiz-next">
                Keyingisi
              </PillAction>
            </div>
          )}
        </Card>
      ) : (
        <p className="px-1 text-lead font-semibold" data-testid="p12-quiz-score">
          {finalScore} / 6 to’g’ri
        </p>
      )}
    </div>
  );
}

/* ───────────────────────── 3.5 · one qo’shimcha savol ───────────────────────── */

const OPENINGS = PATTERNS.map((p) => p.opening);

function FollowUp({ question, questionType, saved, onDone }: { question: string; questionType: PatternKey; saved?: string; onDone: (result: string) => void }) {
  const [result, setResult] = useState<FollowUpResult | null>(() => decodeFollowUp(saved));
  const [self, setSelf] = useState<{ pattern: boolean; first: boolean; seconds: number } | null>(null);
  const [type, setType] = useState<PatternKey | null>(null);
  const skeleton = useSkeletonPeek();
  const peeks = useRef(0);
  useEffect(() => {
    peeks.current = skeleton.peeks;
  }, [skeleton.peeks]);
  const opening = patternOf(questionType).opening;
  const take = useTake({
    prep: 5,
    speak: 30,
    watch: OPENINGS,
    onEnd: (t) => {
      if (t.checked) {
        const r: FollowUpResult = { pattern: said(t.heard.text, opening), first: (t.heard.at[opening] ?? Infinity) <= 5, seconds: t.seconds, peeks: peeks.current };
        setResult(r);
        onDone(encodeFollowUp(r));
      } else setSelf({ pattern: false, first: false, seconds: t.seconds });
    },
  });
  const t = take.elapsed;
  const busy = !result && !self;
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p12-follow-up" data-phase={result ? "result" : self ? "selfcheck" : take.phase}>
      <Card className="!p-4 sm:!p-4">
        <p lang="en" className="text-lead font-semibold" data-testid="p12-question">
          “{question}”
        </p>
        {busy && take.phase === "idle" && (
          <div className="mt-3 space-y-2">
            {TYPE_BUTTONS.map((b) => (
              <button
                key={b.key}
                type="button"
                onClick={() => {
                  // The type is picked and the timer starts on this tap.
                  setType(b.key);
                  take.start();
                }}
                data-testid={`p12-type-${b.key}`}
                className="w-full rounded-tile border border-line bg-card px-4 py-3 text-left text-lead font-medium hover:bg-well"
              >
                {b.label}
              </button>
            ))}
          </div>
        )}
        {busy && type && take.phase !== "idle" && (
          <p className="mt-2 text-label text-fg-muted" data-testid="p12-picked-type">
            {patternOf(type).label}
          </p>
        )}
        {busy && take.phase === "prep" && (
          <div className="mt-3">
            <Clock label="Tayyorlanish" elapsed={5 - t} total={5} />
            <ProgressBar value={t / 5} label="Tayyorlanish vaqti" className="mt-2" />
          </div>
        )}
        {busy && take.phase === "speak" && (
          <div className="mt-3">
            <div className="min-h-8">{t >= 20 && <Banner text="0:20 → Tugating" />}</div>
            <Clock label="Javobingiz" elapsed={t} total={30} />
            <TimeBar elapsed={t} total={30} marks={[20]} />
            <PillAction size="lg" variant="light" icon="stop" className="mt-3 w-full" onClick={() => void take.stop()} testId="p12-take-stop">
              To’xtatish
            </PillAction>
          </div>
        )}
      </Card>
      {busy && (
        <PillAction size="md" variant="light" onClick={skeleton.peek} disabled={skeleton.open} testId="p12-skeleton-peek">
          Skeletni ko’rish
        </PillAction>
      )}
      {busy && skeleton.open && <SkeletonOrPatterns what="patterns" />}
      {self && !result && (
        <Card className="space-y-1 !p-4" data-testid="p12-selfcheck">
          <Tick checked={self.pattern} onChange={(v) => setSelf({ ...self, pattern: v })} testId="p12-tick-pattern">
            To’g’ri qolip
          </Tick>
          <Tick checked={self.first} onChange={(v) => setSelf({ ...self, first: v })} testId="p12-tick-first">
            Birinchi gapda javob
          </Tick>
          <PillAction
            size="lg"
            className="mt-2 w-full"
            testId="p12-selfcheck-confirm"
            onClick={() => {
              const r: FollowUpResult = { pattern: self.pattern, first: self.first, seconds: self.seconds, peeks: peeks.current };
              setResult(r);
              onDone(encodeFollowUp(r));
            }}
          >
            Tekshirish
          </PillAction>
        </Card>
      )}
      {result && (
        <Card className="space-y-1.5 !p-4" data-testid="p12-result">
          <Row ok={result.pattern} testId="p12-row-pattern">To’g’ri qolip</Row>
          <Row ok={result.first} testId="p12-row-first">Birinchi gapda javob</Row>
          <p className="flex items-center gap-2 px-2 pt-1 text-label text-fg-muted" data-testid="p12-row-time">
            <Icon name="clock" size={16} /> Vaqt: {formatClock(Math.round(result.seconds))} / 0:30
          </p>
          {result.seconds >= 30 && <Hint title="Vaqt tugadi">Birinchi gapda savolga javob bering, keyin tushuntiring. Vaqt kam bo’lsa, “For instance” gapini tashlab keting.</Hint>}
        </Card>
      )}
    </div>
  );
}
