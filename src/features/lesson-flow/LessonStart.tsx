"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Card, Icon, PillAction, SegmentBar, cx } from "@/components/ds";
import type { ChunkId } from "@/domain/part2/answer";
import { FLIP_CARD, chunkRoundTokens, chunkSentences, flipPairs, keyPhraseCount } from "@/domain/part2/chunk-rounds";
import type { RoundStats } from "@/domain/part2/round-log";
import {
  EXAMS,
  GRADE_CHIPS,
  HOURS_CHIPS,
  PEOPLE_CHIPS,
  PLACE_CHIPS,
  START_DETAIL_KEYS,
  START_TOPIC,
  UNIVERSITY_CHIP,
  manyPeeks,
  sentencesPassed,
  startKeyPhraseCount,
  startRoundTokens,
  startSentences,
  type ExtraDetails,
  type StartDetails,
  type StartDetailKey,
  type StartPiece,
} from "@/domain/part2/start-details";
import { NEAR_MISS_TRIES, ROUND_PASS_SHARE, ROUND_TRIES, type Token } from "@/domain/part2/rounds";
import { checkKeyPhrases, matchShare } from "@/domain/part2/speech-match";
import { nowMs } from "@/features/part2/log";
import { useSpeak, useSpeechCheck } from "@/features/part2/speech";
import { SHERBEK } from "@/content/lesson-flow/part2-lesson-2";
import { PLACEHOLDER_COPY } from "@/content/lesson-flow/placeholder-copy";
import { HelpNotice, NetworkStop, SpeakButton, speechMessage } from "./LessonHelp";

/** Tapping a key phrase plays it at 0.75x; "Tinglash" plays the whole text at 1x. */
const KEY_PHRASE_RATE = 0.75;

/** The MIDDLE drill: round 1 is read this many times; "Davom etish" joins "Ko’rishsiz yana bir marta" after this many tries. */
const MIDDLE_READS = 1; // 23 Dec: was 3
const MIDDLE_TRIES = 3;

/** The lesson a part is learned in (for the round log). */
const LESSON_OF: Record<ChunkId, string> = { start: "2", middle1: "3a", middle2: "3b", end: "4" };

/** The sentences a round says and the words it shows. */
function roundContent(a: { round: 1 | 2 | 3; chunk: ChunkId; flip: boolean; topic: string; details: StartDetails; extras: ExtraDetails; attempt: number }): { texts: string[]; tokens: Token[][]; keyCount: number } {
  if (a.flip) {
    // The flip drill: the END of "Trying and failing"; only the five changing words are hidden, as ( ? ), each with
    // its number badge (①–⑤) matching its row in "Yordam". Slots that read the same on both cards stay as text.
    const sentences = chunkSentences("end", a.details, a.extras, FLIP_CARD, "bad");
    const changed = flipPairs().map((p) => p.bad);
    const tokens = sentences.map((s) => {
      const out: Token[] = [];
      for (const seg of s.segments) {
        const words = seg.text.split(/\s+/).filter(Boolean);
        const badge = seg.kind === "slot" ? changed.indexOf(seg.text) + 1 : 0;
        words.forEach((word, i) => {
          if (badge > 0) out.push({ word, shown: i === 0 ? "( ? )" : "", hidden: true, cue: false, ...(i === 0 && { badge }) });
          else if (out.length > 0 && /^[^\p{L}\p{N}]+$/u.test(word)) out[out.length - 1].word += word;
          else out.push({ word, shown: word, hidden: false, cue: false });
        });
      }
      return out;
    });
    return { texts: sentences.map((s) => s.text), tokens, keyCount: 0 };
  }
  if (a.chunk === "start") {
    const texts = startSentences(a.topic, a.details).map((s) => s.map((p) => p.text).join(""));
    return { texts, tokens: startRoundTokens(a.topic, a.details, a.round, a.attempt), keyCount: startKeyPhraseCount(a.topic, a.details) };
  }
  const sentences = chunkSentences(a.chunk, a.details, a.extras);
  const texts = sentences.map((s) => s.text);
  return { texts, tokens: chunkRoundTokens(sentences, a.round, a.attempt), keyCount: keyPhraseCount(sentences) };
}

/**
 * A key phrase ("kalit ibora"): a green fill plus a 2px underline in #16A34A, so it still reads without colour (WCAG 1.4.1).
 * Never named by its colour anywhere in the UI.
 */
export const KEY_PHRASE =
  "bg-good underline decoration-2 decoration-key underline-offset-4 [text-decoration-skip-ink:none] [box-decoration-break:clone]";

/** The small header of a card with key phrases: "4 ta kalit ibora". */
export function KeyCount({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-2 text-label font-medium text-fg-muted" data-testid="key-count">
      {children}
    </p>
  );
}

/** Which sentence is being read when `progress` (0–1) of the whole text (sentences joined by a space) has been read. */
function sentenceAt(texts: readonly string[], progress: number): number | null {
  const at = progress * texts.join(" ").length;
  let from = 0;
  const i = texts.findIndex((t) => {
    const hit = at < from + t.length + 1;
    from += t.length + 1;
    return hit;
  });
  return i < 0 ? null : i;
}

const GAP_BOX = "inline-block rounded-md border border-dashed border-fg-subtle px-1.5 text-center text-label leading-6 text-fg-muted";
const GAP_CHIP = "inline-block rounded-full bg-well px-2 text-center font-medium text-fg";

/**
 * What an empty gap shows: its own label (Uzbek, what goes there), never an empty ☐ box (that read as a checkbox or a
 * broken font). The topic gap is the grey chip with the card's topic word.
 */
export const GAP_LABELS: Record<StartDetailKey, string> = { exam: "imtihon", year: "yil", age: "yosh", place: "joy", people: "kim bilan" };

/** An empty detail gap, as in the START card: a dashed box with its label (also used inside lesson messages). */
export function GapBox({ label }: { label: string }) {
  return (
    <span className={GAP_BOX} lang="uz" data-testid="gap">
      <span className="sr-only">bo’sh joy: </span>
      {label}
    </span>
  );
}

