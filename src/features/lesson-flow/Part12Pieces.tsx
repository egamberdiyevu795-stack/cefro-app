"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Card, Icon, PillAction, ProgressBar, cx } from "@/components/ds";
import { PLACEHOLDER_COPY, SELF_CHECK_COPY } from "@/content/lesson-flow/placeholder-copy";
import { useOnline } from "@/features/part2/speech";
import { track } from "@/features/speaking-practice/lib/analytics";
import type { Item, LessonContext } from "@/content/lesson-flow";
import {
  BETTER_WORDS,
  BETTER_WORDS_TASK,
  FOLLOW_WATCH,
  KEYS_TO_PASS,
  KEY_PHRASES,
  LADDER_REPEATS,
  MODEL_A,
  PAIRS,
  FULL_TASKS,
  PART12_RULES,
  PATTERNS,
  PLACE_WORDS,
  Q4,
  SKELETON_GAPS,
  SKELETON_GREEN,
  TYPE_SET_1,
  TYPE_SET_2,
  WATCH_PICTURE,
  checkFollow,
  checkPicture,
  hiddenWordSets,
  hideableWords,
  wordsOfSentence,
  decodeFull,
  decodeDrill,
  decodeFollowUp,
  decodePicture,
  decodeQuiz,
  decodeTimedRead,
  encodeDrill,
  encodeFollowUp,
  encodeFull,
  encodePicture,
  firstCount,
  fullHints,
  lesson4Result,
  patternCount,
  encodeQuiz,
  encodeTimedRead,
  markedSentences,
  patternOf,
  plainText,
  said,
  type DrillQuestion,
  segments,
  type Gloss,
  type StructureExample,
  type FollowQuestion,
  type FollowUpResult,
  type FullResult,
  type FullTaskHelp,
  type FullTaskKey,
  type PairKey,
  type Part12MapState,
  type Part12Rule,
  type Part12Piece,
  type PatternKey,
  type PictureResult,
} from "@/content/lesson-flow/part1-2-pieces";
import { firstLetterToken, hiddenToken, type Token } from "@/domain/part2/rounds";
import { studentSeed, shuffleFor } from "./shuffle";
import { DETAIL_CHIP, FoldedUz, StructureText } from "./StructurePieces";
import { matchShare, PASS_SHARE } from "@/domain/part2/speech-match";
import { formatClock } from "@/domain/part2/answer";
import { withMock } from "@/features/demo/demo-mode";
import { noteMicRefused, useSpeechCheck } from "@/features/part2/speech";
import { useAudioRecorder } from "@/features/speaking-practice/hooks/useAudioRecorder";
import { HelpNotice, NetworkStop, SpeakButton } from "./LessonHelp";
import { SelfCheckConfirm, SelfCheckIntro } from "./SelfCheck";

/*
 * Part 1.2 lessons (picture questions 4–6), in the lessons' own design language: white cards on the grey page, the soft
 * green only behind right answers and score lines, a thin amber line beside a problem, never red. Every check is free and
 * runs in this browser (its speech recognition); where it cannot listen, the student ticks the same rows (self-check).
 * Timers start only on a tap. The voice is the browser's until Umid sends recordings.
 */

/* ───────────────────────── the answer map ───────────────────────── */

const MAP_PARTS = [
  { name: "4-savol" },
  { name: "5-savol" },
  { name: "6-savol" },
] as const;

