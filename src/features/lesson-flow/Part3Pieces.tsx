"use client";

import { useEffect, useRef, useState } from "react";
import { Card, Icon, PillAction, cx } from "@/components/ds";
import { part3AudioSrc, PART3_AUDIO } from "@/content/lesson-flow/part3-audio";
import { getPart3Card } from "@/content/lesson-flow/part3-cards";
import { MODEL_CARD_1, SKELETON, SLOT_LABEL, SLOT_LABEL_CHOICE, partSentences, type SkelSeg } from "@/content/lesson-flow/part3-skeleton";
import { REASON_CHIPS } from "@/content/lesson-flow/part3-shared";
import type { AnswerMapState, Part3PartLabel } from "@/content/lesson-flow/types";
import { formatClock } from "@/domain/part2/answer";
import { coverageText } from "./coverage";
import { SpeakButton } from "./LessonHelp";

/*
 * The shared Part 3 pieces: task card (tap a word for its Uzbek meaning), recording card, skeleton card and answer map.
 * Part 1.1 reuses them, so they take their content as props and know nothing about a particular lesson.
 */

/** P3-U2: small everyday words are not underlined, even where a meaning is stored: only the words worth a translation are. */
const PLAIN = new Set("a an the of to in on at for and or but is are was be been can could will would may might should must do does it its they them their he she we you i my your our with from by as that this these those not no more most very than so if when who which what have has had get got".split(" "));
const hasMeaning = (key: string, meanings: Record<string, string>) => meanings[key] !== undefined && !PLAIN.has(key) && key.length > 2;

const wordKey = (word: string) => word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** One FOR or AGAINST point: every word with a known meaning is a button; the tapped one is reported up. */
function Point({ text, meanings, tap, open, highlight, reasons, onTap }: { text: string; meanings: Record<string, string>; tap: boolean; open: string | null; highlight: boolean; reasons: boolean; onTap: (key: string) => void }) {
  return (
    <li className={cx("rounded-lg px-1.5 py-0.5 text-body", highlight && "bg-well font-semibold")} data-highlight={highlight || undefined} lang="en">
      {text.split(" ").map((word, i) => {
        const key = wordKey(word);
        const known = tap && hasMeaning(key, meanings);
        return (
          <span key={i}>
            {i > 0 && " "}
            {known ? (
              <TapWord word={word} wordId={key} active={open === key} onTap={onTap} />
            ) : (
              word
            )}
          </span>
        );
      })}
      {reasons && <MiniChips />}
    </li>
  );
}

/** The 5 ready reasons as small chips under a point (lesson 6, the easy card). */
export function MiniChips() {
  return (
    <span className="mt-0.5 flex flex-wrap gap-1" data-testid="p3-mini-chips" lang="uz">
      {REASON_CHIPS.map((chip) => (
        <span key={chip.word} className="rounded-full bg-well px-1.5 text-caption font-normal text-fg-muted">
          {chip.word}
        </span>
      ))}
    </span>
  );
}

function TapWord({ word, wordId, active, onTap }: { word: string; wordId: string; active: boolean; onTap: (key: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onTap(wordId)}
      aria-pressed={active}
      data-testid={`p3-word-${wordId}`}
      className={cx("rounded px-0.5 underline decoration-dotted decoration-fg-subtle underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent", active && "bg-accent/15")}
    >
      {word}
    </button>
  );
}

/**
 * The task card in full: the statement, FOR and AGAINST (two columns on phones, stacked under 340 px). Tapping a word
 * with a known meaning shows its Uzbek meaning under the card (lessons only; the scored retest and mocks never use this).
 */
export function TaskCard({ cardId, title, highlight, tapWords = true, reasons = false }: { cardId: string; title?: string; highlight?: string; tapWords?: boolean; reasons?: boolean }) {
  const task = getPart3Card(cardId);
  const [open, setOpen] = useState<string | null>(null);
  const onTap = (key: string) => setOpen((o) => (o === key ? null : key));
  const column = (label: "FOR" | "AGAINST", points: string[]) => (
    <div className="min-w-0">
      <p className="text-caption font-semibold tracking-wide text-fg-muted">{label}</p>
      <ul className="mt-0.5 space-y-0.5">
        {points.map((point) => (
          <Point key={point} text={point} meanings={task.meanings} tap={tapWords} open={open} highlight={highlight === point} reasons={reasons} onTap={onTap} />
        ))}
      </ul>
    </div>
  );
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p3-task" data-card={task.id}>
      {title && <p className="mb-1 text-caption font-medium text-fg-muted">{title}</p>}
      <p className="text-body font-semibold" lang="en">
        {task.statement}
      </p>
      <div className="mt-2 grid grid-cols-1 gap-3 min-[340px]:grid-cols-2">
        {column("FOR", task.forPoints)}
        {column("AGAINST", task.againstPoints)}
      </div>
      {open && task.meanings[open] && (
        <p role="status" className="mt-2 rounded-lg bg-well px-2 py-1 text-label" data-testid="p3-meaning">
          <span lang="en">{open}</span> → {task.meanings[open]}
        </p>
      )}
    </Card>
  );
}