/** The topic gap: the grey chip ("happy days"), the only word that changes with the card. */
export function TopicChip({ text }: { text: string }) {
  return (
    <span className={GAP_CHIP} lang="en" data-testid="gap-topic">
      {text}
    </span>
  );
}

/** One START sentence, piece by piece: gaps show their label (a grey chip for the topic, a dashed box for a detail); score lines are green. */
function Pieces({ pieces, highlight, scoreLines }: { pieces: StartPiece[]; highlight: boolean; scoreLines: boolean }) {
  return (
    <>
      {pieces.map((p, i) => {
        if (p.kind === "text") return <span key={i}>{p.text}</span>;
        if (p.kind === "score") return <span key={i} className={cx(scoreLines && cx("rounded px-0.5", KEY_PHRASE))}>{p.text}</span>;
        if (!p.filled) return p.kind === "topic" ? <TopicChip key={i} text={START_TOPIC} /> : <GapBox key={i} label={GAP_LABELS[p.key]} />;
        return (
          <span key={i} className={cx("font-semibold", highlight && (p.kind === "topic" ? "rounded-full bg-well px-2" : cx("rounded px-0.5", KEY_PHRASE)))}>
            {p.text}
          </span>
        );
      })}
    </>
  );
}

/**
 * The START as a card (screens 2.2, 2.3, 2.5). `empty`: the structure with its gaps; `example`: Sherbek's filled START
 * (filled gaps highlighted, with a listen button: the browser's voice, no sound file); `personal`: the student's own,
 * its score line green.
 */
export function StartCard({ mode, topic, details }: { mode: "empty" | "example" | "personal"; topic: string; details: StartDetails }) {
  const sentences = startSentences(topic, details, mode === "empty");
  const plain = sentences.map((s) => s.map((p) => p.text).join("")).join(" ");
  return (
    <Card className="lesson-pop max-w-[90%] border border-line !p-4 sm:!p-4" data-testid={`start-card-${mode}`}>
      {mode === "example" && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-label font-medium text-fg-muted">Sherbek · 0:15</p>
          <SpeakButton size="sm" text={plain} />
        </div>
      )}
      {mode === "personal" && <KeyCount>{startKeyPhraseCount(topic, details)} ta kalit ibora</KeyCount>}
      <p lang="en" className="text-body leading-7">
        <span aria-label="1-qism" className="mr-1.5 font-semibold">①</span>
        {sentences.map((pieces, i) => (
          <span key={i} className="mr-1">
            <Pieces pieces={pieces} highlight={mode !== "empty"} scoreLines={mode !== "empty"} />
          </span>
        ))}
      </p>
    </Card>
  );
}

/** Screen 2.4: the student's five details. "Qayerda" and "Kim bilan" are written in English (their own words go straight into the answer). */
export function DetailsForm({ details, onChange }: { details: StartDetails; onChange: (patch: StartDetails) => void }) {
  const oneByOne = useOneByOne();
  /** The question opened by hand: an answered one tapped again. */
  const [open, setOpen] = useState<StartDetailKey | null>(null);
  const answered = (key: StartDetailKey) => (key === "year" ? (details.year ?? "").length === 4 : key === "age" ? (details.age ?? "").length === 2 : !!details[key]?.trim());
  /** A field being typed in stays open after its first letter (a year or age closes when complete); the next question shows under it. */
  const [typing, setTyping] = useState<StartDetailKey | null>(null);
  const numeric = (key: StartDetailKey) => key === "year" || key === "age";
  const held = typing && !(numeric(typing) && answered(typing)) ? typing : open;
  const firstEmpty = START_DETAIL_KEYS.find((key) => !answered(key));
  const fields: Record<StartDetailKey, { label: string; field: React.ReactNode }> = {
    exam: {
      label: "Imtihon",
      field: (
        <Field label="Imtihon">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Imtihon">
          {EXAMS.map((exam) => (
            <Chip key={exam} on={details.exam === exam} onClick={() => onChange({ exam })} testId={`exam-${exam}`}>
              {exam}
            </Chip>
          ))}
        </div>
      </Field>
      ),
    },
    year: {
      label: "Yil",
      field: (
        <Field label="Yil">
        <TextInput value={details.year ?? ""} onChange={(year) => onChange({ year: year.replace(/\D/g, "").slice(0, 4) })} numeric label="Yil" testId="detail-year" />
        <Fallback value={FALLBACKS.year} on={details.year === FALLBACKS.year} onPick={() => onChange({ year: FALLBACKS.year })} testId="fallback-year" />
      </Field>
      ),
    },
    age: {
      label: AGE_LABEL,
      field: (
        <Field label={AGE_LABEL}>
        <TextInput value={details.age ?? ""} onChange={(age) => onChange({ age: age.replace(/\D/g, "").slice(0, 2) })} numeric label={AGE_LABEL} testId="detail-age" />
        <Fallback hint={AGE_HINT} value={FALLBACKS.age} on={details.age === FALLBACKS.age} onPick={() => onChange({ age: FALLBACKS.age })} testId="fallback-age" />
      </Field>
      ),
    },
    place: {
      label: "Qayerda",
      field: (
        <ChipsField label="Qayerda" chips={PLACE_CHIPS} value={details.place ?? ""} onChange={(place) => onChange({ place })} id="place" />
      ),
    },
    people: {
      label: "Kim bilan",
      field: (
        <ChipsField label="Kim bilan" chips={PEOPLE_CHIPS} value={details.people ?? ""} onChange={(people) => onChange({ people })} id="people" />
      ),
    },
  };
  return (
    <Card
      className={cx("lesson-pop max-w-[95%] !p-4 sm:!p-4", oneByOne ? "space-y-1" : "space-y-4")}
      data-testid="details-form"
      onFocusCapture={(e) => e.target instanceof HTMLInputElement && setTyping((e.target.closest<HTMLElement>("[data-key]")?.dataset.key as StartDetailKey) ?? null)}
      onBlurCapture={() => setTyping(null)}
    >
      {START_DETAIL_KEYS.map((key) => {
        const { label, field } = fields[key];
        if (!oneByOne) return <div key={key}>{field}</div>;
        if (key === held || key === firstEmpty)
          return (
            <div key={key} data-key={key} className="lesson-pop py-2" onClick={(e) => open && e.target instanceof HTMLElement && e.target.closest("[aria-pressed]") && setOpen(null)}>
              {field}
            </div>
          );
        if (!answered(key)) return null;
        return (
          <button
            key={key}
            type="button"
            onClick={() => setOpen(key)}
            data-testid={`answered-${key}`}
            className="flex min-h-11 w-full items-center gap-3 rounded-tile text-left transition-colors hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="check-pop flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-white" aria-hidden="true">
              <Icon name="check" size={14} />
            </span>
            <span className="min-w-0 flex-1 truncate text-label text-fg-muted">{label}</span>
            <span className="max-w-[45%] truncate text-body font-semibold text-fg" lang="en">{details[key]}</span>
          </button>
        );
      })}
      {oneByOne && <SegmentBar filled={START_DETAIL_KEYS.filter(answered).length} total={START_DETAIL_KEYS.length} className="pt-2" />}
    </Card>
  );
}