/** 4-SAVOL · 5-SAVOL · 6-SAVOL under the top bar: grey = not reached, blue = done or in progress. */
export function Part12AnswerMap({ map, parts = MAP_PARTS }: { map: readonly ("done" | "progress" | undefined)[]; parts?: readonly { name: string }[] }) {
  return (
    <ol aria-label="Javob xaritasi" className="mt-2 grid grid-cols-3 gap-1" data-testid="p12-answer-map">
      {parts.map((part, i) => {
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
    case "better-words-task":
      return <BetterWordsTask saved={saved} onDone={onDone} />;
    case "tap-phrases":
      return <TapPhrases text={p.text} targets={p.targets} need={p.need} wrong={p.wrong} right={p.right} saved={saved} onDone={onDone} />;
    case "examples":
      return <Examples examples={p.examples} green={p.green} seconds={p.seconds} saved={saved} onDone={onDone} />;
    case "drill":
      return <Drill questions={p.questions} saved={saved} onDone={onDone} />;
    case "place-words":
      return <PlaceWords />;
    case "gaps":
      return <GapsCard text={p.text} green={p.green} title={p.title} glosses={p.glosses} uz={p.uz} />;
    case "model":
      return <ModelCard text={p.text} green={p.green} seconds={p.seconds} glosses={p.glosses} />;
    case "time-marks":
      return <TimeMarks />;
    case "rounds":
      return <Ladder text={p.text} rounds={p.rounds} stop={p.stop} saved={saved} onDone={onDone} />;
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
    case "full-task":
      return <FullTaskView taskKey={p.task} help={p.help} note={p.note} saved={saved} before={lesson4Result(ctx)} onDone={onDone} onReset={onReset} />;
    case "rules":
      return <RuleCards />;
  }
}

/* ───────────────────────── static pieces ───────────────────────── */

/**
 * P1.2-B2: the picture pairs load while the student reads the lesson's first screens, so a screen with pictures never opens
 * on two empty grey boxes (on a slow connection too). The images are eager and off screen; the screen's own images then
 * come from the cache.
 */
export function PreloadPairs({ pairs = ["A", "B"] }: { pairs?: PairKey[] }) {
  return (
    <div className="hidden" aria-hidden="true" data-testid="p12-preload">
      {pairs.flatMap((pair) => PAIRS[pair].map((picture) => <Image key={picture.src} src={picture.src} alt="" width={picture.width} height={picture.height} priority />))}
    </div>
  );
}

function Pictures({ pair, label, question }: { pair: PairKey; label?: string; question?: string }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-3 sm:!p-3" data-testid="p12-pictures" data-pair={pair}>
      <div className="grid grid-cols-2 gap-2">
        {PAIRS[pair].map((picture) => (
          <Image key={picture.src} src={picture.src} alt={picture.alt} width={picture.width} height={picture.height} priority className="h-auto w-full rounded-tile bg-well" />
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

/** The two sample qo’shimcha savollar of the MISOL card (the sabab and tanlash questions of the pattern lesson, on pair A). */
const MISOL_FOLLOW_UPS = [PATTERNS[0].question, PATTERNS[1].question];

function Misol() {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p12-misol">
      <h2 className="mb-2 text-body font-semibold">MISOL</h2>
      <div className="grid grid-cols-2 gap-2">
        {PAIRS.A.map((picture) => (
          <Image key={picture.src} src={picture.src} alt={picture.alt} width={picture.width} height={picture.height} className="h-auto w-full rounded-tile bg-well" />
        ))}
      </div>
      <div className="mt-3 space-y-3 text-body">
        <div>
          <p className="font-semibold">4-savol · Rasm savoli</p>
          <p lang="en">“{Q4}”</p>
          <p className="text-label text-fg-muted">10 soniya tayyorlanish, 45 soniya rasm tasvirlashga</p>
        </div>
        <div>
          <p className="font-semibold">5 va 6-savollar esa · Qo’shimcha savollar</p>
          {MISOL_FOLLOW_UPS.map((q) => (
            <p key={q} lang="en">
              “{q}”
            </p>
          ))}
          <p className="text-label text-fg-muted">bunda 5 soniya tayyorlanib, 30 soniya gapirishingiz kerak</p>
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

/** The green phrases that appear in this text (for their speaker buttons). */
const greenIn = (text: string, green: string[]) => green.filter((g) => new RegExp(`\\b${escape(g)}\\b`, "i").test(plainText(text)));

/**
 * The skeleton or a pattern: details are purple chips (their Uzbek label inside), key phrases green and tappable for their
 * meaning, speaker buttons under the card, and a folded "O’zbekcha" row (`uz`; never passed on a speaking task).
 */
function GapsCard({ text, green, title, glosses, uz }: { text: string; green: string[]; title?: string; glosses?: Gloss[]; uz?: string }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p12-gaps">
      {title && <h2 className="mb-2 text-body font-semibold">{title}</h2>}
      <StructureText text={text} green={green} glosses={glosses} />
      <div className="mt-2 flex flex-wrap gap-1.5" lang="en">
        {greenIn(text, green).map((g) => (
          <Say key={g} text={g} />
        ))}
      </div>
      {uz && <FoldedUz text={uz} />}
    </Card>
  );
}

function ModelCard({ text, green, seconds, glosses }: { text: string; green: string[]; seconds?: number; glosses?: Gloss[] }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p12-model">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-well text-fg-muted">
          <Icon name="quote" size={16} />
        </span>
        <p className="min-w-0 flex-1 text-label font-medium text-fg-muted">Javob{seconds !== undefined && ` · ~0:${String(seconds).padStart(2, "0")}`}</p>
        <SpeakButton size="sm" text={plainText(text)} rate={0.9} testId="audio-listen" />
      </div>
      <StructureText text={text} green={green} glosses={glosses} testId="p12-model-text" className="mt-2 text-body leading-7" />
      <div className="mt-2 flex flex-wrap gap-1.5" lang="en">
        {greenIn(text, green).map((g) => (
          <Say key={g} text={g} />
        ))}
      </div>
    </Card>
  );
}

/** The 45-second bar with its two marks (0:15, 0:30); filled blue as far as `elapsed`. */
export function TimeBar({ elapsed, total = 45, marks = [15, 30] }: { elapsed: number; total?: number; marks?: number[] }) {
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
export function Banner({ text }: { text: string }) {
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
      {PATTERNS.flatMap((p) => p.structures.map((st, i) => <GapsCard key={`${p.key}-${i}`} text={st.gaps} green={st.green} title={st.opener ? `${p.label} · ${st.opener}` : p.label} />))}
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

/**
 * A run's words (the memorise ladder, A.5). Details (slots) are always visible. Skeleton words: level 1 all shown; level 2
 * the words in `hidden` (their global numbers in the text) are hidden, the rest shown; level 3 only their first letters.
 */
function roundTokens(sentence: string, level: 1 | 2 | 3, hidden: ReadonlySet<number>, offset: number): Token[] {
  return wordsOfSentence(sentence).map(({ word, slot }, j): Token => {
    if (slot || level === 1) return { word, shown: word, hidden: false, cue: slot };
    if (level === 3) return firstLetterToken(word);
    return hidden.has(offset + j) ? hiddenToken(word) : { word, shown: word, hidden: false, cue: false };
  });
}

export function Word({ token, open }: { token: Token; open: boolean }) {
  if (!token.hidden || open) return <span className={cx(token.cue && "rounded-md bg-detail-soft px-0.5 text-detail")}>{token.word}</span>;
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

const ARTICLE = /^(a|an|the)$/i;

/**
 * One sentence of a round. A detail (a run of slot words) is highlighted once as a phrase, not word by word, and a leading
 * article ("the", "a") stays outside the highlight (P1.1-U8). No space goes before , . ; : ! ? when the punctuation is its
 * own token (P1.1-B3).
 */
function RoundLine({ tokens, open, classic }: { tokens: Token[]; open: boolean; classic?: boolean }) {
  const gap = (next?: Token) => (/^[,.;:!?]/.test(next?.word ?? "") ? "" : " ");
  const nodes: React.ReactNode[] = [];
  for (let j = 0; j < tokens.length; ) {
    if (!tokens[j].cue) {
      nodes.push(
        <Fragment key={j}>
          <Word token={tokens[j]} open={open} />
          {gap(tokens[j + 1])}
        </Fragment>,
      );
      j += 1;
      continue;
    }
    let end = j;
    while (end < tokens.length && tokens[end].cue) end += 1;
    let lead = j;
    while (lead < end - 1 && ARTICLE.test(tokens[lead].word.replace(/[^\p{L}]/gu, ""))) lead += 1;
    for (let k = j; k < lead; k++) nodes.push(<Fragment key={k}>{tokens[k].word} </Fragment>);
    nodes.push(
      <Fragment key={lead}>
        <mark className={classic ? "rounded-md bg-accent/10 px-0.5 font-medium text-fg" : cx("px-0.5 font-medium", DETAIL_CHIP)} data-testid="p12-detail">
          {tokens.slice(lead, end).map((t) => t.word).join(" ")}
        </mark>
        {gap(tokens[end])}
      </Fragment>,
    );
    j = end;
  }
  return <>{nodes}</>;
}

const TRIES_BEFORE_CONTINUE = 3;

/** What a run asks for: "O’qish" (read aloud) on level 1, "Aytish" (say it) on levels 2 and 3; counted only when repeated. */
const runLabel = (level: 1 | 2 | 3, rep: number): string => `${level === 1 ? "O’qish" : "Aytish"}${LADDER_REPEATS > 1 ? ` ${rep + 1}/${LADDER_REPEATS}` : ""}`;

/**
 * The memorise ladder (A.5): each level in `rounds` is done once (20 Dec; before: 3 times): level 1 the full text read aloud,
 * level 2 about half of the skeleton words hidden (never a detail), level 3 only the first letters of the
 * skeleton words. A run counts after one pass with no peek; a run with a peek ends with “Ko’rishsiz yana bir marta”, and after
 * 3 tries “Davom etish” appears too. The speech check passes a sentence at ~80% of its words heard; where it cannot listen,
 * the student taps “Hammasini aytdim”. After level 3 a light “Yana mashq qilish” offers one more run of it. Details always stay visible; the Uzbek translation is never shown here.
 */
export function Ladder({ text, rounds, stop, saved, onDone }: { text: string; rounds: Array<1 | 2 | 3>; stop?: boolean; saved?: string; onDone: (result: string) => void }) {
  const speech = useSpeechCheck();
  const sentences = markedSentences(text);
  // Where each sentence starts in the text's word numbering (the level 2 hidden sets use it).
  const offsets = sentences.map((_, i) => sentences.slice(0, i).reduce((n, sn) => n + wordsOfSentence(sn).length, 0));
  const [plan] = useState(() => hiddenWordSets(hideableWords(text)));
  const [at, setAt] = useState(0);
  const [rep, setRep] = useState(0);
  const [done, setDone] = useState(!!saved);
  const [passed, setPassed] = useState<boolean[]>(() => sentences.map(() => false));
  const [peeks, setPeeks] = useState(0);
  const [allPeeks, setAllPeeks] = useState(0);
  const [tries, setTries] = useState(0);
  const [peeking, setPeeking] = useState(false);
  const [tried, setTried] = useState(false);
  const [tapOnly, setTapOnly] = useState(false);
  const [repeatOffer, setRepeatOffer] = useState(false);
  const [extra, setExtra] = useState(false);
  const level = rounds[at];
  const hidden = plan[rep] ?? plan[0];

  const resetRun = () => {
    setPassed(sentences.map(() => false));
    setPeeks(0);
    setTried(false);
    setRepeatOffer(false);
  };

  /** One run counted: the next run of this level, the next level, or the end. */
  const next = (total: number) => {
    if (rep + 1 < LADDER_REPEATS) {
      setRep(rep + 1);
      setTries(0);
      resetRun();
    } else if (at + 1 < rounds.length) {
      setAt(at + 1);
      setRep(0);
      setTries(0);
      resetRun();
    } else {
      setDone(true);
      setPassed(sentences.map(() => true));
      // An extra run ("Yana mashq qilish") never changes the result already kept.
      if (!extra) onDone(`peek-${total}`);
    }
  };

  const finishRun = (extraPeeks = 0) => {
    const runPeeks = peeks + extraPeeks;
    const total = allPeeks + runPeeks;
    setAllPeeks(total);
    if (level > 1 && runPeeks > 0) {
      setTries((t) => t + 1);
      setPassed(sentences.map(() => true));
      setRepeatOffer(true);
      return;
    }
    next(total);
  };

  /** "Yana mashq qilish": the last level once more, if the student wants to. */
  const practiseMore = () => {
    setExtra(true);
    setAt(rounds.length - 1);
    setRep(LADDER_REPEATS - 1);
    setTries(0);
    resetRun();
    setDone(false);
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
  const lastLevel = rounds[rounds.length - 1];

  return (
    <div className="lesson-pop space-y-3" data-testid="p12-rounds" data-round={done ? "done" : level} data-rep={done ? LADDER_REPEATS : rep + 1}>
      {!done && (
        <p className="px-1 text-label font-semibold text-fg-muted" data-testid="p12-round-counter">
          {level}-bosqich · {runLabel(level, rep)}
        </p>
      )}
      <Card className="max-w-[95%] !p-4 sm:!p-4">
        <p lang="en" className="text-body leading-7" aria-live="polite" data-testid="p12-round-text">
          {sentences.map((sentence, i) => (
            <span key={i}>
              <RoundLine tokens={roundTokens(sentence, done ? 1 : level, hidden, offsets[i])} open={peeking || passed[i] || done} />
              {/* P1.1-U8: a sentence that was said gets a tick (neutral), not a green fill. */}
              {passed[i] && !done && <Icon name="check" size={14} className="mr-1 inline align-text-bottom text-fg-muted" aria-label="Eshitildi" />}
            </span>
          ))}
        </p>
      </Card>
      {done ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex items-center gap-1 px-1 text-label font-medium" data-testid="p12-round-passed">
            <Icon name="check" size={14} /> {lastLevel}-bosqich{LADDER_REPEATS > 1 && ` · ${LADDER_REPEATS}/${LADDER_REPEATS}`}
          </p>
          {lastLevel === 3 && (
            <PillAction variant="light" icon="retry" onClick={practiseMore} testId="p12-round-more">
              Yana mashq qilish
            </PillAction>
          )}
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
                {PLACEHOLDER_COPY.missedSentences}
              </p>
            )}
            {speech.listening && (
              <p role="status" className="flex items-center gap-2 px-1 text-label font-medium">
                <span className="size-2 animate-pulse rounded-full bg-mark" aria-hidden="true" />
                Yozilmoqda… Tugatgach “To’xtatish” ni bosing.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {level === 1 ? (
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
                  {level === 1 ? "O’qish" : "Aytish"}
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

/* Part 1.1 keeps its own recall rounds: one run per level (the 9-step ladder above is Part 1.2 only). */
/** A round's words: the skeleton (or pattern) words change by round; the details (slots) always stay visible. */
function roundTokensClassic(sentence: string, round: 1 | 2 | 3): Token[] {
  return segments(sentence).flatMap((s) =>
    s.text
      .split(/\s+/)
      .filter(Boolean)
      .map((word): Token => (s.slot || round === 1 ? { word, shown: word, hidden: false, cue: s.slot } : round === 2 ? firstLetterToken(word) : hiddenToken(word))),
  );
}

/**
 * Rounds of one text, harder each time: 1 read aloud → 2 first letters → 3 hidden. A round is done after one run with no
 * peek; a run with a peek ends with “Ko’rishsiz yana bir marta”, and after 3 tries “Davom etish” appears too. The speech
 * check passes a sentence at ~80% of its words heard; where it cannot listen, the student taps “Hammasini aytdim”.
 */
export function Rounds({ text, rounds, stop, saved, onDone }: { text: string; rounds: Array<1 | 2 | 3>; stop?: boolean; saved?: string; onDone: (result: string) => void }) {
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
            <span key={i}>
              <RoundLine tokens={roundTokensClassic(sentence, done ? 1 : round)} open={peeking || passed[i] || done} classic />
              {/* P1.1-U8: a sentence that was said gets a tick (neutral), not a green fill. */}
              {passed[i] && !done && <Icon name="check" size={14} className="mr-1 inline align-text-bottom text-fg-muted" aria-label="Eshitildi" />}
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
                {PLACEHOLDER_COPY.missedSentences}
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
  /** The connection dropped twice (or the phone was offline): the words may be incomplete. */
  interrupted?: boolean;
  /** When each watched phrase was first heard (seconds from the start). */
  at: Record<string, number>;
  /** Recognition errors in this take, and how often it was reopened (diagnostics, 15 Dec). */
  errors?: string[];
  reopens?: number;
}

interface TimedRun {
  active: boolean;
  /** Recognition errors seen in this take (for the speech_check_outcome event). */
  errors: string[];
  /** How many times recognition was reopened after Chrome ended it by itself. */
  reopens: number;
  /** Network drops in this take: the first is reopened by itself (words kept), the second ends listening (STT-1). */
  drops: number;
  /** The connection cut listening short: the free check is not used for this take, the student self-checks. */
  interrupted: boolean;
  base: string;
  text: string;
  at: Record<string, number>;
  watch: string[];
  t0: number;
  onEnd: (() => void) | null;
}

function isAndroid(): boolean {
  return typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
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
    if (event.error && run.current.errors.length < 6) run.current.errors.push(event.error);
    if (event.error === "network") {
      // A weak connection is not a browser that cannot check speech: never switch the check off for the session.
      const s = run.current;
      s.drops += 1;
      if (s.drops >= 2 && !s.interrupted) {
        s.interrupted = true;
        s.active = false;
        track("speech_network_stop", { properties: { restarted: true, heard_words: s.text.trim() === "" ? 0 : s.text.trim().split(/\s+/).length } });
      }
      return;
    }
    if (event.error === "not-allowed" || event.error === "service-not-allowed" || event.error === "audio-capture") {
      run.current.active = false;
      if (event.error === "not-allowed") noteMicRefused(true);
      onFail();
    }
  };
  r.onend = () => {
    const s = run.current;
    rec.current = null;
    if (s.active) {
      s.base = s.text;
      s.reopens += 1;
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
  const run = useRef<TimedRun>({ active: false, errors: [], reopens: 0, drops: 0, interrupted: false, base: "", text: "", at: {}, watch: [], t0: 0, onEnd: null });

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
      // A refused microphone stays refused until the page is reloaded (`failed`): later takes keep the same reason.
      if (!failed) noteMicRefused(false);
      run.current = { active: true, errors: [], reopens: 0, drops: 0, interrupted: false, base: "", text: "", at: {}, watch, t0: performance.now(), onEnd: null };
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        // Offline: no free check for this take (the student self-checks); said plainly before it, logged here.
        run.current.interrupted = true;
        track("speech_network_stop", { properties: { restarted: false, offline: true, heard_words: 0 } });
      } else if (recognitionCtor()) listen();
    },
    [listen, failed],
  );

  /** Ends listening; resolves with what was heard once the last results are in (at most ~1.5 s). */
  const stop = useCallback(
    () =>
      new Promise<Heard>((resolve) => {
        const s = run.current;
        s.active = false;
        const finish = () => resolve({ text: s.text, at: { ...s.at }, interrupted: s.interrupted, errors: [...s.errors], reopens: s.reopens });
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

  return { ready: available !== null, supported: available === true, usable: available === true && !failed, start, stop };
}

type TakePhase = "idle" | "prep" | "speak" | "end";

export interface Take {
  seconds: number;
  heard: Heard;
  /** The browser could listen and heard something: the free check decides; otherwise the student self-checks. */
  checked: boolean;
  /** The connection cut the free check short (STT-1): the student self-checks, and may try again. */
  interrupted: boolean;
  playback: string | null;
}

/**
 * One timed answer: an optional preparation countdown, then speaking (recorded for “Yozuvimni tinglash” and listened to
 * for the free check) until the time is up or “To’xtatish”. Starts only on a tap.
 */
export function useTake({ prep, speak, watch, onEnd }: { prep: number; speak: number; watch: string[]; onEnd: (take: Take) => void }) {
  const speech = useTimedSpeech();
  const recorder = useAudioRecorder();
  const [phase, setPhase] = useState<TakePhase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [interrupted, setInterrupted] = useState(false);
  const online = useOnline();
  const began = useRef(0);
  const ending = useRef(false);
  const recordingToo = useRef(true);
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
    const [heard, recording] = await Promise.all([sp.stop(), recordingToo.current ? rec.stop().catch(() => null) : Promise.resolve(null)]);
    setInterrupted(Boolean(heard.interrupted));
    const playback = recording?.blob ? URL.createObjectURL(recording.blob) : null;
    rec.discard();
    rec.releaseStream();
    const checked = sp.usable && heard.text.trim() !== "" && !heard.interrupted;
    // 15 Dec (a student's screenshot: "Ovoz tekshiruvi ishlamadi" on Android): why each take ended in a self-check.
    track("speech_check_outcome", {
      properties: {
        outcome: checked ? "checked" : "self_check",
        reason: checked ? null : !sp.usable ? (sp.supported ? "failed" : "unsupported") : heard.interrupted ? "network" : "nothing_heard",
        words: heard.text.trim() === "" ? 0 : heard.text.trim().split(/\s+/).length,
        seconds: Math.round(seconds),
        errors: (heard.errors ?? []).join(",") || null,
        reopens: heard.reopens ?? 0,
        recorded_too: recordingToo.current,
      },
    });
    latest.current.onEnd({ seconds, heard, checked, interrupted: Boolean(heard.interrupted), playback });
  }, [speak]);

  const beginSpeaking = useCallback(async () => {
    began.current = performance.now();
    setElapsed(0);
    setPhase("speak");
    const { recorder: rec, speech: sp } = latest.current;
    sp.start(watch);
    // Android: Chrome's speech recognition and a recording cannot share the microphone well; with both, recognition
    // can hear nothing ("Ovoz tekshiruvi ishlamadi", 15 Dec). There, record only where recognition is not available
    // (the recording is for "Yozuvimni tinglash" in the self-check).
    recordingToo.current = !(isAndroid() && sp.usable);
    if (recordingToo.current && (await rec.requestMicrophone())) rec.start();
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
    setInterrupted(false);
    setPhase("idle");
  }, []);

  return { phase, elapsed, start, stop: end, reset, interrupted, offline: !online };
}

/** A result row: ✓ on the soft green, or ! with the thin amber line. */
export function Row({ ok, children, testId }: { ok: boolean; children: React.ReactNode; testId?: string }) {
  return (
    // Rule 4 (P1.1-U10): done = ✓ on a neutral fill; not heard = a grey dash, never orange.
    <p className={cx("flex items-start gap-2 rounded-lg px-2 py-1.5 text-body", ok ? "bg-well" : "text-fg-muted")} data-testid={testId} data-ok={ok}>
      <span aria-hidden="true" className="w-3 shrink-0 font-semibold">
        {ok ? "✓" : "–"}
      </span>
      <span className="sr-only">{ok ? "Bor:" : "Yo’q:"}</span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}

export function Hint({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="rounded-tile bg-well px-3 py-2" data-testid="p12-hint">
      <summary className="cursor-pointer text-label font-semibold">{title}</summary>
      <p className="mt-1 text-label">{children}</p>
    </details>
  );
}

export function Tick({ checked, onChange, children, testId }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; testId: string }) {
  return (
    <label className="flex min-h-11 items-start gap-3 py-1 text-body">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={checked} onChange={(e) => onChange(e.target.checked)} data-testid={testId} />
      <span className="min-w-0">
        {children}
        {/* Each self-check item: a short example line under the question (U-15; the key is the test id's last word). */}
        {SELF_CHECK_COPY.example[testId.replace(/^p1[12]-tick-/, "").replace(/-\d$/, "")] && (
          <span className="mt-0.5 block text-label text-fg-muted">{SELF_CHECK_COPY.example[testId.replace(/^p1[12]-tick-/, "").replace(/-\d$/, "")]}</span>
        )}
      </span>
    </label>
  );
}

export function Clock({ label, elapsed, total }: { label: string; elapsed: number; total: number }) {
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

function TimedRead({ saved, onDone }: { saved?: string; onDone: (result: string) => void }) {
  const [result, setResult] = useState(() => decodeTimedRead(saved));
  const [self, setSelf] = useState<{ contrast: boolean; difference: boolean } | null>(null);
  const take = useTake({
    prep: 0,
    speak: 45,
    watch: WATCH_PICTURE,
    onEnd: (t) => {
      if (t.checked) {
        const r = { contrast: (t.heard.at["in contrast"] ?? Infinity) <= 20, difference: (t.heard.at["difference"] ?? Infinity) <= 35 };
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
        {!result && !self && take.phase === "idle" && take.offline && <HelpNotice className="mt-3" testId="p12-offline">{PLACEHOLDER_COPY.offlineWarn}</HelpNotice>}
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
          <SelfCheckIntro />
          {take.interrupted && <NetworkStop kind="network" onRetry={() => {
              setSelf(null);
              take.reset();
            }} testId="p12-network" />}
          <Tick checked={self.contrast} onChange={(v) => setSelf({ ...self, contrast: v })} testId="p12-tick-contrast">
            Ikkinchi rasmga o’z vaqtida o’tdingiz
          </Tick>
          <Tick checked={self.difference} onChange={(v) => setSelf({ ...self, difference: v })} testId="p12-tick-difference">
            Farq o’z vaqtida aytildi
          </Tick>
          <SelfCheckConfirm testId="p12-selfcheck-confirm" onClick={() => {
              setResult(self);
              onDone(encodeTimedRead(self.contrast, self.difference));
            }} />
        </Card>
      )}
      {result && (
        <Card className="space-y-1.5 !p-4" data-testid="p12-result">
          {/* No times in the rows (the check still accepts “In contrast” by 0:20 and “difference” by 0:35). */}
          <Row ok={result.contrast} testId="p12-row-contrast">Ikkinchi rasmga o’z vaqtida o’tdingiz</Row>
          <Row ok={result.difference} testId="p12-row-difference-timed">Farq o’z vaqtida aytildi</Row>
        </Card>
      )}
    </div>
  );
}

/* ───────────────────────── 2.6 · rasm savoli on a new pair ───────────────────────── */

function PictureTask({ saved, onDone, onReset }: { saved?: string; onDone: (result: string) => void; onReset: () => void }) {
  const [result, setResult] = useState<PictureResult | null>(() => decodePicture(saved));
  const [self, setSelf] = useState<{ both: boolean; keys: string[]; words: string[]; seconds: number } | null>(null);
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
        const r: PictureResult = { both: c.both, keys: c.keys, words: c.words, seconds: t.seconds, peeks: peeks.current, contrastAt: t.heard.at["in contrast"] ?? null };
        setResult(r);
        onDone(encodePicture(r));
      } else setSelf({ both: false, keys: [], words: [], seconds: t.seconds });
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
          {take.phase === "idle" && take.offline && <HelpNotice className="mt-3" testId="p12-offline">{PLACEHOLDER_COPY.offlineWarn}</HelpNotice>}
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
          <SelfCheckIntro playback={playback} />
          {take.interrupted && <NetworkStop kind="network" onRetry={again} testId="p12-network" />}
          <Tick checked={self.both} onChange={(v) => setSelf({ ...self, both: v })} testId="p12-tick-both">
            Ikkala rasm
          </Tick>
          <p className="pt-1 text-label font-semibold">Skelet: kalit iboralar</p>
          <div className="flex flex-wrap gap-1.5" lang="en">
            {KEY_PHRASES.map(({ label }) => {
              const on = self.keys.includes(label);
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSelf({ ...self, keys: on ? self.keys.filter((k) => k !== label) : [...self.keys, label] })}
                  className={cx("min-h-9 rounded-full border px-3 text-label", on ? "border-fg bg-well" : "border-line bg-card")}
                  data-testid={`p12-tick-key-${label.replace(/[^a-z]+/gi, "-").toLowerCase()}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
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
                  className={cx("min-h-9 rounded-full border px-3 text-label", on ? "border-fg bg-well" : "border-line bg-card")}
                  data-testid={`p12-tick-word-${better.replace(/\s+/g, "-")}`}
                >
                  {better}
                </button>
              );
            })}
          </div>
          <SelfCheckConfirm testId="p12-selfcheck-confirm" onClick={() => {
              const r: PictureResult = { both: self.both, keys: self.keys.length, words: self.words.length, seconds: self.seconds, peeks: peeks.current, contrastAt: null };
              setResult(r);
              onDone(encodePicture(r));
            }} />
        </Card>
      )}
      {result && (
        <Card className="space-y-1.5 !p-4" data-testid="p12-result">
          <Row ok={result.both} testId="p12-row-both">Ikkala rasm</Row>
          <Row ok={result.keys >= KEYS_TO_PASS} testId="p12-row-skeleton">Skelet: {result.keys} / 6 kalit ibora</Row>
          <Row ok={result.words >= 2} testId="p12-row-words">Yaxshiroq so’zlar: {result.words} ta</Row>
          <p className="flex items-center gap-2 px-2 pt-1 text-label text-fg-muted" data-testid="p12-row-time">
            <Icon name="clock" size={16} /> Vaqt: {formatClock(Math.round(result.seconds))} / 0:45
          </p>
          {result.peeks > 0 && (
            <p className="border-l-2 border-mark px-2 text-body" data-testid="p12-picture-peeked">
              Imtihonda bu tugma bo’lmaydi. Keyingi safar qaramasdan urinib ko’ring.
            </p>
          )}
          <div className="space-y-1.5 pt-1">
            {result.seconds < 30 && <Hint title="Javob biroz qisqa bo’lib qolsa">Har bir rasmdagi odamlar qanday ko’rinishini ham ayting: “They appear to be…”, “they seem to be…”.</Hint>}
            {result.seconds >= 45 && <Hint title="Vaqt tugab qolmasligi uchun">Farq haqidagi gapni 0:30 da boshlang: “The most striking difference is that…”</Hint>}
            {result.contrastAt !== null && result.contrastAt > 20 && (
              <Hint title="Ikkinchi rasmga kech o’tish muammosi bo’lsa">Birinchi rasm haqidagi gapni 0:15 gacha tugating, keyin ayting: “In contrast, the second picture shows…”</Hint>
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
              <li>prefer / which / better / … or …? → Tanlash</li>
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
                    chosen && b.key === q.type ? "border-fg bg-well" : chosen ? "border-mark bg-card opacity-70" : "border-line bg-card hover:bg-well",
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
        <div className="space-y-2" data-testid="p12-quiz-end">
          <p className="px-1 text-lead font-semibold" data-testid="p12-quiz-score">
            {finalScore} / 6 to’g’ri
          </p>
          {/* Rule 4: a finished quiz keeps its content: each question with its type and whether it was right. */}
          {questions.map((question, i) => (
            <Card key={i} className="space-y-1.5 !p-4 sm:!p-4" data-testid={`p12-quiz-review-${i}`}>
              <p lang="en" className="text-body font-semibold">
                {bolded(question.text)}
              </p>
              {picks[i] ? (
                <Row ok={picks[i] === question.type}>{TYPE_BUTTONS.find((b) => b.key === question.type)?.label}</Row>
              ) : (
                <p className="px-2 text-label text-fg-muted">{TYPE_BUTTONS.find((b) => b.key === question.type)?.label}</p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── 3.5 · one qo’shimcha savol ───────────────────────── */

function FollowUp({ question, questionType, saved, onDone }: { question: string; questionType: PatternKey; saved?: string; onDone: (result: string) => void }) {
  const [result, setResult] = useState<FollowUpResult | null>(() => decodeFollowUp(saved));
  const [self, setSelf] = useState<{ pattern: boolean; first: boolean; seconds: number } | null>(null);
  const [type, setType] = useState<PatternKey | null>(null);
  const skeleton = useSkeletonPeek();
  const peeks = useRef(0);
  useEffect(() => {
    peeks.current = skeleton.peeks;
  }, [skeleton.peeks]);
  const take = useTake({
    prep: 5,
    speak: 30,
    watch: FOLLOW_WATCH,
    onEnd: (t) => {
      if (t.checked) {
        const c = checkFollow(t.heard.text, t.heard.at, question, questionType);
        const r: FollowUpResult = { pattern: c.pattern, first: c.first, seconds: t.seconds, peeks: peeks.current };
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
        {busy && take.phase === "idle" && take.offline && <HelpNotice className="mt-3" testId="p12-offline">{PLACEHOLDER_COPY.offlineWarn}</HelpNotice>}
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
          <SelfCheckIntro />
          {take.interrupted && <NetworkStop kind="network" onRetry={() => {
              setSelf(null);
              take.reset();
            }} testId="p12-network" />}
          <Tick checked={self.pattern} onChange={(v) => setSelf({ ...self, pattern: v })} testId="p12-tick-pattern">
            To’g’ri qolip
          </Tick>
          <Tick checked={self.first} onChange={(v) => setSelf({ ...self, first: v })} testId="p12-tick-first">
            Birinchi gapda javob
          </Tick>
          <SelfCheckConfirm testId="p12-selfcheck-confirm" onClick={() => {
              const r: FollowUpResult = { pattern: self.pattern, first: self.first, seconds: self.seconds, peeks: peeks.current };
              setResult(r);
              onDone(encodeFollowUp(r));
            }} />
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

/* ───────────────────────── lessons 4 and 6 · a whole Part 1.2 ───────────────────────── */

const QUESTION_LABELS = ["Rasm savoli (4)", "Qo’shimcha savol (5)", "Qo’shimcha savol (6)"] as const;
const SPEAK_SECONDS = [45, 30, 30] as const;

/** A chat message drawn by a piece (the lesson's own bubble). */
function Bubble({ children, testId }: { children: React.ReactNode; testId?: string }) {
  return (
    <div className="lesson-pop flex max-w-[90%] items-start gap-2 rounded-2xl rounded-bl-md bg-card px-4 py-2.5 shadow-card" data-testid={testId ?? "lesson-msg"}>
      <p className="text-lead">{children}</p>
    </div>
  );
}

/**
 * Reads one question with the browser's voice, then goes on. Never waits for ever: where there is no voice, or the
 * browser never reports the end, it goes on after about the time the question takes to read.
 */
function useReadAloud() {
  const timer = useRef<number | undefined>(undefined);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      window.clearTimeout(timer.current);
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // Nothing playing.
      }
    };
  }, []);
  return useCallback((text: string, then: () => void) => {
    window.clearTimeout(timer.current);
    let called = false;
    const go = () => {
      if (called || !alive.current) return;
      called = true;
      window.clearTimeout(timer.current);
      then();
    };
    // About 14 characters a second at rate 0.9, plus a moment.
    timer.current = window.setTimeout(go, Math.max(2000, (text.length / 14 / 0.9) * 1000 + 1200));
    try {
      if (!("speechSynthesis" in window)) return go();
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-GB";
      u.rate = 0.9;
      u.onend = go;
      u.onerror = go;
      window.speechSynthesis.speak(u);
    } catch {
      go();
    }
  }, []);
}

type PicCheck = FullResult["pic"];
type FollowCheck = FullResult["f5"];

const checkPictureTake = (take: Take): PicCheck => ({
  ...checkPicture(take.heard.text),
  seconds: take.seconds,
  onTime: (take.heard.at["in contrast"] ?? Infinity) <= 20,
  difference: said(take.heard.text, "difference"),
});

function checkFollowTake(take: Take, q: FollowQuestion): FollowCheck {
  return { ...checkFollow(take.heard.text, take.heard.at, q.text, q.type), seconds: take.seconds };
}

const FULL_OPENINGS = FOLLOW_WATCH;

interface SelfRows {
  pic?: { both: boolean; skeleton: boolean; words: string[]; onTime: boolean; difference: boolean };
  f5?: { pattern: boolean; first: boolean };
  f6?: { pattern: boolean; first: boolean };
}

/**
 * Lessons 4 and 6: a whole Part 1.2, as in the exam. Starts on “Boshlash”; each question is read aloud (the browser's
 * voice) and shown → its preparation countdown → recording starts by itself with its timer → the next question follows
 * by itself. The answer map fills 4-SAVOL → 5-SAVOL → 6-SAVOL. “Skeletni ko’rish” is one tap away (counted). The free
 * check reads the structure (where the browser cannot listen, the student ticks the same rows); the result is 4.3, or
 * for the final test 6.3 (next to lesson 4).
 */
function FullTaskView({
  taskKey,
  help,
  note,
  saved,
  before,
  onDone,
  onReset,
}: {
  taskKey: FullTaskKey;
  help: FullTaskHelp;
  note?: string;
  saved?: string;
  before: FullResult | null;
  onDone: (result: string) => void;
  onReset: () => void;
}) {
  const task = FULL_TASKS[taskKey];
  const final = help === "final";
  const follow = [task.q5, task.q6] as const;
  const questions = [Q4, task.q5.text, task.q6.text];
  const [result, setResult] = useState<FullResult | null>(() => decodeFull(saved));
  // -1: not started; 0–2: the question being asked; 3: all three asked.
  const [stage, setStage] = useState(-1);
  const [reading, setReading] = useState(false);
  const [self, setSelf] = useState<SelfRows | null>(null);
  const [playback, setPlayback] = useState<Array<string | null>>([]);
  const [listening, setListening] = useState(false);
  const [wordsOpen, setWordsOpen] = useState(false);
  const takes = useRef<Array<Take | null>>([null, null, null]);
  const auto = useRef<{ pic: PicCheck | null; f5: FollowCheck | null; f6: FollowCheck | null }>({ pic: null, f5: null, f6: null });
  const skeleton = useSkeletonPeek();
  const peeks = useRef(0);
  useEffect(() => {
    peeks.current = skeleton.peeks;
  }, [skeleton.peeks]);
  useEffect(() => () => playback.forEach((url) => url && URL.revokeObjectURL(url)), [playback]);
  const read = useReadAloud();

  const finish = () => {
    const [a, b, c] = takes.current;
    const pic = a?.checked ? checkPictureTake(a) : null;
    const f5 = b?.checked ? checkFollowTake(b, task.q5) : null;
    const f6 = c?.checked ? checkFollowTake(c, task.q6) : null;
    if (pic && f5 && f6) {
      const r: FullResult = { pic, f5, f6, peeks: peeks.current };
      setResult(r);
      onDone(encodeFull(r));
      return;
    }
    auto.current = { pic, f5, f6 };
    setSelf({
      pic: pic ? undefined : { both: false, skeleton: false, words: [], onTime: false, difference: false },
      f5: f5 ? undefined : { pattern: false, first: false },
      f6: f6 ? undefined : { pattern: false, first: false },
    });
  };

  const after = (i: number, take: Take) => {
    takes.current[i] = take;
    setPlayback((list) => {
      const next = [...list];
      next[i] = take.playback;
      return next;
    });
    if (i < 2) ask(i + 1);
    else {
      setStage(3);
      finish();
    }
  };
  const runs = [
    useTake({ prep: 10, speak: 45, watch: WATCH_PICTURE, onEnd: (take) => after(0, take) }),
    useTake({ prep: 5, speak: 30, watch: FULL_OPENINGS, onEnd: (take) => after(1, take) }),
    useTake({ prep: 5, speak: 30, watch: FULL_OPENINGS, onEnd: (take) => after(2, take) }),
  ];

  function ask(i: number) {
    setStage(i);
    setReading(true);
    read(questions[i], () => {
      setReading(false);
      runs[i].start();
    });
  }

  const start = () => {
    takes.current = [null, null, null];
    ask(0);
  };
  const again = () => {
    onReset();
    setResult(null);
    setSelf(null);
    setPlayback([]);
    setListening(false);
    setStage(-1);
    for (const run of runs) run.reset();
  };
  const confirmSelf = () => {
    if (!self) return;
    const [a, b, c] = takes.current;
    const pic: PicCheck = auto.current.pic ?? {
      both: !!self.pic?.both,
      skeleton: !!self.pic?.skeleton,
      words: self.pic?.words.length ?? 0,
      seconds: a?.seconds ?? 0,
      onTime: !!self.pic?.onTime,
      difference: !!self.pic?.difference,
    };
    const f5: FollowCheck = auto.current.f5 ?? { pattern: !!self.f5?.pattern, first: !!self.f5?.first, seconds: b?.seconds ?? 0 };
    const f6: FollowCheck = auto.current.f6 ?? { pattern: !!self.f6?.pattern, first: !!self.f6?.first, seconds: c?.seconds ?? 0 };
    const r: FullResult = { pic, f5, f6, peeks: peeks.current };
    setResult(r);
    onDone(encodeFull(r));
  };

  const busy = !result && !self;
  const asking = stage >= 0 && stage < 3;
  const run = asking ? runs[stage] : null;
  const t = run?.elapsed ?? 0;
  const map: Part12MapState = [0, 1, 2].map((i) => (result || self || stage > i ? "done" : stage === i ? "progress" : undefined)) as Part12MapState;
  const words = [...BETTER_WORDS.map((w) => w.better), ...PLACE_WORDS];
  const chips = (
    <Card className="!p-3" data-testid="p12-word-chips">
      <p className="mb-1.5 text-label font-semibold text-fg-muted" data-testid="p12-word-chips-title">
        {PLACEHOLDER_COPY.wordChipsTitle}
      </p>
      <div className="flex flex-wrap gap-1.5" lang="en">
        {words.map((w) => (
          <span key={w} className="rounded-full bg-well px-2.5 py-1 text-label">
            {w}
          </span>
        ))}
      </div>
    </Card>
  );

  return (
    <div
      className="lesson-pop max-w-[95%] space-y-3"
      data-testid="p12-full-task"
      data-task={taskKey}
      data-help={help}
      data-phase={result ? "result" : self ? "selfcheck" : stage < 0 ? "idle" : stage}
      data-run={reading ? "read" : (run?.phase ?? "")}
    >
      {busy && stage < 0 && runs[0].offline && <HelpNotice testId="p12-offline">{PLACEHOLDER_COPY.offlineWarn}</HelpNotice>}
      {busy && help === "easy" && chips}
      {busy && (
        <Card className="!p-4 sm:!p-4">
          <Part12AnswerMap map={map} />
          {asking && (
            <div className="mt-3" data-testid="p12-full-question" data-index={stage}>
              <p className="text-label font-medium text-fg-muted">{QUESTION_LABELS[stage]}</p>
              <p lang="en" className="mt-0.5 flex items-start gap-2 text-lead font-semibold" data-testid="p12-question">
                <span>“{questions[stage]}”</span>
                {reading && <Icon name="sound" size={18} className="mt-1 shrink-0 animate-pulse text-fg-muted" />}
              </p>
              {help === "easy" && stage > 0 && (
                <p className="mt-1 text-label text-fg-muted" data-testid="p12-question-type">
                  {patternOf(follow[stage - 1].type).label}
                </p>
              )}
            </div>
          )}
          {run?.phase === "prep" && (
            <div className="mt-3">
              <Clock label="Tayyorlanish" elapsed={(stage === 0 ? 10 : 5) - t} total={stage === 0 ? 10 : 5} />
              <ProgressBar value={t / (stage === 0 ? 10 : 5)} label="Tayyorlanish vaqti" className="mt-2" />
            </div>
          )}
          {run?.phase === "speak" && (
            <div className="mt-3">
              <div className="min-h-8">
                {!final &&
                  (stage === 0 ? (
                    t >= 30 ? <Banner text="0:30 → Farq" /> : t >= 15 ? <Banner text="0:15 → Ikkinchi rasm" /> : null
                  ) : t >= 20 ? (
                    <Banner text="0:20 → Tugating" />
                  ) : null)}
              </div>
              <Clock label="Javobingiz" elapsed={t} total={SPEAK_SECONDS[stage]} />
              <TimeBar elapsed={t} total={SPEAK_SECONDS[stage]} marks={final ? [] : stage === 0 ? [15, 30] : [20]} />
              <PillAction size="lg" variant="light" icon="stop" className="mt-3 w-full" onClick={() => void run.stop()} testId="p12-take-stop">
                To’xtatish
              </PillAction>
            </div>
          )}
          {stage < 0 && (
            <PillAction size="lg" icon="chevronRight" className="mt-3 w-full" onClick={start} testId="p12-full-start">
              Boshlash
            </PillAction>
          )}
        </Card>
      )}
      {busy && (
        <div className="flex flex-wrap gap-2">
          <PillAction size="md" variant="light" onClick={skeleton.peek} disabled={skeleton.open} testId="p12-skeleton-peek">
            Skeletni ko’rish
          </PillAction>
          {help === "normal" && (
            <PillAction size="md" variant="light" onClick={() => setWordsOpen((o) => !o)} testId="p12-words">
              So’zlar
            </PillAction>
          )}
        </div>
      )}
      {busy && skeleton.open && (
        <div className="space-y-2">
          <SkeletonOrPatterns what="skeleton" />
          <SkeletonOrPatterns what="patterns" />
        </div>
      )}
      {busy && help === "normal" && wordsOpen && chips}

      {self && !result && (
        <Card className="space-y-1 !p-4" data-testid="p12-selfcheck">
          <SelfCheckIntro />
          {runs.some((run) => run.interrupted) && <NetworkStop kind="network" onRetry={again} testId="p12-network" />}
          {self.pic && (
            <div data-testid="p12-self-4">
              <p className="pt-1 text-label font-semibold">{QUESTION_LABELS[0]}</p>
              <Tick checked={self.pic.both} onChange={(v) => setSelf({ ...self, pic: { ...self.pic!, both: v } })} testId="p12-tick-both">
                Ikkala rasm
              </Tick>
              <Tick checked={self.pic.skeleton} onChange={(v) => setSelf({ ...self, pic: { ...self.pic!, skeleton: v } })} testId="p12-tick-skeleton">
                Skelet
              </Tick>
              {final && (
                <>
                  <Tick checked={self.pic.onTime} onChange={(v) => setSelf({ ...self, pic: { ...self.pic!, onTime: v } })} testId="p12-tick-ontime">
                    Ikkinchi rasmga o’z vaqtida o’tdingiz
                  </Tick>
                  <Tick checked={self.pic.difference} onChange={(v) => setSelf({ ...self, pic: { ...self.pic!, difference: v } })} testId="p12-tick-difference">
                    Farq aytildi
                  </Tick>
                </>
              )}
              <p className="pt-1 text-label font-semibold">Yaxshiroq so’zlar</p>
              <div className="flex flex-wrap gap-1.5" lang="en">
                {BETTER_WORDS.map(({ better }) => {
                  const on = self.pic!.words.includes(better);
                  return (
                    <button
                      key={better}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setSelf({ ...self, pic: { ...self.pic!, words: on ? self.pic!.words.filter((w) => w !== better) : [...self.pic!.words, better] } })}
                      className={cx("min-h-9 rounded-full border px-3 text-label", on ? "border-fg bg-well" : "border-line bg-card")}
                      data-testid={`p12-tick-word-${better.replace(/\s+/g, "-")}`}
                    >
                      {better}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {(["f5", "f6"] as const).map((k, i) => {
            const rows = self[k];
            if (!rows) return null;
            return (
              <div key={k} data-testid={`p12-self-${i + 5}`}>
                <p className="pt-2 text-label font-semibold">{QUESTION_LABELS[i + 1]}</p>
                <Tick checked={rows.pattern} onChange={(v) => setSelf({ ...self, [k]: { ...rows, pattern: v } })} testId={`p12-tick-pattern-${i + 5}`}>
                  To’g’ri qolip
                </Tick>
                <Tick checked={rows.first} onChange={(v) => setSelf({ ...self, [k]: { ...rows, first: v } })} testId={`p12-tick-first-${i + 5}`}>
                  Birinchi gapda javob
                </Tick>
              </div>
            );
          })}
          <SelfCheckConfirm testId="p12-selfcheck-confirm" onClick={confirmSelf} />
        </Card>
      )}

      {result && (
        <>
          {final ? <FinalResult now={result} before={before} task={taskKey} /> : <FullResultCard r={result} task={taskKey} />}
          <Bubble>Bu tekshiruv javobingiz tuzilishini ko’radi. Grammatika va lug’atingizni baholamaydi.</Bubble>
          <div className="flex flex-wrap gap-2">
            {playback.some(Boolean) && (
              <PillAction size="md" variant="light" icon="play" onClick={() => setListening((v) => !v)} testId="p12-playback">
                Yozuvimni tinglash
              </PillAction>
            )}
            <PillAction size="md" variant="light" icon="retry" onClick={again} testId="p12-again">
              Qayta urinish
            </PillAction>
          </div>
          {listening && (
            <Card className="space-y-2 !p-3" data-testid="p12-recordings">
              {playback.map((src, i) =>
                src ? (
                  <div key={i}>
                    <p className="text-label font-medium text-fg-muted">{QUESTION_LABELS[i]}</p>
                    <audio controls src={src} className="mt-1 w-full" />
                  </div>
                ) : null,
              )}
            </Card>
          )}
          {note && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex items-center gap-1 px-1 text-label font-medium" data-testid="p12-task-note">
                <Icon name="check" size={14} /> {note}
              </p>
              <StopLink />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Hints({ r, task }: { r: FullResult; task: FullTaskKey }) {
  const hints = fullHints(r, FULL_TASKS[task]);
  if (hints.length === 0) return null;
  return (
    <div className="space-y-1.5 pt-1">
      {hints.map((h, i) => (
        <Hint key={i} title={h.title}>
          {h.text}
        </Hint>
      ))}
    </div>
  );
}

function TimeLine({ seconds, total }: { seconds: number; total: number }) {
  return (
    <p className="flex items-center gap-2 px-2 pt-0.5 text-label text-fg-muted" data-testid="p12-row-time">
      <Icon name="clock" size={16} /> {formatClock(Math.round(seconds))} / {formatClock(total)}
    </p>
  );
}

/** 4.3: the result of a whole answer, question by question, with the hints for every “!”. */
function FullResultCard({ r, task }: { r: FullResult; task: FullTaskKey }) {
  return (
    <>
      <Bubble>Mana javobingiz:</Bubble>
      <Card className="space-y-3 !p-4" data-testid="p12-full-result">
        <section className="space-y-1.5" data-testid="p12-result-4">
          <h3 className="text-label font-semibold text-fg-muted">{QUESTION_LABELS[0]}</h3>
          <Row ok={r.pic.both} testId="p12-row-both">Ikkala rasm</Row>
          <Row ok={r.pic.skeleton} testId="p12-row-skeleton">Skelet</Row>
          <TimeLine seconds={r.pic.seconds} total={45} />
        </section>
        {([r.f5, r.f6] as const).map((f, i) => (
          <section key={i} className="space-y-1.5" data-testid={`p12-result-${i + 5}`}>
            <h3 className="text-label font-semibold text-fg-muted">{QUESTION_LABELS[i + 1]}</h3>
            <Row ok={f.pattern} testId={`p12-row-pattern-${i + 5}`}>To’g’ri qolip</Row>
            <Row ok={f.first} testId={`p12-row-first-${i + 5}`}>Birinchi gapda javob</Row>
            <TimeLine seconds={f.seconds} total={30} />
          </section>
        ))}
        <section className="space-y-1" data-testid="p12-result-all">
          <h3 className="text-label font-semibold text-fg-muted">Hammasi</h3>
          <p className="px-2 text-body">
            Yaxshiroq so’zlar: {r.pic.words} ta · Skeletga qaradingiz: {r.peeks} marta
          </p>
        </section>
        <Hints r={r} task={task} />
      </Card>
    </>
  );
}

const mark = (ok: boolean) => (ok ? "✓" : "!");
const timesOf = (r: FullResult) => [r.pic.seconds, r.f5.seconds, r.f6.seconds].map((s) => formatClock(Math.round(s))).join(" · ");

/** 6.3: the final test's result next to lesson 4's first whole answer (only the final column when lesson 4 was skipped). */
function FinalResult({ now, before, task }: { now: FullResult; before: FullResult | null; task: FullTaskKey }) {
  const rows: Array<{ label: string; cell: (r: FullResult) => string }> = [
    { label: "Ikkala rasm (rasm savoli)", cell: (r) => mark(r.pic.both) },
    { label: "To’g’ri qolip (qo’shimcha savollar)", cell: (r) => `${patternCount(r)} / 2` },
    { label: "Birinchi gapda javob", cell: (r) => `${firstCount(r)} / 2` },
    { label: "Yaxshiroq so’zlar", cell: (r) => `${r.pic.words} ta` },
    { label: "Vaqtdan foydalanish", cell: timesOf },
    { label: "Skeletga qaradingiz", cell: (r) => `${r.peeks} marta` },
  ];
  return (
    <>
      <Bubble>{before ? "Mana natijangiz, 4-darsdagi birinchi to’liq javobingiz bilan yonma-yon:" : "Mana javobingiz:"}</Bubble>
      <Card className="space-y-3 !p-4" data-testid="p12-final-result">
        <table className="w-full text-left text-label" data-testid="p12-compare">
          <thead>
            <tr className="text-fg-muted">
              <th className="py-1 pr-2 font-medium" />
              {before && <th className="px-2 py-1 font-medium">4-dars</th>}
              <th className="px-2 py-1 font-medium">Yakuniy sinov</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-line">
                <th scope="row" className="py-1.5 pr-2 font-medium">
                  {row.label}
                </th>
                {before && <td className="px-2 py-1.5 tabular-nums text-fg-muted">{row.cell(before)}</td>}
                <td className="px-2 py-1.5 font-semibold tabular-nums">{row.cell(now)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="space-y-1.5">
          <Row ok={now.pic.onTime} testId="p12-row-ontime">Ikkinchi rasmga o’z vaqtida o’tdingiz</Row>
          <Row ok={now.pic.difference} testId="p12-row-difference">Farq aytildi</Row>
        </div>
        {now.peeks > 0 && (
          <p className="border-l-2 border-mark px-2 text-body" data-testid="p12-final-peeked">
            Imtihonda bu tugma bo’lmaydi. Keyingi safar qaramasdan urinib ko’ring.
          </p>
        )}
        <Hints r={now} task={task} />
      </Card>
    </>
  );
}

/* ───────────────────────── lesson 5 · exam-day rules ───────────────────────── */

const RULE_ICONS: Record<string, "clock" | "layers" | "retry" | "mic" | "quote" | "info" | "book"> = {
  contrast: "clock",
  difference: "clock",
  finish: "clock",
  cut: "clock",
  unsure: "info",
  type: "quote",
  unclear: "info",
  forgot: "retry",
  grammar: "mic",
  prep: "book",
  early: "layers",
};

/** 5.1: the rule cards (the same cards as Parts 2 and 3); tapping one opens its sheet on the same screen. */
function RuleCards() {
  const [open, setOpen] = useState<string | null>(null);
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const rule = PART12_RULES.find((r) => r.id === open);
  return (
    <>
      <ul className="lesson-pop grid w-full grid-cols-1 gap-2" data-testid="rule-cards">
        {PART12_RULES.map((r) => (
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
                <Icon name={RULE_ICONS[r.id] ?? "info"} size={18} />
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

/** The English words as spoken (no “…”, the “/” between two phrases as a pause). */
const spoken = (words: string) => words.replace(/…/g, "").replace(/\s*\/\s*/g, ", ").trim();

/**
 * 5.2: one rule opened. The fix as a message, the exact English words in a card (speaker button), the amber consequence
 * line, “Misolni tinglash” (the example plays under its pictures and question), “Mashq: gapni ayting” (a free speech
 * check; where the browser cannot listen, the student's “Aytdim” counts), and “Yopish”.
 */
export function RuleSheet12({ rule, onClose }: { rule: Pick<Part12Rule, "title" | "fix" | "words" | "consequence" | "example"> & { question?: string }; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const speech = useSpeechCheck();
  const [phase, setPhase] = useState<"idle" | "listening" | "done">("idle");
  const [ok, setOk] = useState(false);
  const heard = useRef<string | null>(null);
  const stopRequested = useRef(false);
  const judged = useRef(false);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const judge = (text: string | null) => {
    if (judged.current) return;
    judged.current = true;
    setOk(!text?.trim() ? true : matchShare(spoken(rule.words ?? ""), text) >= PASS_SHARE);
    setPhase("done");
  };
  const startSay = () => {
    heard.current = null;
    stopRequested.current = false;
    judged.current = false;
    if (speech.supported) {
      speech.start((text) => {
        heard.current = text;
        if (stopRequested.current) judge(text);
      });
    }
    setPhase("listening");
  };
  const stopSay = () => {
    stopRequested.current = true;
    if (!speech.supported) return judge(null);
    if (heard.current !== null) return judge(heard.current);
    speech.stop();
    // Some browsers never report the end: do not wait for ever.
    window.setTimeout(() => judge(heard.current), 1500);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-fg/30 sm:items-center" data-testid="rule-sheet">
      <div role="dialog" aria-modal="true" aria-label={rule.title} className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-t-2xl bg-card shadow-card sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between px-4 pt-3">
          <h2 className="text-title font-semibold">{rule.title}</h2>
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
        <div className="space-y-3 overflow-y-auto px-4 pb-5">
          <p className="rounded-2xl rounded-bl-md bg-well px-4 py-2.5 text-lead" data-testid="rule-fix">
            {rule.fix}
          </p>
          {rule.words && (
            <Card className="w-full !p-4 sm:!p-4" data-testid="rule-words">
              <div className="flex items-start gap-2">
                <p lang="en" className="min-w-0 flex-1 text-body italic">
                  {rule.words}
                </p>
                <SpeakButton size="sm" variant="quiet" text={spoken(rule.words)} rate={0.85} testId="p12-say">
                  {" "}
                </SpeakButton>
              </div>
            </Card>
          )}
          {rule.consequence && (
            <p data-testid="rule-consequence" className="rounded-tile border-l-2 border-mark bg-well px-3 py-2 text-label">
              {rule.consequence}
            </p>
          )}
          {rule.words && (rule.example || rule.question) && (
            <div className="space-y-2" data-testid="rule-example">
              {rule.example ? (
                <Pictures pair={rule.example.pair} label={rule.example.label} question={rule.example.question} />
              ) : (
                <Card className="w-full !p-4 sm:!p-4">
                  <p lang="en" className="text-lead font-semibold">
                    “{rule.question}”
                  </p>
                </Card>
              )}
              <SpeakButton size="sm" variant="light" text={spoken(rule.words)} rate={0.9} testId="rule-listen">
                Misolni tinglash
              </SpeakButton>
            </div>
          )}
          {rule.words && (
            <div className="space-y-2">
              {phase === "idle" && (
                <PillAction size="lg" icon="mic" className="w-full" onClick={startSay} testId="rule-practice">
                  Mashq: gapni ayting
                </PillAction>
              )}
              {phase === "listening" && (
                <PillAction size="lg" icon="stop" className="w-full" onClick={stopSay} testId="rule-done">
                  {speech.supported ? "Tayyor" : "Aytdim"}
                </PillAction>
              )}
              {phase === "done" && (
                <>
                  <p className={cx("rounded-lg px-3 py-2 text-body", ok ? "bg-well" : "text-fg-muted")} data-testid="rule-result" data-ok={ok}>
                    {ok ? "Zo’r! Aynan shunday ayting." : "Yana bir marta urinib ko’ring: gapni to’liq ayting."}
                  </p>
                  <PillAction variant="light" icon="retry" onClick={() => setPhase("idle")} testId="rule-again">
                    Qayta urinish
                  </PillAction>
                </>
              )}
            </div>
          )}
          <PillAction size="lg" variant="light" className="w-full" onClick={onClose} testId="rule-close">
            Yopish
          </PillAction>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── 2.1 · tap the better word ───────────────────────── */

/** A chat-style message drawn by a piece, with the lesson's own look (✓ for a right tap). */
function Say2({ children, tone, testId }: { children: React.ReactNode; tone?: "good"; testId: string }) {
  return (
    <div className="lesson-pop flex max-w-[90%] items-start gap-2 rounded-2xl rounded-bl-md bg-card px-4 py-2.5 shadow-card" data-testid={testId}>
      {tone === "good" && <Icon name="check" size={16} className="mt-0.5 shrink-0" />}
      <p className="text-lead">{children}</p>
    </div>
  );
}

/**
 * 2.1: one plain word at a time (busy, big, quiet …). Three options: the right better word and two other better words from the
 * list, shuffled for this student. A right tap turns it green and brings its speaker button and example sentence; a wrong tap
 * says "Qayta urinib ko’ring". At the end the whole "Oddiy → yaxshiroq" card stays on screen.
 */
function BetterWordsTask({ saved, onDone }: { saved?: string; onDone: (result: string) => void }) {
  const [seed, setSeed] = useState<string | null>(null);
  const [at, setAt] = useState(saved ? BETTER_WORDS_TASK.length : 0);
  const [wrong, setWrong] = useState<string[]>([]);
  useEffect(() => {
    // The student's shuffle seed lives in this browser: known only after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSeed(studentSeed());
  }, []);
  const word = BETTER_WORDS_TASK[at];
  const options = word && seed ? shuffleFor(seed, `p12-bw-${word.plain}`, [word.better, ...shuffleFor(seed, `p12-bw-o-${word.plain}`, BETTER_WORDS.filter((w) => w.better !== word.better).map((w) => w.better)).slice(0, 2)]) : [];
  const pick = (better: string) => {
    if (!word) return;
    if (better !== word.better) {
      setWrong((w) => (w.includes(better) ? w : [...w, better]));
      return;
    }
    setWrong([]);
    setAt(at + 1);
    if (at + 1 === BETTER_WORDS_TASK.length) onDone("done");
  };
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p12-better-words" data-done={at >= BETTER_WORDS_TASK.length}>
      <h2 className="mb-2 text-body font-semibold">Oddiy → yaxshiroq</h2>
      <ul className="space-y-2" lang="en">
        {/* Finished: the whole list of seven stays as a card. */}
        {(word ? BETTER_WORDS_TASK.slice(0, at) : BETTER_WORDS).map((w) => (
          <li key={w.better} data-testid="p12-word-done">
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 text-body">
                <span className="text-fg-muted">{w.plain}</span> → <strong className="rounded bg-good px-1 font-semibold">{w.better}</strong>
              </p>
              <SpeakButton size="sm" variant="quiet" text={w.better} rate={0.85} testId="p12-say">
                {" "}
              </SpeakButton>
            </div>
            <p className="px-1 text-label italic text-fg-muted">{w.example}</p>
          </li>
        ))}
        {word && (
          <li data-testid="p12-word-current">
            <p className="text-body">
              <strong className="font-semibold">{word.plain}</strong> → ?
            </p>
            <div className="mt-2 grid gap-2">
              {options.map((o) => {
                const bad = wrong.includes(o);
                return (
                  <button
                    key={o}
                    type="button"
                    onClick={() => pick(o)}
                    className={cx("min-h-11 w-full rounded-tile border px-4 py-2 text-left text-lead font-medium", bad ? "border-mark bg-card opacity-60" : "border-line bg-card hover:bg-well")}
                    data-testid={`p12-bw-option${o === word.better ? "-right" : ""}`}
                  >
                    {o}
                  </button>
                );
              })}
            </div>
            {wrong.length > 0 && (
              <p role="status" className="mt-2 border-l-2 border-mark pl-2 text-body" lang="uz" data-testid="p12-bw-wrong">
                Qayta urinib ko’ring
              </p>
            )}
          </li>
        )}
      </ul>
    </Card>
  );
}

/* ───────────────────────── 1.2 · tap the above-B1 phrases ───────────────────────── */

type TapNode = { kind: "word"; text: string; target: string | null } | { kind: "text"; text: string };

/** The text as tappable words; each of `targets` is one unit (so “the most striking difference” is tapped as one phrase). */
export function tapNodes(text: string, targets: readonly string[]): TapNode[] {
  const re = new RegExp(`(\\b(?:${[...targets].sort((a, b) => b.length - a.length).map(escape).join("|")})\\b)`, "i");
  return text.split(re).flatMap((chunk, i): TapNode[] => {
    if (i % 2 === 1) return [{ kind: "word", text: chunk, target: targets.find((t) => t.toLowerCase() === chunk.toLowerCase()) ?? chunk }];
    return chunk
      .split(/(\s+)/)
      .filter((part) => part !== "")
      .map((part): TapNode => (/\s/.test(part[0]) || !/[\p{L}\p{N}]/u.test(part) ? { kind: "text", text: part } : { kind: "word", text: part, target: null }));
  });
}

/**
 * 1.2: answer B's text, every word tappable. `need` right taps among `targets` finish it (the screen goes on); a right tap
 * turns the phrase green, a wrong tap shakes the word and says why in one line.
 */
function TapPhrases({ text, targets, need, wrong, right, saved, onDone }: { text: string; targets: string[]; need: number; wrong: string; right: string; saved?: string; onDone: (result: string) => void }) {
  const [found, setFound] = useState<string[]>(() => (saved ? targets.slice(0, need) : []));
  const [miss, setMiss] = useState<{ index: number; n: number } | null>(null);
  const nodes = tapNodes(text, targets);
  const finished = found.length >= need;
  const tap = (index: number, node: Extract<TapNode, { kind: "word" }>) => {
    if (node.target) {
      if (found.includes(node.target)) return;
      const next = [...found, node.target];
      setFound(next);
      setMiss(null);
      if (next.length === need) onDone(String(need));
      return;
    }
    setMiss((m) => ({ index, n: (m?.n ?? 0) + 1 }));
  };
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p12-tap-phrases" data-found={found.length}>
      <Card className="!p-4 sm:!p-4">
        <div className="mb-2 flex items-center justify-between text-label font-semibold text-fg-muted">
          <span>B</span>
          <span className="tabular-nums" data-testid="p12-tap-count">
            {found.length}/{need}
          </span>
        </div>
        <p lang="en" className="text-body leading-9">
          {nodes.map((node, i) =>
            node.kind === "text" ? (
              <Fragment key={i}>{node.text}</Fragment>
            ) : (
              <button
                key={miss?.index === i ? `${i}-${miss.n}` : i}
                type="button"
                onClick={() => tap(i, node)}
                className={cx(
                  "rounded px-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  node.target && found.includes(node.target) ? "bg-good font-semibold underline decoration-key decoration-2 underline-offset-2" : "hover:bg-well",
                  miss?.index === i && "lesson-shake",
                )}
                data-testid={node.target && found.includes(node.target) ? "p12-tap-found" : "p12-tap-word"}
              >
                {node.text}
              </button>
            ),
          )}
        </p>
      </Card>
      {miss && !finished && (
        <p role="status" className="max-w-[90%] border-l-2 border-mark pl-2 text-body" lang="uz" data-testid="p12-tap-wrong">
          {wrong}
        </p>
      )}
      {finished && <Say2 tone="good" testId="p12-tap-right">{right}</Say2>}
    </div>
  );
}

/* ───────────────────────── A.4 · examples after a structure ───────────────────────── */

/**
 * 1–3 short examples after a skeleton or pattern, one at a time: each tap of "Keyingi misol" shows the next one (under its
 * pictures and question, with browser audio, details in purple). The earlier ones stay. The black button waits for the last.
 */
function Examples({ examples, green, seconds, saved, onDone }: { examples: StructureExample[]; green: string[]; seconds?: number; saved?: string; onDone: (result: string) => void }) {
  const [shown, setShown] = useState(saved ? examples.length : 0);
  const more = shown < examples.length;
  return (
    <div className="space-y-3" data-testid="p12-examples" data-shown={shown}>
      {examples.slice(0, shown).map((ex, i) => (
        <div key={i} className="space-y-2" data-testid={`p12-example-${i + 1}`}>
          {ex.pair ? (
            <Pictures pair={ex.pair} label={ex.label} question={ex.question} />
          ) : (
            <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4">
              <p lang="en" className="text-lead font-semibold" data-testid="p12-question">
                “{ex.question}”
              </p>
            </Card>
          )}
          <ModelCard text={ex.text} green={green} seconds={seconds} />
        </div>
      ))}
      {more && (
        <PillAction size="md" variant="light" icon="chevronRight" onClick={() => {
            const n = shown + 1;
            setShown(n);
            if (n >= examples.length) onDone("seen");
          }} testId="p12-next-example">
          Keyingi misol
        </PillAction>
      )}
    </div>
  );
}

/* ───────────────────────── lesson 6 · Tezkor savollar ───────────────────────── */

/**
 * Six qo’shimcha savollar in a row (no pictures), each the same task as 3.5: tap the type, 5 s to prepare, 30 s to speak, free
 * check. "Keyingi savol" brings the next one; the earlier ones stay on screen with their results.
 */
function Drill({ questions, saved, onDone }: { questions: readonly DrillQuestion[]; saved?: string; onDone: (result: string) => void }) {
  const restored = decodeDrill(saved);
  const [rows, setRows] = useState<FollowUpResult[]>(restored ?? []);
  const [index, setIndex] = useState(restored ? questions.length - 1 : 0);
  const current = rows[index];
  const last = index === questions.length - 1;
  const report = (i: number, result: string) => {
    const r = decodeFollowUp(result);
    if (!r) return;
    const next = [...rows];
    next[i] = r;
    setRows(next);
    if (i === questions.length - 1 && next.filter(Boolean).length === questions.length) onDone(encodeDrill(next));
  };
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p12-drill" data-index={index}>
      {questions.slice(0, index + 1).map((q, i) => (
        <div key={q.text} className="space-y-2" data-testid={`p12-drill-${i + 1}`}>
          <p className="px-1 text-label font-semibold text-fg-muted">
            Savol {i + 1}/{questions.length}
          </p>
          <FollowUp question={q.text} questionType={q.type} saved={rows[i] ? encodeFollowUp(rows[i]) : undefined} onDone={(result) => report(i, result)} />
        </div>
      ))}
      {current && !last && (
        <PillAction size="md" variant="light" icon="chevronRight" onClick={() => setIndex(index + 1)} testId="p12-drill-next">
          Keyingi savol
        </PillAction>
      )}
    </div>
  );
}