/** The play button of one of Umid's recordings. The file is a placeholder until he sends it: until then the browser's own voice reads the
 *  same text (20 Dec: the button was dead for every student), and his recording takes over once the file is there. */
export function RecordingButton({ audio, text }: { audio: string; text: string }) {
  const src = part3AudioSrc(audio);
  const [state, setState] = useState<"checking" | "ready" | "missing">("checking");
  const [playing, setPlaying] = useState(false);
  const el = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(src, { method: "HEAD" })
      .then((res) => alive && setState(res.ok && (res.headers.get("content-type") ?? "").startsWith("audio") ? "ready" : "missing"))
      .catch(() => alive && setState("missing"));
    return () => {
      alive = false;
      el.current?.pause();
    };
  }, [src]);
  const toggle = () => {
    if (playing) {
      el.current?.pause();
      setPlaying(false);
      return;
    }
    el.current ??= new Audio(src);
    el.current.onended = () => setPlaying(false);
    void el.current.play().then(() => setPlaying(true), () => setState("missing"));
  };
  if (state === "missing") return <SpeakButton size="sm" text={text} rate={0.9} testId={`p3-play-${audio}`} />;
  return (
    <PillAction size="sm" variant="quiet" icon={playing ? "stop" : "sound"} onClick={toggle} disabled={state !== "ready"} testId={`p3-play-${audio}`}>
      {playing ? "To’xtatish" : "Tinglash"}
    </PillAction>
  );
}

/** An example answer: who speaks, how long, the recording, and the English text under it (so the student sees the answer with its task card). */
export function RecordingCard({ audio, speaker, text, seconds }: { audio: string; speaker?: string; text: string; seconds?: number }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="audio-card" data-audio={audio}>
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-well text-fg-muted">
          <Icon name="quote" size={16} />
        </span>
        <p className="min-w-0 flex-1 text-label font-medium text-fg-muted">
          {speaker ?? PART3_AUDIO[audio].speaker}
          {seconds !== undefined && ` · ${formatClock(seconds)}`}
        </p>
        <RecordingButton audio={audio} text={text} />
      </div>
      <p lang="en" className="mt-2 text-body italic">
        {text}
      </p>
    </Card>
  );
}

const GAP_CHIP = "rounded bg-well px-1.5 text-fg-muted";

function Seg({ seg, fill }: { seg: SkelSeg; fill: "preview" | "gaps" | "ideas" | "parens" }) {
  if (seg.k === "slot") {
    if (fill === "ideas") return <span className="rounded bg-accent/15 px-1" data-slot={seg.t}>{MODEL_CARD_1[seg.t]}</span>;
    if (fill === "parens") return <span data-slot={seg.t}>( )</span>;
    const label = fill === "gaps" && seg.t === "tomon" ? SLOT_LABEL_CHOICE : SLOT_LABEL[seg.t];
    return <span className={GAP_CHIP} data-slot={seg.t}>{`{${label}}`}</span>;
  }
  if (fill === "preview") return <span aria-hidden="true" className="select-none blur-[3px]">{seg.t}</span>;
  if (seg.k === "g") return <span className="rounded bg-good px-0.5" data-score-line="true">{seg.t}</span>;
  if (seg.k === "c") return <strong className="font-semibold">{seg.t}</strong>;
  return <span>{seg.t}</span>;
}