/** One question at a time, except with "reduce motion" (and before the page is interactive): then the whole form shows at once. */
function useOneByOne(): boolean {
  return useSyncExternalStore(
    (on) => {
      const q = window.matchMedia("(prefers-reduced-motion: reduce)");
      q.addEventListener("change", on);
      return () => q.removeEventListener("change", on);
    },
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

/** Lesson 3a: the grade and the hours a day (English chips). Lesson 4: the university (free English text, plus one chip). */
export function ExtrasForm({ form, extras, onChange }: { form: "middle" | "university" | "medicine" | "friend1"; extras: ExtraDetails; onChange: (patch: ExtraDetails) => void }) {
  if (form === "university") {
    return (
      <Card className="lesson-pop max-w-[90%] space-y-3 !p-4 sm:!p-4" data-testid="extras-form">
        <Field label="Universitet">
          <TextInput value={extras.university ?? ""} onChange={(university) => onChange({ university })} label="Universitet" hint="ingliz tilida yozing" testId="detail-university" />
          <Fallback value={UNIVERSITY_CHIP} on={extras.university === UNIVERSITY_CHIP} onPick={() => onChange({ university: UNIVERSITY_CHIP })} testId="university-chip" />
        </Field>
      </Card>
    );
  }
  if (form === "medicine" || form === "friend1") {
    const medicine = form === "medicine";
    const key = medicine ? "medicine" : "friend1";
    const label = medicine ? "Ota-onangiz sizni nima o’qishingizni xohlagan edi? (inglizcha)" : "Do’stingizning ismi (inglizcha harflarda)";
    return (
      <Card className="lesson-pop max-w-[90%] space-y-3 !p-4 sm:!p-4" data-testid={`detail-form-${key}`}>
        <Field label={label}>
          <TextInput value={extras[key] ?? ""} onChange={(value) => onChange({ [key]: value })} label={label} hint={medicine ? "medicine" : undefined} testId={`detail-${key}`} />
        </Field>
      </Card>
    );
  }
  return (
    <Card className="lesson-pop max-w-[90%] space-y-4 !p-4 sm:!p-4" data-testid="extras-form">
      <Field label="Nechanchi sinfda boshladingiz">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Nechanchi sinfda boshladingiz">
          {GRADE_CHIPS.map((grade) => (
            <Chip key={grade} on={extras.grade === grade} onClick={() => onChange({ grade })} testId={`grade-${grade}`}>
              {grade}
            </Chip>
          ))}
        </div>
      </Field>
      <Field label="Kuniga necha soat o’qirdingiz">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kuniga necha soat o’qirdingiz">
          {HOURS_CHIPS.map((hours) => (
            <Chip key={hours} on={extras.hours === hours} onClick={() => onChange({ hours })} testId={`hours-${hours}`}>
              {hours}
            </Chip>
          ))}
        </div>
      </Field>
    </Card>
  );
}

/**
 * A slot field's one fallback, for a student who does not know what to write: a small line above it ("if you don't
 * know, tap this") and a tappable pill with "+" that fills the field with it. Typed text or the fallback both count.
 * Year and age use the example student's (Sherbek) answers, so the sentence stays true to the master answer.
 */
const FALLBACKS = { year: SHERBEK.year, age: "15" } as const;
/** The age field (approved copy U-20): the label, and the hint that sits where the other fallbacks say "Bilmasangiz, shuni bosing:". */
const AGE_LABEL = "Natijani olganingizda necha yoshda edingiz?";
const AGE_HINT = "Hali natija olmagan bo’lsangiz, 15 ni bossangiz bo’ladi.";

function Fallback({ value, on, onPick, testId, hint }: { value: string; on: boolean; onPick: () => void; testId: string; hint?: string }) {
  return (
    <div className="mt-2">
      <p className="mb-1 text-caption text-fg-muted">{hint ?? PLACEHOLDER_COPY.fallbackLabel}</p>
      <button
        type="button"
        aria-pressed={on}
        onClick={onPick}
        data-testid={testId}
        lang="en"
        className={cx(
          "inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-label font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          on ? "border-accent bg-accent-soft" : "border-line bg-card hover:bg-well",
        )}
      >
        <Icon name={on ? "check" : "plus"} size={14} />
        {value}
      </button>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    // data-field: the lesson scrolls a focused field (with its label) above the phone keyboard.
    <div data-field className="scroll-mt-3">
      <p className="mb-1.5 text-label font-medium text-fg-muted">{label}</p>
      {children}
    </div>
  );
}

export function Chip({ on, onClick, children, testId }: { on: boolean; onClick: () => void; children: React.ReactNode; testId?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      data-testid={testId}
      className={cx(
        "h-11 rounded-full border px-4 text-body font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        on ? "border-accent bg-accent-soft" : "border-line bg-card hover:bg-well",
      )}
    >
      {children}
    </button>
  );
}

export function TextInput({ value, onChange, label, numeric, hint, testId }: { value: string; onChange: (v: string) => void; label: string; numeric?: boolean; hint?: string; testId?: string }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      inputMode={numeric ? "numeric" : "text"}
      placeholder={hint}
      lang="en"
      maxLength={numeric ? 4 : 40}
      data-testid={testId}
      className="h-11 w-full rounded-tile border border-line bg-card px-3 text-body text-fg focus-visible:outline-2 focus-visible:outline-accent"
    />
  );
}

/** Quick chips plus "+ boshqa" (a text box: "ingliz tilida yozing"). */
function ChipsField({ label, chips, value, onChange, id }: { label: string; chips: readonly string[]; value: string; onChange: (v: string) => void; id: string }) {
  const [other, setOther] = useState(false);
  const typed = other || (value !== "" && !chips.includes(value));
  return (
    <Field label={label}>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {chips.map((chip) => (
          <Chip
            key={chip}
            on={!typed && value === chip}
            onClick={() => {
              setOther(false);
              onChange(chip);
            }}
            testId={`${id}-${chip.replace(/\s/g, "-")}`}
          >
            {chip}
          </Chip>
        ))}
        <Chip
          on={typed}
          onClick={() => {
            setOther(true);
            if (chips.includes(value)) onChange("");
          }}
          testId={`${id}-other`}
        >
          <span className="inline-flex items-center gap-1">
            <Icon name="plus" size={14} /> boshqa
          </span>
        </Chip>
      </div>
      {typed && (
        <div className="mt-2">
          <TextInput value={chips.includes(value) ? "" : value} onChange={onChange} label={`${label} (boshqa)`} hint="ingliz tilida yozing" testId={`${id}-text`} />
        </div>
      )}
    </Field>
  );
}

/**
 * A word of a memorising round. A hidden word keeps its real width: its hidden letters are drawn in the same font and
 * size but invisible, over an underline (round 2: only the key-phrase gap words; round 3: every letter after the first), so the words and
 * the line breaks never move, and "Ko’rish" (or a passed sentence) only makes the letters visible, in place. The flip
 * drill's "( ? )" marks are the one exception: they stand for a word that changes.
 */
/** A changing slot's number (①–⑤): a small grey circle in the text's own font, also in front of its "Yordam" row. */
export function SlotBadge({ n }: { n: number }) {
  return (
    <span className="mr-1 inline-flex size-5 shrink-0 -translate-y-px items-center justify-center rounded-full bg-well align-middle text-caption font-semibold text-fg-muted" data-testid="slot-badge">
      {n}
    </span>
  );
}

/**
 * One sentence of a round: its words, with each key phrase drawn as one continuous highlight (also while its words are
 * hidden: a phrase keeps its marking in every round).
 */
function RoundSentence({
  tokens,
  open,
  onPhrase,
  missed,
}: {
  tokens: Token[];
  open: boolean;
  onPhrase?: (phrase: { text: string; reason?: string }) => void;
  /** Words of key phrases the speech check did not hear: shown in neutral grey. */
  missed?: ReadonlySet<Token>;
}) {
  const groups: Token[][] = [];
  for (const t of tokens) {
    const last = groups[groups.length - 1];
    if (last && t.key && last[0].key && last[0].phrase === t.phrase) last.push(t);
    else groups.push([t]);
  }
  return (
    <>
      {groups.map((group, i) => {
        const words = group.map((t, j) => (
          <span key={j}>
            {j > 0 && " "}
            <RoundWordText token={t} open={open} missed={missed?.has(t)} />
          </span>
        ));
        // The phrase as the voice says it: its words without the punctuation that ends the last one.
        const phrase = { text: group.map((t) => t.word).join(" ").replace(/[^\p{L}\p{N}]+$/u, ""), reason: group[0].reason };
        return group[0].key ? (
          <span key={i}>
            <span
              className={cx("rounded px-0.5", KEY_PHRASE, onPhrase && "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent")}
              data-key={group[0].phrase}
              data-testid="key-phrase"
              // A span, not a button: a button cannot flow with the text of the sentence.
              {...(onPhrase && {
                role: "button",
                tabIndex: 0,
                onClick: () => onPhrase(phrase),
                onKeyDown: (e: React.KeyboardEvent) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onPhrase(phrase);
                  }
                },
              })}
            >
              {words}
            </span>{" "}
          </span>
        ) : (
          <span key={i}>
            {words}{" "}
          </span>
        );
      })}
    </>
  );
}