/** The skeleton (or some of its parts), each part labelled on the left. `fill` decides what the gaps show. */
export function SkeletonCard({ parts, fill, audio }: { parts: Part3PartLabel[]; fill: "preview" | "gaps" | "ideas" | "parens"; audio?: { audio: string; seconds: number } }) {
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="p3-skeleton" data-fill={fill}>
      {audio && (
        <div className="mb-2 flex items-center gap-2" data-audio={audio.audio}>
          <p className="min-w-0 flex-1 text-label font-medium text-fg-muted">
            {PART3_AUDIO[audio.audio].speaker} · {formatClock(audio.seconds)}
          </p>
          <RecordingButton audio={audio.audio} text={parts.flatMap((part) => partSentences(part)).join(" ")} />
        </div>
      )}
      {fill === "preview" && <span className="sr-only">Skelet: KIRISH, TARAFDOR, QARSHI, XULOSA</span>}
      <dl className="space-y-2" lang="en">
        {parts.map((part) => (
          <div key={part} className="grid grid-cols-[4.5rem_1fr] gap-2" data-part={part}>
            <dt className="pt-0.5 text-caption font-semibold tracking-wide text-fg-muted">{part}</dt>
            <dd className="min-w-0 text-body leading-7">
              {SKELETON[part].map((sentence, i) => (
                <span key={i}>
                  {i > 0 && " "}
                  {sentence.map((seg, j) => (
                    <span key={j}>
                      {j > 0 && seg.t !== "." && seg.t !== "," && " "}
                      <Seg seg={seg} fill={fill} />
                    </span>
                  ))}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

/**
 * The answer map's parts and their share of the 2 minutes (Kirish 0:15 · Tarafdor 0:45 · Qarshi 0:45 · Xulosa 0:15), so
 * Qarshi starts at 1:00 and Xulosa at 1:45. Sentence-case labels (the skeleton's own labels stay KIRISH …).
 */
const MAP_PARTS: { name: Part3PartLabel; label: string; span: number }[] = [
  { name: "KIRISH", label: "Kirish", span: 1 },
  { name: "TARAFDOR", label: "Tarafdor", span: 3 },
  { name: "QARSHI", label: "Qarshi", span: 3 },
  { name: "XULOSA", label: "Xulosa", span: 1 },
];

/**
 * The answer map: Kirish · Tarafdor · Qarshi · Xulosa as 8px segments (what is covered, "15 soniya tayyor", is the
 * header's second line, not a running clock), a marker at 1:00 (Qarshi must have started) and at 1:45 (the emergency exit). Grey =
 * not reached, blue = done or in progress; the current part's label is bold.
 */
export function AnswerMap({ map, coverage = true }: { map: AnswerMapState; /** In the page header the coverage is the header's second line instead. */ coverage?: boolean }) {
  return (
    <div className="mt-1" data-testid="answer-map">
      {coverage && (
        <p className="mb-1 flex items-baseline justify-between text-caption text-fg-muted">
          <span className="font-medium text-fg">Javobingiz</span>
          <span className="tabular-nums" data-testid="answer-map-covered">{coverageText(map.seconds ?? 0)}</span>
        </p>
      )}
      <ol aria-label="Javob qismlari" className="relative grid gap-1" style={{ gridTemplateColumns: MAP_PARTS.map((p) => `${p.span}fr`).join(" ") }}>
        {MAP_PARTS.map((part, i) => {
          const state = map.parts[i];
          return (
            <li key={part.name} className="min-w-0" data-state={state ?? "empty"} aria-current={state === "progress" ? "step" : undefined}>
              <span className={cx("block h-2 overflow-hidden rounded-full bg-well", state === "progress" && "ring-1 ring-accent ring-offset-1 ring-offset-page")}>
                {state && <span className="block h-full rounded-full bg-accent" style={{ width: state === "done" ? "100%" : "40%" }} />}
              </span>
              <span className={cx("mt-0.5 flex items-center gap-0.5 whitespace-nowrap text-[0.625rem] leading-3", i === MAP_PARTS.length - 1 ? "justify-end" : "justify-center", state === "progress" ? "font-bold text-fg" : state ? "font-normal text-fg" : "font-normal text-fg-muted")}>
                {state === "done" && <Icon name="check" size={9} className="shrink-0" />}
                <span>{part.label}</span>
                {state === "done" && <span className="sr-only">tayyor</span>}
                {state === "progress" && <span className="sr-only">hozir shu qism</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="relative h-3 text-[0.625rem] leading-3 tabular-nums text-fg-muted" aria-hidden="true" data-testid="answer-map-markers">
        <span className="absolute top-0 -translate-x-1/2 border-l border-fg-subtle pl-1" style={{ left: "50%" }}>1:00</span>
        <span className="absolute top-0 -translate-x-1/2 border-l border-fg-subtle pl-1" style={{ left: "87.5%" }}>1:45</span>
      </div>
    </div>
  );
}