function RoundWordText({ token, open, missed = false }: { token: Token; open: boolean; missed?: boolean }) {
  // The badge stays while the student speaks (and after): it is part of the text.
  if (token.badge) return (
    <>
      <SlotBadge n={token.badge} />
      <RoundWordText token={{ ...token, badge: undefined }} open={open} missed={missed} />
    </>
  );
  if (token.label) return <span className="mr-1 block pt-1 text-caption font-semibold tracking-wide text-fg-muted first:pt-0">{token.word}</span>;
  if (token.idea) return <span className="rounded bg-accent/15 px-1">{token.word}</span>;
  // Not heard: neutral grey, never red (free recognition can mishear Uzbek-accented English; it is not an error).
  if (!token.hidden || open) return <span className={cx(missed && "text-fg-muted")} data-heard={missed ? "no" : undefined}>{token.word}</span>;
  if (token.shown === "( ? )" || token.shown === "") return <span className="text-fg-muted">{token.shown}</span>;
  const m = token.word.match(/^([^\p{L}\p{N}]*)([\s\S]*?)([^\p{L}\p{N}]*)$/u);
  const [lead, body, trail] = m ? [m[1], m[2], m[3]] : ["", token.word, ""];
  // The letters the round shows: the first one or two ("th▁▁") in round 3; round 2 gaps show none (underscores).
  const keep = token.shown.replace(/^[^\p{L}\p{N}_]*/u, "").match(/^[\p{L}\p{N}]*/u)?.[0].length ?? 0;
  const shownPart = body.slice(0, keep);
  const hiddenPart = body.slice(keep);
  return (
    <span>
      {lead}
      {shownPart}
      {hiddenPart && (
        <>
          <span aria-hidden="true" className={cx("text-transparent", !token.key && "underline decoration-fg-subtle decoration-1 underline-offset-[5px] [text-decoration-skip-ink:none]")}>
            {hiddenPart}
          </span>
          <span className="sr-only">…</span>
        </>
      )}
      {trail}
    </span>
  );
}

/**
 * One memorising round of the student's START: 1 the full text read aloud, 2 only 1–2 words of each key phrase hidden,
 * 3 every word hidden (the student's own details too). The student says it;
 * each sentence passes at ~80% of its words heard (the browser's speech check; tap-to-confirm where it is not available)
 * and its hidden words appear. Peeks (a 3-second look) never block; retries and time are counted. All three are logged.
 */
export function StartRound({
  round,
  chunk = "start",
  flip = false,
  topic,
  details,
  extras = {},
  card,
  priorPeeks,
  onPassed,
  initiallyPassed = false,
  content,
  peekRule = false,
}: {
  /** 1 full text, 2 key-phrase gaps, 3 every word hidden (each round harder than the one before). */
  round: 1 | 2 | 3;
  /** Which part of the answer is learned (lessons 2, 3a, 3b, 4). */
  chunk?: ChunkId;
  /** The flip drill (lesson 4): the END of "Trying and failing" with only the five changing words hidden as ( ? ). */
  flip?: boolean;
  topic: string;
  details: StartDetails;
  extras?: ExtraDetails;
  /** The speaking task the START belongs to (for the log). */
  card: string;
  /** Peeks already made in the earlier rounds, to decide whether "Yana bir marta" is offered after round 3. */
  priorPeeks: number;
  onPassed: (stats: RoundStats) => void;
  /** Coming back to a round already passed (‹ back): it shows as passed and asks for nothing again. */
  initiallyPassed?: boolean;
  /**
   * Part 3: the sentences and words of this round, from the skeleton (instead of the Part 2 chunk). Such a round has no
   * voice button and follows the peek rule: a round where "Ko’rish" was used ends with "Ko’rishsiz yana bir marta".
   */
  content?: { texts: string[]; tokens: Token[][] };
  /** Rounds 2–3 follow the peek rule (the MIDDLE drill's, and every Part 3 round). */
  peekRule?: boolean;
}) {
  const speech = useSpeechCheck();
  // How often this round was started again (a retry): round 2 hides different words of each key phrase every time.
  const [attempt, setAttempt] = useState(0);
  const { texts, tokens, keyCount } = content ? { ...content, keyCount: 0 } : roundContent({ round, chunk, flip, topic, details, extras, attempt });
  // Round 1 shows the whole text: tapping a key phrase shows why it raises the band.
  const [reason, setReason] = useState<string | null>(null);
  const [passed, setPassed] = useState<boolean[]>(() => texts.map(() => initiallyPassed));
  // Tries in a row where the check heard nothing at all (a muted or blocked microphone, not the student).
  const [emptyTries, setEmptyTries] = useState(0);
  const [peeks, setPeeks] = useState(0);
  const [retries, setRetries] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const [peeking, setPeeking] = useState(false);
  // A try was made (the results show per sentence), and the try heard nothing (tap-to-confirm list from then on).
  const [tried, setTried] = useState(false);
  const [tapList, setTapList] = useState(false);
  const [done, setDone] = useState(initiallyPassed);
  // The MIDDLE drill (lessons 3a and 3b): reads of round 1 so far, and tries of rounds 2–3 that used "Ko’rish".
  const middle = !flip && (chunk === "middle1" || chunk === "middle2");
  // Round 1 is read three times in every Part 2 drill (START, 3a, 3b, END); the peek rule above stays MIDDLE-only.
  const threeReads = !flip && !content;
  // Rounds 2 and 3 of the Part 2 drills (START, 3a, 3b, 4) are exactly ROUND_TRIES tries, each with its own hidden words,
  // all closed at the start of a try (plan item 27, 6 Dec). This replaces "a retry only after a peek".
  const triesRound = !flip && !content && (round === 2 || round === 3);
  const peekRepeat = !triesRound && (middle || peekRule);
  const [tryDone, setTryDone] = useState(false);
  // After the last try (or an extra one) with fewer than 3/4 of the sentences said: "one more try" or "Davom etish".
  const [weakEnd, setWeakEnd] = useState<{ method: "speech" | "tap"; matchPct: number | null; allPeeks: number } | null>(null);
  const [reads, setReads] = useState(0);
  const [tries, setTries] = useState(0);
  const [repeatOffer, setRepeatOffer] = useState<{ method: "speech" | "tap"; matchPct: number | null; allPeeks: number } | null>(null);
  const earlierPeeks = useRef(0);
  const [phraseTaps, setPhraseTaps] = useState(0);
  const startedAt = useRef(0);
  // Tapping a key phrase plays just that phrase at 0.75x (a sound the student starts: the mute switch never silences it).
  const phraseVoice = useSpeak();
  // The round's "Tinglash" button registers how to stop its voice: reading aloud stops it first.
  const stopVoiceRef = useRef<(() => void) | null>(null);
  // The last try was cut off by the connection (STT-1): it is not counted, and the retry repeats it as it was.
  const netStopped = useRef(false);
  const stopVoice = () => {
    stopVoiceRef.current?.();
    phraseVoice.stop();
  };

  useEffect(() => {
    startedAt.current = nowMs();
  }, []);

  function pass(method: "speech" | "tap", matchPct: number | null, allPeeks: number, keepMarks = false) {
    setDone(true);
    if (!keepMarks) setPassed(texts.map(() => true));
    onPassed({ lesson: LESSON_OF[chunk], chunk: flip ? "flip" : chunk, round: flip ? 5 : round, peeks: allPeeks, retries, ms: nowMs() - startedAt.current, matchPct, method, card, phraseTaps });
  }

  /** A try of round 2 or 3 is over (what was said is marked): the next try, or after the last one the round is done. */
  function completeTry(method: "speech" | "tap", matchPct: number | null, allPeeks: number, said = texts.length) {
    if (method === "tap") setPassed(texts.map(() => true));
    // Tries 1 and 2 always count and move on. After the last try the next round opens when at least 3/4 of the
    // sentences were said; otherwise one more try (primary) or "Davom etish" (secondary), as plan item 16.
    if (attempt + 1 < ROUND_TRIES) setTryDone(true);
    else if (said / texts.length >= ROUND_PASS_SHARE) pass(method, matchPct, allPeeks, method === "speech");
    else {
      setTryDone(true);
      setWeakEnd({ method, matchPct, allPeeks });
    }
  }

  /** "Keyingi urinish": the next try of the round: all words closed again and another set of words hidden. */
  function nextTry() {
    setAttempt((n) => n + 1);
    setPassed(texts.map(() => false));
    setHeardText(null);
    setTried(false);
    setTapList(false);
    setEmptyTries(0);
    setTryDone(false);
    setWeakEnd(null);
  }

  function finish(method: "speech" | "tap", matchPct: number | null, extraPeeks = 0) {
    if (done || repeatOffer || tryDone) return;
    const allPeeks = earlierPeeks.current + peeks + extraPeeks;
    if (triesRound) {
      completeTry(method, matchPct, allPeeks);
      return;
    }
    // MIDDLE round 1: the full text is read three times (1/3 · 2/3 · 3/3) before round 2 opens.
    if (threeReads && round === 1 && reads + 1 < MIDDLE_READS) {
      setReads((r) => r + 1);
      setPassed(texts.map(() => false));
      setTried(false);
      setTapList(false);
      return;
    }
    // MIDDLE rounds 2 and 3: a round where "Ko’rish" was used ends with "Ko’rishsiz yana bir marta" (after 3 tries,
    // "Davom etish" too). Only a round done with no peek moves on by itself.
    if (peekRepeat && (round === 2 || round === 3) && peeks + extraPeeks > 0) {
      setPassed(texts.map(() => true));
      setTries((t) => t + 1);
      setRepeatOffer({ method, matchPct, allPeeks });
      return;
    }
    pass(method, matchPct, allPeeks);
  }

  /** "Ko’rishsiz yana bir marta": the same round again, from the start; the peeks so far still count in the log. */
  function repeat() {
    setAttempt((n) => n + 1);
    setHeardText(null);
    earlierPeeks.current += peeks;
    setPeeks(0);
    setPassed(texts.map(() => false));
    setTried(false);
    setTapList(false);
    setRepeatOffer(null);
  }

  function check(heard: string) {
    const empty = heard.trim() === "";
    const emptyNow = empty ? emptyTries + 1 : 0;
    setEmptyTries(emptyNow);
    // Nothing heard at all (no recognition result, e.g. Safari with Siri off): first the likely fix and "Mikrofonni
    // qayta sinash"; heard nothing again, the tap-to-confirm list.
    if (empty) {
      if (emptyNow >= 2) setTapList(true);
      return;
    }
    setTried(true);
    setHeardText(heard);
    // Every try says the whole text again (a retry closes all words), so no sentence is carried over from an earlier try.
    const next = sentencesPassed(texts, texts.map(() => false), heard);
    const pct = Math.round(matchShare(texts.join(" "), heard) * 100);
    setBest((b) => Math.max(b ?? 0, pct));
    setPassed(next);
    if (triesRound) {
      // Every try counts, said in full or not: the sentences said are marked, the next try hides other words.
      if (!next.every(Boolean)) setRetries((r) => r + 1);
      completeTry("speech", Math.max(best ?? 0, pct), earlierPeeks.current + peeks, next.filter(Boolean).length);
    } else if (next.every(Boolean)) finish("speech", Math.max(best ?? 0, pct));
    else setRetries((r) => r + 1);
  }

  function peek() {
    if (peeking) return;
    setPeeks((n) => n + 1);
    setPeeking(true);
    window.setTimeout(() => setPeeking(false), 3000);
  }

  function again() {
    setAttempt((n) => (triesRound ? 0 : n + 1));
    setTryDone(false);
    setWeakEnd(null);
    setHeardText(null);
    setPassed(texts.map(() => false));
    setPeeks(0);
    setRetries(0);
    setBest(null);
    setTried(false);
    setTapList(false);
    setDone(false);
    setEmptyTries(0);
    startedAt.current = nowMs();
  }

  /** "O’qish"/"Aytish": the voice stops first (it would be heard as the student), then the check listens. */
  function listen() {
    stopVoice();
    // Offline: the check says so (nothing starts, nothing counts), without touching the round.
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      speech.start(check);
      return;
    }
    // A new try after a try that did not pass is a retry: every word closes again (passed sentences do not stay open)
    // and round 2 hides different words of each key phrase. A try the connection cut off was not a try: the retry
    // after it does not move on to other words.
    const cutOff = netStopped.current;
    netStopped.current = false;
    if (tried && !done && !triesRound && !cutOff) {
      setPassed(texts.map(() => false));
      setTried(false);
      setHeardText(null);
      setAttempt((n) => n + 1);
    }
    speech.start(check, undefined, () => {
      netStopped.current = true;
    });
  }

  /** "Qayta o’qish": every sentence check is cleared and the step starts again (both with the microphone and with ticks). */
  function restartStep() {
    if (speech.listening) speech.stop();
    stopVoice();
    // Saying the same try again keeps its words; only a new try (nextTry) hides others.
    if (!triesRound) setAttempt((n) => n + 1);
    setHeardText(null);
    setPassed(texts.map(() => false));
    setTried(false);
    setEmptyTries(0);
  }

  /** Tap-to-confirm list: one sentence said (ticked); the round passes once every sentence is ticked. */
  function tick(i: number) {
    const next = passed.map((p, j) => (j === i ? !p : p));
    setPassed(next);
    if (next.every(Boolean)) finish("tap", best);
  }

  // What the speech check heard on the latest try: the key phrases said ("Kalit iboralar: 3/4") and the words missed.
  const [heardText, setHeardText] = useState<string | null>(null);
  const flat = tokens.flat();
  const keyCheck = keyCount > 0 && heardText !== null ? checkKeyPhrases(flat, heardText) : null;
  const missed = new Set(keyCheck ? flat.filter((_, i) => !keyCheck.heard[i]) : []);
  const phraseTap = (phrase: { text: string; reason?: string }) => {
    setPhraseTaps((n) => n + 1); // counted per round and per lesson, like peeks (item 31)
    phraseVoice.say(phrase.text, KEY_PHRASE_RATE);
    setReason((r) => (phrase.reason && r !== phrase.reason ? phrase.reason : null));
  };
  // The sentence "Tinglash" is reading now (from the share of the text read so far), for its highlight.
  const [listenProgress, setListenProgress] = useState<number | null>(null);
  const reading = listenProgress === null ? null : sentenceAt(texts, listenProgress);

  // The speech check cannot be used: no recognition in this browser, permission refused or the service unreachable.
  const noCheck = speech.ready && !speech.supported;
  const showList = !done && !repeatOffer && speech.ready && (noCheck || tapList);
  // Heard nothing once: the likely fix (iPhone: Siri & Dictation) and one more try with the microphone.
  const silentOffer = speech.ready && speech.supported && !done && !repeatOffer && !speech.listening && !showList && emptyTries === 1;
  // STT-1: the connection dropped twice, or the phone is offline: a plain message, "Qayta urinish" and the self-check.
  const netKind = !done && !repeatOffer && !tryDone && !speech.listening && !showList && (speech.error === "network" || speech.error === "offline") ? speech.error : null;
  const help = speech.ready && !done && !speech.listening && !silentOffer ? speechMessage(speech.error, speech.available, emptyTries) : null;
  const canRestart = !done && !repeatOffer && !tryDone && !speech.listening && (tried || passed.some(Boolean));
  const failedTry = tried && !done && !repeatOffer && !triesRound && !speech.listening && !showList;
  const sentenceLabel = (i: number) => `${i + 1}-gap`;
  const showAgain = done && !peekRepeat && round === 3 && manyPeeks(priorPeeks + peeks);

  return (
    <div className="lesson-pop space-y-3" data-testid={`round-${round}`} data-peeks={peeks} data-retries={retries} data-phrase-taps={phraseTaps}>
      <Card className="max-w-[90%] border border-line !p-4 sm:!p-4">
        {(round === 2 || round === 3) && (tried || passed.some(Boolean)) ? (
          // Rounds 2 and 3: how many sentences were said (the hidden words of those come back in place, with a ✓).
          <KeyCount>{passed.filter(Boolean).length}/{texts.length} gap aytildi</KeyCount>
        ) : (
          keyCount > 0 && <KeyCount>{keyCheck ? `Kalit iboralar: ${keyCheck.said}/${keyCheck.total}` : `${keyCount} ta kalit ibora`}</KeyCount>
        )}
        <p lang="en" className="text-body leading-7" aria-live="polite" data-testid="round-text">
          {tokens.map((sentence, i) => (
            <span key={i} className={cx("rounded", reading === i && "bg-well")} data-passed={passed[i] || undefined} data-reading={reading === i || undefined}>
              {(tried || done) && <span className="sr-only">{passed[i] ? "Aytildi: " : "Hali aytilmadi: "}</span>}
              {/* A said sentence is never filled (green is only for key phrases): its hidden words come back in place. */}
              <RoundSentence tokens={sentence} open={peeking || passed[i]} missed={missed} onPhrase={round === 1 && !flip && !content ? phraseTap : undefined} />
              {passed[i] && (
                <span className="ml-0.5 mr-1.5 inline-flex translate-y-0.5" data-testid="sentence-said">
                  <Icon name="check" size={14} />
                </span>
              )}
            </span>
          ))}
        </p>
      </Card>
      {reason && (
        <p role="status" data-testid="score-reason" className="max-w-[90%] rounded-tile bg-well px-3 py-2 text-label leading-5">
          {reason}
        </p>
      )}
      {help && <HelpNotice testId="round-help">{help}</HelpNotice>}
      {speech.listening && (
        <p role="status" className="flex items-center gap-2 px-1 text-label font-medium" data-testid="round-recording">
          <span className="size-2 animate-pulse rounded-full bg-mark" aria-hidden="true" />
          Yozilmoqda… Tugatgach “To’xtatish” ni bosing.
        </p>
      )}
      {netKind && <NetworkStop kind={netKind} onRetry={listen} onSelfCheck={() => setTapList(true)} testId="round-network" />}
      {silentOffer && (
        <div className="space-y-2" data-testid="round-silent">
          <HelpNotice>{PLACEHOLDER_COPY.heardNothing}</HelpNotice>
          <div className="flex flex-wrap items-center gap-2">
            <PillAction icon="mic" onClick={listen} testId="round-retry-mic">
              {PLACEHOLDER_COPY.retryMic}
            </PillAction>
            <PillAction variant="light" icon="check" onClick={() => setTapList(true)} testId="round-tap-instead">
              {PLACEHOLDER_COPY.tapInstead}
            </PillAction>
          </div>
        </div>
      )}
      {failedTry && (
        <p role="status" className="px-1 text-label text-fg-muted" data-testid="round-note">
          {PLACEHOLDER_COPY.missedSentences}
        </p>
      )}
      {/* Two tries heard the student but missed a sentence (an accent, a name, a number like 2024): the tick list opens as a
          way on, so a speech check that keeps mishearing never traps the student (owner, 13 Dec: half the students quit Part 2
          lesson 2 before round 1 was done). The microphone stays the main button. */}
      {failedTry && retries >= NEAR_MISS_TRIES && (
        <PillAction variant="light" icon="check" onClick={() => setTapList(true)} testId="round-tap-after-misses">
          {PLACEHOLDER_COPY.tapInstead}
        </PillAction>
      )}

      {/* The tap-to-confirm list: the speech check cannot be used, or it heard nothing. */}
      {showList && (
        <div className="max-w-[90%] space-y-2" data-testid="round-tap-list">
          <p className="px-1 text-label text-fg-muted">Har bir gapni ovoz chiqarib ayting va belgilang:</p>
          <ul className="space-y-1.5">
            {texts.map((_, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-pressed={passed[i]}
                  onClick={() => tick(i)}
                  data-testid={`round-tick-${i}`}
                  className={cx(
                    "flex h-11 w-full items-center gap-3 rounded-tile border px-3 text-left text-body font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                    passed[i] ? "border-accent bg-accent-soft" : "border-line bg-card hover:bg-well",
                  )}
                >
                  <span className={cx("flex size-5 shrink-0 items-center justify-center rounded-md border", passed[i] ? "border-fg bg-card" : "border-fg-subtle")} aria-hidden="true">
                    {passed[i] && <Icon name="check" size={12} />}
                  </span>
                  {sentenceLabel(i)}: aytdim
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {MIDDLE_READS > 1 && threeReads && round === 1 && !done && (
        <p className="flex items-center gap-2 px-1 text-label text-fg-muted" data-testid="round-reads">
          <span className="font-medium text-fg">O’qish {reads + 1}/{MIDDLE_READS}</span>
          {Array.from({ length: MIDDLE_READS }, (_, i) => (
            <span key={i} aria-hidden="true" className={cx("h-1.5 w-6 rounded-full", i < reads ? "bg-accent" : i === reads ? "bg-fg-subtle" : "bg-well")} />
          ))}
          {reads > 0 && <span>Zo’r! Yana bir marta o’qing.</span>}
        </p>
      )}
      {repeatOffer && (
        <div className="space-y-2" data-testid="round-repeat">
          <p role="status" className="px-1 text-label text-fg-muted">
            “Ko’rish” ishlatildi. Endi ko’rmasdan yana bir marta ayting.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <PillAction icon="retry" onClick={repeat} testId="round-repeat-again">
              Ko’rishsiz yana bir marta
            </PillAction>
            {tries >= MIDDLE_TRIES && (
              <PillAction variant="light" icon="chevronRight" onClick={() => pass(repeatOffer.method, repeatOffer.matchPct, repeatOffer.allPeeks)} testId="round-repeat-continue">
                Davom etish
              </PillAction>
            )}
          </div>
        </div>
      )}
      {triesRound && !done && (ROUND_TRIES > 1 || attempt > 0) && (
        <p className="flex items-center gap-2 px-1 text-label text-fg-muted" data-testid="round-tries">
          {/* U-12/U-13: approved as they are. */}
          <span className="font-medium text-fg">{ROUND_TRIES > 1 && attempt < ROUND_TRIES ? `Urinish ${attempt + 1}/${ROUND_TRIES}` : `Urinish ${attempt + 1}`}</span>
          {ROUND_TRIES > 1 && Array.from({ length: ROUND_TRIES }, (_, i) => (
            <span key={i} aria-hidden="true" className={cx("h-1.5 w-6 rounded-full", i < attempt ? "bg-accent" : i === attempt ? "bg-fg-subtle" : "bg-well")} />
          ))}
        </p>
      )}
      {tryDone && (
        <div className="flex flex-wrap items-center gap-2" data-testid="round-try-done">
          {/* U-12/U-13: approved as they are. */}
          <PillAction icon="retry" onClick={nextTry} testId={weakEnd ? "round-one-more" : "round-next-try"}>
            {weakEnd ? "Yana bir urinish" : "Keyingi urinish"}
          </PillAction>
          {weakEnd && (
            <PillAction variant="light" icon="chevronRight" onClick={() => pass(weakEnd.method, weakEnd.matchPct, weakEnd.allPeeks, weakEnd.method === "speech")} testId="round-continue">
              Davom etish
            </PillAction>
          )}
        </div>
      )}
      {!done && !repeatOffer && !tryDone && !silentOffer && !netKind && speech.ready && (
        <div className="flex flex-wrap items-center gap-2">
          {round === 1 ? (
            // "Tinglash": the whole text at normal speed (1x); the sentence being read is highlighted.
            !content && <SpeakButton text={texts.join(" ")} rate={1} stopRef={stopVoiceRef} onProgress={setListenProgress} />
          ) : (
            <PillAction variant="quiet" icon="eyeOff" onClick={peek} disabled={peeking} testId="round-peek">
              Ko’rish
            </PillAction>
          )}
          {showList ? (
            <PillAction icon="check" onClick={() => finish("tap", best)} testId="round-tap">
              Hammasini aytdim
            </PillAction>
          ) : speech.listening ? (
            <PillAction icon="stop" onClick={speech.stop} testId="round-stop">
              To’xtatish
            </PillAction>
          ) : (
            <PillAction icon="mic" onClick={listen} testId="round-say">
              {round === 1 ? "O’qish" : "Aytish"}
            </PillAction>
          )}
          {canRestart && (
            // Every speaking step can start again: all sentence checks cleared (secondary, never black).
            <PillAction variant="light" icon="retry" onClick={restartStep} testId="round-restart">
              Qayta o’qish
            </PillAction>
          )}
          {failedTry && (
            // After one failed try the student may go on (counted quietly, like a peek).
            <PillAction variant="light" icon="chevronRight" onClick={() => finish("tap", best, 1)} testId="round-tap">
              Davom etish
            </PillAction>
          )}
        </div>
      )}
      {showAgain && (
        <div className="flex flex-wrap items-center gap-2" data-testid="round-again">
          <PillAction variant="quiet" icon="retry" onClick={again}>
            Yana bir marta
          </PillAction>
        </div>
      )}
    </div>
  );
}

