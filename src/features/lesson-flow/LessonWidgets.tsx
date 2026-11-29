"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Card, Icon, Notice, PillAction, ProgressBar, TextField, cx } from "@/components/ds";
import {
  cleanDetail,
  endSentences,
  middle1Sentences,
  middle2Sentences,
  q3Sentences,
  sentenceText,
  startSentences,
  validAge,
  validYear,
  type CardLine,
  type ChunkKey,
  type FormField,
  type Item,
  type LessonContext,
  type QNumber,
  type Seg,
  type Sentence,
  type StudentDetails,
} from "@/content/lesson-flow";
import { useAudioRecorder } from "@/features/speaking-practice/hooks/useAudioRecorder";
import type { SoundName } from "./sounds";
import { PASS_RATIO, clock, firstLetterOnly, heardPhrase, hiddenInRound2, matchRatio, roundWords } from "./speech";
import { speakEnglish, stopSpeaking, useSpeechCheck } from "./useSpeech";

/** What the interactive pieces tell the player. */
export interface Actions {
  setDetail: (id: keyof StudentDetails, value: string) => void;
  /** An interactive item (rounds, drill, speaking, a confirmed form) is finished. */
  done: (id: string) => void;
  /** Mark a chunk for extra review (many peeks), or clear the mark. */
  review: (chunk: ChunkKey, on: boolean) => void;
  /** The join round was said once more (the cue words fade as this grows). */
  joinRun: () => void;
  joinRuns: number;
  /** Scroll the chat to its newest line (unless the student scrolled by hand). */
  scroll: () => void;
  sound: (name: SoundName) => void;
  hydrated: boolean;
  reduce: boolean;
}

const QUESTION_BAR = "border-l-2 border-accent pl-3 text-accent";

/** A message bubble (also used by the interactive pieces for their own lines). */
export function Bubble({ text, tone }: { text: string; tone?: "good" | "mistake" }) {
  return (
    <p
      data-testid="lesson-msg"
      data-tone={tone}
      className={cx(
        "lesson-pop max-w-[90%] whitespace-pre-line rounded-2xl rounded-bl-md px-4 py-2.5 text-lead shadow-card",
        tone === "good" ? "bg-good" : "bg-card",
        tone === "mistake" && "ring-1 ring-mark",
      )}
    >
      {text}
    </p>
  );
}

/* ───────────────────────── answer text ───────────────────────── */

function splitSpaces(text: string): [string, string, string] {
  const m = /^(\s*)(.*?)(\s*)$/s.exec(text);
  return [m?.[1] ?? "", m?.[2] ?? text, m?.[3] ?? ""];
}

function PieceView({ piece, onWhy }: { piece: Seg; onWhy?: (why: string) => void }) {
  switch (piece.k) {
    case "score": {
      const [lead, core, trail] = splitSpaces(piece.t);
      return (
        <>
          {lead}
          {piece.why ? (
            <button
              type="button"
              data-testid="score-line"
              onClick={() => onWhy?.(piece.why!)}
              className="rounded-md bg-good px-1 text-left font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {core}
            </button>
          ) : (
            <span className="rounded-md bg-good px-1 font-medium">{core}</span>
          )}
          {trail}
        </>
      );
    }
    case "slot":
      return (
        <span data-slot className="mx-0.5 inline-block rounded-md bg-well px-1.5 font-medium text-fg">
          {piece.t || "▢"}
        </span>
      );
    case "detail":
      return piece.t ? (
        <>{piece.t}</>
      ) : (
        <span data-detail-empty className="mx-0.5 inline-block min-w-7 rounded-md border border-dashed border-fg-subtle px-1.5 text-center text-fg-muted">
          ▢
        </span>
      );
    case "fill":
      return <span className="rounded-md bg-well px-1 font-semibold text-fg">{piece.t}</span>;
    case "bold":
      return <strong className="font-semibold">{piece.t}</strong>;
    default:
      return <>{piece.t}</>;
  }
}

function QBadge({ q }: { q: QNumber }) {
  return (
    <span className="mr-1.5 inline-flex h-5 items-center rounded-full bg-accent px-1.5 align-middle text-caption font-semibold text-on-primary" aria-label={`${q}-savolga javob`}>
      Q{q}
    </span>
  );
}

/** The sentences of an answer. With `q`, each sentence is its own line with a brand bar and a Q badge. */
export function AnswerText({ sentences, q, onWhy }: { sentences: Sentence[]; q?: QNumber; onWhy?: (why: string) => void }) {
  if (q) {
    return (
      <div className="space-y-1.5">
        {sentences.map((s, i) => (
          <p key={i} data-q={q} className={cx("text-body", QUESTION_BAR)} lang="en">
            <QBadge q={q} />
            {s.map((p, j) => (
              <PieceView key={j} piece={p} onWhy={onWhy} />
            ))}
          </p>
        ))}
      </div>
    );
  }
  return (
    <p className="text-body" lang="en">
      {sentences.map((s, i) => (
        <span key={i}>
          {s.map((p, j) => (
            <PieceView key={j} piece={p} onWhy={onWhy} />
          ))}{" "}
        </span>
      ))}
    </p>
  );
}

function Legend({ keys }: { keys: Array<"score" | "slot"> }) {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-fg-muted">
      {keys.includes("score") && (
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded-md bg-good px-1.5 font-medium text-fg">yashil</span> — ballni ko’taradi (bossangiz, sababi chiqadi)
        </span>
      )}
      {keys.includes("slot") && (
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded-md bg-well px-1.5 font-medium text-fg">kulrang</span> — savolga qarab o’zgaradi
        </span>
      )}
    </p>
  );
}

export function TextCard({ item }: { item: Extract<Item, { kind: "text" }> }) {
  const [why, setWhy] = useState<string | null>(null);
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="text-card">
      {item.title && <h2 className="mb-2 text-body font-semibold">{item.title}</h2>}
      <AnswerText sentences={item.sentences} q={item.q} onWhy={setWhy} />
      {item.legend && <Legend keys={item.legend} />}
      {why && (
        <p role="status" data-testid="score-why" className="mt-2 rounded-tile bg-well px-3 py-2 text-label">
          {why}
        </p>
      )}
    </Card>
  );
}

export function AudioCard({ item }: { item: Extract<Item, { kind: "audio" }> }) {
  const [why, setWhy] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const listen = () => {
    if (playing) {
      stopSpeaking();
      setPlaying(false);
      return;
    }
    if (speakEnglish(item.text)) setPlaying(true);
  };
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      if (!window.speechSynthesis.speaking) setPlaying(false);
    }, 400);
    return () => window.clearInterval(id);
  }, [playing]);
  useEffect(() => stopSpeaking, []);
  return (
    <Card className="lesson-pop max-w-[95%] !p-4 sm:!p-4" data-testid="audio-card">
      <div className="flex items-center gap-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-well text-fg-muted">
          <Icon name="quote" size={16} />
        </span>
        <p className="min-w-0 flex-1 text-label font-medium text-fg-muted">
          {item.speaker ?? "Javob"}
          {item.seconds ? ` · ${clock(item.seconds)}` : ""}
        </p>
        {item.listen && (
          <PillAction size="sm" variant="quiet" icon={playing ? "stop" : "play"} onClick={listen} testId="audio-listen">
            {playing ? "To’xtatish" : "Tinglash"}
          </PillAction>
        )}
      </div>
      <div className="mt-2">
        {item.sentences ? (
          <AnswerText sentences={item.sentences} q={item.q} onWhy={setWhy} />
        ) : (
          <p lang="en" className="text-body italic">
            {item.text}
          </p>
        )}
      </div>
      {why && (
        <p role="status" className="mt-2 rounded-tile bg-well px-3 py-2 text-label">
          {why}
        </p>
      )}
    </Card>
  );
}

/* ───────────────────────── details form ───────────────────────── */

export function FormView({ item, ctx, act }: { item: Extract<Item, { kind: "form" }>; ctx: LessonContext; act: Actions }) {
  return (
    <Card className="lesson-pop w-full !p-4 sm:!p-4" data-testid={`form-${item.id}`}>
      <div className="space-y-4">
        {item.fields.map((field) => (
          <FieldView key={field.id} field={field} formId={item.id} details={ctx.details} act={act} confirmed={!!ctx.done[item.id]} />
        ))}
      </div>
    </Card>
  );
}

function FieldView({ field, formId, details, act, confirmed }: { field: FormField; formId: string; details: StudentDetails; act: Actions; confirmed: boolean }) {
  const value = details[field.id] ?? "";
  const [otherOpen, setOtherOpen] = useState(false);
  const custom = value !== "" && !!field.chips && !field.chips.includes(value);
  const showOther = !!field.other && (otherOpen || custom);
  const set = (v: string) => act.setDetail(field.id, field.english || field.type === "text" ? cleanDetail(v) : v);
  const inputId = `${formId}-${field.id}`;

  if (field.type === "number") {
    const bad = value !== "" && (field.id === "year" ? !validYear(value) : field.id === "age" ? !validAge(value) : false);
    return (
      <div>
        <TextField
          id={inputId}
          label={field.label}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          placeholder={field.placeholder}
          value={value}
          aria-invalid={bad || undefined}
          hint={bad ? (field.id === "year" ? "To’rt xonali yil, masalan 2024" : "Yoshingizni raqamda yozing") : undefined}
          onChange={(e) => act.setDetail(field.id, e.target.value.replace(/\D/g, "").slice(0, 4))}
        />
      </div>
    );
  }

  if (field.type === "text") {
    return (
      <div className="space-y-2">
        <TextField
          id={inputId}
          label={field.label}
          lang="en"
          autoComplete="off"
          maxLength={60}
          placeholder={field.placeholder}
          value={value}
          onChange={(e) => {
            set(e.target.value);
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          {field.chips?.map((chip) => (
            <button
              key={chip}
              type="button"
              lang="en"
              disabled={!act.hydrated}
              aria-pressed={value === chip}
              onClick={() => {
                set(chip);
                act.done(formId);
              }}
              className={cx(
                "h-11 rounded-full border px-4 text-lead font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                value === chip ? "border-fg bg-good" : "border-line bg-card hover:bg-well",
              )}
            >
              {chip}
            </button>
          ))}
          <PillAction size="lg" variant={confirmed ? "quiet" : "primary"} disabled={!value.trim() || !act.hydrated} onClick={() => act.done(formId)} testId={`confirm-${formId}`}>
            Tayyor
          </PillAction>
        </div>
      </div>
    );
  }

  return (
    <fieldset className="space-y-2">
      <legend className="text-label font-medium text-fg-muted">{field.label}</legend>
      <div className="flex flex-wrap gap-2">
        {field.chips?.map((chip) => (
          <button
            key={chip}
            type="button"
            lang={field.english ? "en" : undefined}
            disabled={!act.hydrated}
            aria-pressed={value === chip}
            data-testid={`chip-${field.id}-${chip}`}
            onClick={() => {
              setOtherOpen(false);
              set(chip);
            }}
            className={cx(
              "h-11 rounded-full border px-4 text-lead font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              value === chip ? "border-fg bg-good" : "border-line bg-card hover:bg-well",
            )}
          >
            {chip}
          </button>
        ))}
        {field.other && (
          <button
            type="button"
            disabled={!act.hydrated}
            aria-pressed={showOther}
            data-testid={`chip-${field.id}-other`}
            onClick={() => {
              setOtherOpen(true);
              if (!custom) act.setDetail(field.id, "");
            }}
            className={cx(
              "h-11 rounded-full border px-4 text-lead font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              showOther ? "border-fg bg-good" : "border-line bg-card hover:bg-well",
            )}
          >
            + boshqa
          </button>
        )}
      </div>
      {showOther && (
        <TextField
          id={inputId}
          label="O’zingiznikini yozing"
          lang="en"
          autoComplete="off"
          maxLength={40}
          hint={field.hint}
          value={custom ? value : ""}
          onChange={(e) => set(e.target.value)}
        />
      )}
    </fieldset>
  );
}

/* ───────────────────────── the memorising rounds ───────────────────────── */

type Take = { state: "idle" } | { state: "listening"; self: boolean } | { state: "missed"; count: number };

/**
 * Round 1: read the text aloud ("Tinglash" / "O’qish"). Round 2: about half the words hidden. Round 3: first letters
 * only. Peeks never block and are counted quietly; after round 3 the student always moves on. A sentence passes the
 * speech check at ~80% of its words; where the browser has no speech-to-text, the student confirms it themselves.
 */
export function RoundsView({ item, act }: { item: Extract<Item, { kind: "rounds" }>; ctx: LessonContext; act: Actions }) {
  const speech = useSpeechCheck();
  const [stage, setStage] = useState(0);
  const [pass, setPass] = useState<boolean[]>([]);
  const [take, setTake] = useState<Take>({ state: "idle" });
  const [peek, setPeek] = useState<number | null>(null);
  const [slowOn, setSlowOn] = useState(false);
  const [peekCount, setPeekCount] = useState(0);
  const finished = useRef(false);
  const full = item.sentences.map(sentenceText).join(" ");
  const round = stage <= 0 ? 1 : stage <= 1 ? 2 : 3;
  const sentenceRound = stage === 1 || stage === 3;
  const current = pass.findIndex((p) => !p);

  useEffect(() => {
    act.scroll();
  }, [stage, take, act]);

  useEffect(() => () => stopSpeaking(), []);

  const startRound = (next: 1 | 3) => {
    setPass(item.sentences.map(() => false));
    setTake({ state: "idle" });
    setPeek(null);
    setStage(next);
  };

  // The round is complete when every sentence passed.
  useEffect(() => {
    if (!sentenceRound || pass.length === 0 || pass.some((p) => !p)) return;
    const id = window.setTimeout(() => {
      if (stage === 1) setStage(2);
      else if (!finished.current) {
        finished.current = true;
        act.review(item.chunk, peekCount >= 4);
        act.done(item.id);
        setStage(4);
      } else setStage(4);
    }, 400);
    return () => window.clearTimeout(id);
  }, [pass, sentenceRound, stage, act, item.chunk, item.id, peekCount]);

  const doPeek = () => {
    if (current < 0) return;
    setPeekCount((n) => n + 1);
    setPeek(current);
    window.setTimeout(() => setPeek(null), 3000);
  };

  const say = () => {
    const ok = speech.start();
    setTake({ state: "listening", self: !ok });
  };

  const finishTake = async (index: number) => {
    const target = sentenceText(item.sentences[index]);
    const { text, failed } = await speech.stop();
    const self = take.state === "listening" && take.self;
    if (self || failed || !speech.supported) return passSentence(index);
    if (matchRatio(target, text) >= PASS_RATIO) return passSentence(index);
    setTake({ state: "missed", count: take.state === "missed" ? take.count + 1 : 1 });
    act.sound("mistake");
  };
  const passSentence = (index: number) => {
    act.sound("correct");
    setPass((p) => p.map((v, i) => (i === index ? true : v)));
    setTake({ state: "idle" });
  };

  const read = async () => {
    if (take.state === "listening") {
      await speech.stop();
      setTake({ state: "idle" });
      setStage(1);
      setPass(item.sentences.map(() => false));
      return;
    }
    const ok = speech.start();
    setTake({ state: "listening", self: !ok });
  };

  return (
    <div className="space-y-3" data-testid={`rounds-${item.id}`} data-stage={stage}>
      {stage === 0 && (
        <div className="lesson-pop flex flex-wrap items-center gap-2">
          <PillAction
            size="lg"
            variant="quiet"
            icon="play"
            testId="round-listen"
            onClick={() => {
              setSlowOn(false);
              speakEnglish(full);
            }}
          >
            Tinglash
          </PillAction>
          {item.slow !== undefined && (
            <PillAction
              size="lg"
              variant="quiet"
              testId="round-slow"
              onClick={() => {
                setSlowOn(true);
                speakEnglish(sentenceText(item.sentences[item.slow!]), 0.6);
              }}
            >
              Shartli gapni sekin tinglash
            </PillAction>
          )}
          <PillAction size="lg" icon="mic" disabled={!act.hydrated} onClick={read} testId="round-read">
            {take.state === "listening" ? "Tayyor" : "O’qish"}
          </PillAction>
          {take.state === "listening" && speech.supported && !take.self && (
            <p role="status" className="text-label text-fg-muted">
              Tinglayapman…
            </p>
          )}
          {slowOn && <span className="sr-only">Sekin o’qilmoqda</span>}
        </div>
      )}

      {stage >= 1 && <Bubble text="Zo’r, 1-bosqich tayyor!" tone="good" />}
      {stage >= 1 && <Bubble text="Endi so’zlarning yarmi yashirin. Butun strukturani xotiradan aytib ko’ring." />}
      {stage === 1 && <RoundPanel item={item} round={2} pass={pass} peek={peek} current={current} take={take} speech={speech} onPeek={doPeek} onSay={say} onDone={finishTake} onSkip={passSentence} act={act} />}

      {stage >= 2 && (
        <>
          {stage >= 2 && <MaskedPanel item={item} round={2} pass={item.sentences.map(() => true)} current={-1} peek={null} />}
          <Bubble text="Ajoyib! Oxirgi bosqich qoldi: faqat bosh harflar." tone="good" />
        </>
      )}
      {stage === 2 && (
        <PillAction size="lg" className="w-full" onClick={() => startRound(3)} disabled={!act.hydrated} testId="round-three">
          3-bosqich
        </PillAction>
      )}
      {stage >= 3 && <Bubble text="✓ 2-bosqich tayyor!" tone="good" />}
      {stage >= 3 && <Bubble text="Oxirgi bosqich: faqat bosh harflar qoldi. Shundan keyin struktura sizniki." />}
      {stage === 3 && <RoundPanel item={item} round={3} pass={pass} peek={peek} current={current} take={take} speech={speech} onPeek={doPeek} onSay={say} onDone={finishTake} onSkip={passSentence} act={act} />}
      {stage >= 4 && (
        <>
          <MaskedPanel item={item} round={3} pass={item.sentences.map(() => true)} current={-1} peek={null} />
          {peekCount >= 4 && (
            <div className="lesson-pop flex flex-wrap items-center gap-2">
              <Bubble text="Ko’p qarab oldingiz. Xohlasangiz, yana bir marta aytib ko’ring. Majburiy emas: keyingi darsda bu qismni yana eslatamiz." />
              <PillAction
                size="lg"
                variant="quiet"
                icon="retry"
                testId="round-again"
                onClick={() => {
                  setPeekCount(0);
                  startRound(3);
                }}
              >
                Yana bir marta
              </PillAction>
            </div>
          )}
        </>
      )}
      <span className="hidden" data-round={round} />
    </div>
  );
}

interface PanelProps {
  item: Extract<Item, { kind: "rounds" }>;
  round: 2 | 3;
  pass: boolean[];
  peek: number | null;
  current: number;
}

function MaskedPanel({ item, round, pass, peek, current }: PanelProps) {
  return (
    <Card className="lesson-pop w-full !p-4 sm:!p-4" data-testid="round-text" data-round={round}>
      <p className="text-body leading-relaxed" lang="en">
        {item.sentences.map((sentence, i) => {
          const list = roundWords(sentence);
          const hide = round === 2 ? hiddenInRound2(list) : list.map(() => true);
          const shown = pass[i] || peek === i;
          return (
            <span
              key={i}
              data-current={i === current || undefined}
              className={cx("mr-1 inline rounded-md px-0.5", i === current && "bg-well")}
            >
              {list.map((w, j) => (
                <span key={j} className={cx(!shown && hide[j] && "text-fg-muted")}>
                  {shown || !hide[j] ? w.text : round === 2 ? w.text.replace(/[A-Za-z0-9'’]+/g, "▢") : firstLetterOnly(w.text)}{" "}
                </span>
              ))}
            </span>
          );
        })}
      </p>
    </Card>
  );
}

function RoundPanel(
  props: PanelProps & {
    take: Take;
    speech: ReturnType<typeof useSpeechCheck>;
    onPeek: () => void;
    onSay: () => void;
    onDone: (index: number) => void;
    onSkip: (index: number) => void;
    act: Actions;
  },
) {
  const { take, current, speech, onPeek, onSay, onDone, onSkip, act } = props;
  return (
    <div className="space-y-3">
      <MaskedPanel {...props} />
      {current >= 0 && (
        <div className="lesson-pop flex flex-wrap items-center gap-2">
          <PillAction size="lg" variant="quiet" icon="eyeOff" disabled={!act.hydrated || take.state === "listening"} onClick={onPeek} testId="round-peek">
            Ko’rish
          </PillAction>
          {take.state === "listening" ? (
            <PillAction size="lg" icon="check" onClick={() => onDone(current)} testId="round-done">
              {take.self || !speech.supported ? "Aytdim" : "Tayyor"}
            </PillAction>
          ) : (
            <PillAction size="lg" icon="mic" disabled={!act.hydrated} onClick={onSay} testId="round-say">
              Aytish
            </PillAction>
          )}
          {take.state === "missed" && (
            <>
              <p role="status" className="basis-full text-label text-fg-muted">
                Hamma so’zlar aniq chiqmadi. Yana bir marta urinib ko’ring, yoki o’tkazib yuboring.
              </p>
              <button
                type="button"
                onClick={() => onSkip(current)}
                className="inline-flex h-11 items-center px-3 text-label font-medium text-fg-muted underline underline-offset-2 hover:text-fg"
              >
                O’tkazib yuborish
              </button>
            </>
          )}
          {take.state === "listening" && speech.supported && !take.self && (
            <p role="status" className="basis-full text-label text-fg-muted">
              Tinglayapman…
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── the join round ───────────────────────── */

/** After 3b: the whole MIDDLE in one go from one cue word per sentence. The cues fade the more it is practised. */
export function JoinView({ item, act }: { item: Extract<Item, { kind: "join" }>; act: Actions }) {
  const speech = useSpeechCheck();
  const [take, setTake] = useState<"idle" | "listening" | "missed" | "passed">("idle");
  const [self, setSelf] = useState(false);
  const runs = act.joinRuns;
  const cues = runs === 0 ? item.cues : runs === 1 ? item.cues.filter((_, i) => i % 2 === 0) : item.cues.slice(0, 1);
  const target = item.sentences.map(sentenceText).join(" ");

  useEffect(() => {
    act.scroll();
  }, [take, act]);

  const finish = async () => {
    const { text, failed } = await speech.stop();
    if (self || failed || !speech.supported || matchRatio(target, text) >= PASS_RATIO) return complete();
    setTake("missed");
    act.sound("mistake");
  };
  const complete = () => {
    act.sound("correct");
    act.joinRun();
    act.done(item.id);
    setTake("passed");
  };

  return (
    <div className="space-y-3" data-testid="join-round">
      <Bubble text={item.intro} />
      <Card className="lesson-pop w-full !p-4 sm:!p-4">
        <p className="text-label font-medium text-fg-muted">{runs >= 2 ? "Tayanch so’z" : "Tayanch so’zlar"}</p>
        <ol className="mt-2 flex flex-wrap items-center gap-1.5" lang="en">
          {cues.map((cue, i) => (
            <li key={cue} className="flex items-center gap-1.5">
              <span className="rounded-full bg-well px-3 py-1 text-body font-medium">{cue}</span>
              {i < cues.length - 1 && <span aria-hidden="true">→</span>}
            </li>
          ))}
        </ol>
        {runs >= 1 && <p className="mt-2 text-label text-fg-muted">Tayanch so’zlar kamayib boryapti: siz allaqachon bilasiz.</p>}
      </Card>
      {take !== "passed" && (
        <div className="lesson-pop flex flex-wrap items-center gap-2">
          {take === "listening" ? (
            <PillAction size="lg" icon="check" onClick={() => void finish()} testId="join-done">
              {self || !speech.supported ? "Aytdim" : "Tayyor"}
            </PillAction>
          ) : (
            <PillAction
              size="lg"
              icon="mic"
              disabled={!act.hydrated}
              testId="join-say"
              onClick={() => {
                const ok = speech.start();
                setSelf(!ok);
                setTake("listening");
              }}
            >
              Aytish
            </PillAction>
          )}
          {take === "listening" && speech.supported && !self && (
            <p role="status" className="text-label text-fg-muted">
              Tinglayapman…
            </p>
          )}
          {take === "missed" && (
            <>
              <p role="status" className="basis-full text-label text-fg-muted">
                Hamma so’zlar aniq chiqmadi. Yana bir marta urinib ko’ring, yoki o’tkazib yuboring.
              </p>
              <button
                type="button"
                onClick={complete}
                className="inline-flex h-11 items-center px-3 text-label font-medium text-fg-muted underline underline-offset-2 hover:text-fg"
              >
                O’tkazib yuborish
              </button>
            </>
          )}
        </div>
      )}
      {take === "passed" && <Bubble text="✓ Ikkala qism birlashdi." tone="good" />}
    </div>
  );
}

/* ───────────────────────── the flip drill ───────────────────────── */

/** Lesson 4: the same END for the opposite outcome. Only the five ( ) words change; help is below. */
export function FlipView({ item, act }: { item: Extract<Item, { kind: "flip" }>; act: Actions }) {
  const speech = useSpeechCheck();
  const [take, setTake] = useState<"idle" | "listening" | "missed" | "passed">("idle");
  const [self, setSelf] = useState(false);
  const [peek, setPeek] = useState(false);
  const target = item.target.map(sentenceText).join(" ");

  useEffect(() => {
    act.scroll();
  }, [take, peek, act]);

  const finish = async () => {
    const { text, failed } = await speech.stop();
    if (self || failed || !speech.supported || matchRatio(target, text) >= PASS_RATIO) {
      act.sound("correct");
      act.done(item.id);
      setTake("passed");
      return;
    }
    setTake("missed");
    act.sound("mistake");
  };

  return (
    <div className="space-y-3" data-testid="flip-drill">
      <Card className="lesson-pop w-full !p-4 sm:!p-4">
        <AnswerText sentences={peek || take === "passed" ? item.target : item.gaps} q={2} />
      </Card>
      <Card className="lesson-pop w-full !p-4 sm:!p-4" data-testid="flip-help">
        <h2 className="mb-2 text-body font-semibold">Yordam</h2>
        <ul className="space-y-1" lang="en">
          {item.help.map((line: CardLine) => (
            <li key={line.text} className="text-body">
              {line.text}
            </li>
          ))}
        </ul>
      </Card>
      {take !== "passed" && (
        <div className="lesson-pop flex flex-wrap items-center gap-2">
          <PillAction
            size="lg"
            variant="quiet"
            icon="eyeOff"
            disabled={!act.hydrated || take === "listening"}
            testId="flip-peek"
            onClick={() => {
              setPeek(true);
              window.setTimeout(() => setPeek(false), 3000);
            }}
          >
            Ko’rish
          </PillAction>
          {take === "listening" ? (
            <PillAction size="lg" icon="check" onClick={() => void finish()} testId="flip-done">
              {self || !speech.supported ? "Aytdim" : "Tayyor"}
            </PillAction>
          ) : (
            <PillAction
              size="lg"
              icon="mic"
              disabled={!act.hydrated}
              testId="flip-say"
              onClick={() => {
                const ok = speech.start();
                setSelf(!ok);
                setTake("listening");
              }}
            >
              Aytish
            </PillAction>
          )}
          {take === "listening" && speech.supported && !self && (
            <p role="status" className="text-label text-fg-muted">
              Tinglayapman…
            </p>
          )}
          {take === "missed" && (
            <>
              <p role="status" className="basis-full text-label text-fg-muted">
                Almashgan so’zlar aniq chiqmadi. Yordamga qarab, yana bir marta urinib ko’ring.
              </p>
              <button
                type="button"
                onClick={() => {
                  act.done(item.id);
                  setTake("passed");
                }}
                className="inline-flex h-11 items-center px-3 text-label font-medium text-fg-muted underline underline-offset-2 hover:text-fg"
              >
                O’tkazib yuborish
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── speak + quick check ───────────────────────── */

type SpeakPhase = "idle" | "recording" | "selfcheck" | "result";

/**
 * Lesson 5: speak the question-3 formula for about 30 seconds. The time comes from the microphone recording itself
 * (works on every phone); the word check uses the browser's speech-to-text where it exists, otherwise the student ticks
 * three steps. Nothing is scored, nothing is sent, the recording is thrown away.
 */
export function SpeakView({ item, act }: { item: Extract<Item, { kind: "speak" }>; act: Actions }) {
  const recorder = useAudioRecorder();
  const speech = useSpeechCheck();
  const [phase, setPhase] = useState<SpeakPhase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [found, setFound] = useState<Record<string, boolean>>({});
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [micProblem, setMicProblem] = useState(false);
  const startedAt = useRef(0);
  const stopping = useRef(false);
  const heardRef = useRef<{ text: string; failed: boolean } | null>(null);

  useEffect(() => {
    act.scroll();
  }, [phase, act]);

  useEffect(() => {
    if (phase !== "recording") return;
    const id = window.setInterval(() => setElapsed((performance.now() - startedAt.current) / 1000), 250);
    return () => window.clearInterval(id);
  }, [phase]);

  const stopTake = useCallback(async () => {
    if (stopping.current) return;
    stopping.current = true;
    const [rec, heard] = await Promise.all([recorder.stop(), speech.stop()]);
    // The time comes from the recording itself; only without one is the clock used.
    const wall = (performance.now() - startedAt.current) / 1000;
    setSeconds(rec ? rec.durationMs / 1000 : wall);
    recorder.discard();
    recorder.releaseStream();
    heardRef.current = heard;
    if (speech.supported && !heard.failed && heard.text.trim()) {
      setFound(Object.fromEntries(item.steps.map((s) => [s.id, s.words.some((w) => heardPhrase(heard.text, w))])));
      setPhase("result");
      act.done(item.id);
    } else {
      setPhase("selfcheck");
    }
    stopping.current = false;
  }, [recorder, speech, item.steps, item.id, act]);

  // A safety stop at twice the aim, so a forgotten recording does not run on.
  useEffect(() => {
    if (phase === "recording" && elapsed >= item.seconds * 2) void stopTake();
  }, [phase, elapsed, item.seconds, stopTake]);

  const begin = async () => {
    stopping.current = false;
    setFound({});
    setTicked({});
    setElapsed(0);
    const ok = await recorder.requestMicrophone();
    setMicProblem(!ok);
    if (ok) recorder.start();
    speech.start();
    startedAt.current = performance.now();
    setPhase("recording");
  };

  const confirmSelf = () => {
    setFound(ticked);
    setPhase("result");
    act.done(item.id);
  };

  const short = seconds < item.minSeconds;
  const allFound = item.steps.every((s) => found[s.id]);

  return (
    <div className="space-y-3" data-testid={`speak-${item.id}`} data-phase={phase}>
      {(phase === "idle" || phase === "recording") && (
        <Card className="lesson-pop w-full !p-4 sm:!p-4">
          <div className="flex items-center justify-between text-label text-fg-muted">
            <span>{phase === "recording" ? "Yozilmoqda…" : "Tayyor bo’lsangiz, boshlang"}</span>
            <span data-testid="speak-clock">
              {clock(phase === "recording" ? elapsed : 0)} / {clock(item.seconds)}
            </span>
          </div>
          <ProgressBar value={(phase === "recording" ? elapsed : 0) / item.seconds} label="Gapirish vaqti" className="mt-2" />
          <div className="mt-3">
            {phase === "idle" ? (
              <PillAction size="lg" icon="mic" className="w-full" disabled={!act.hydrated} onClick={() => void begin()} testId="speak-start">
                Gapirish
              </PillAction>
            ) : (
              <PillAction size="lg" icon="stop" className="w-full" onClick={() => void stopTake()} testId="speak-stop">
                To’xtatish
              </PillAction>
            )}
          </div>
          {micProblem && phase === "recording" && (
            <Notice className="mt-3 text-label">Mikrofon ochilmadi. Baribir gapiring: vaqt soat bo’yicha olinadi, so’zlarni esa o’zingiz belgilaysiz.</Notice>
          )}
        </Card>
      )}

      {phase === "selfcheck" && (
        <Card className="lesson-pop w-full !p-4 sm:!p-4" data-testid="speak-selfcheck">
          <h2 className="mb-1 text-body font-semibold">O’zingizni tekshiring</h2>
          <p className="mb-2 text-label text-fg-muted">Brauzeringiz so’zlarni tekshira olmaydi. Aytgan qadamlaringizni belgilang:</p>
          <ul className="space-y-1">
            {item.steps.map((step) => (
              <li key={step.id}>
                <label className="flex min-h-11 items-center gap-3 text-body">
                  <input
                    type="checkbox"
                    className="size-5 accent-[var(--color-primary)]"
                    checked={!!ticked[step.id]}
                    onChange={(e) => setTicked((t) => ({ ...t, [step.id]: e.target.checked }))}
                    data-testid={`tick-${step.id}`}
                  />
                  {step.label}
                </label>
              </li>
            ))}
          </ul>
          <PillAction size="lg" className="mt-3 w-full" onClick={confirmSelf} testId="speak-confirm">
            Tekshirish
          </PillAction>
        </Card>
      )}

      {phase === "result" && (
        <>
          <Card className="lesson-pop w-full !p-4 sm:!p-4" data-testid="speak-result">
            <ul className="space-y-2">
              {item.steps.map((step) => (
                <li key={step.id} className="flex items-start gap-2 text-body" data-step={step.id} data-found={found[step.id] ? "yes" : "no"}>
                  {found[step.id] ? (
                    <Icon name="check" size={16} className="mt-1 shrink-0" />
                  ) : (
                    <span aria-hidden="true" className="mt-0.5 w-4 shrink-0 text-center font-semibold text-mark">
                      !
                    </span>
                  )}
                  <span>
                    <span className="sr-only">{found[step.id] ? "Bor: " : "Yo’q: "}</span>
                    {found[step.id] ? step.label : step.hint}
                  </span>
                </li>
              ))}
              <li className="flex items-start gap-2 text-body" data-testid="speak-time">
                <Icon name="clock" size={16} className="mt-1 shrink-0" />
                <span>{clock(seconds)}</span>
              </li>
            </ul>
          </Card>
          {allFound && !short && <Bubble tone="good" text="✓ Zo’r! 3-savolga to’liq javob berdingiz." />}
          {short && <Bubble text="Biroz qisqa. Misolni kengaytirib ko’ring." />}
          {(!allFound || short) && (
            <PillAction
              size="lg"
              variant="quiet"
              icon="retry"
              testId="speak-retry"
              onClick={() => {
                setPhase("idle");
                setElapsed(0);
              }}
            >
              Qayta urinish
            </PillAction>
          )}
        </>
      )}
    </div>
  );
}

/* ───────────────────────── 20-second warm-up ───────────────────────── */

/** The 20-second warm-up at the start of lessons 3–5: recall the parts learned so far from cue words. Never blocks. */
export function WarmUpView({ item, ctx }: { item: Extract<Item, { kind: "warmup" }>; ctx: LessonContext }) {
  const [left, setLeft] = useState(item.seconds);
  useEffect(() => {
    const id = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);
  const marked = item.cues.filter((c) => ctx.review[c.chunk]);
  return (
    <Card className="lesson-pop w-full !p-4 sm:!p-4" data-testid="warmup">
      <div className="flex items-center justify-between text-label text-fg-muted">
        <span>Isinish</span>
        <span data-testid="warmup-clock">{left > 0 ? clock(left) : "Vaqt tugadi"}</span>
      </div>
      <ProgressBar value={(item.seconds - left) / item.seconds} label="Isinish vaqti" className="mt-2" />
      <div className="mt-3 space-y-3">
        {item.cues.map((part) => (
          <div key={part.chunk}>
            <p className="text-label font-medium text-fg-muted">{part.name}</p>
            <ol className="mt-1 flex flex-wrap items-center gap-1.5" lang="en">
              {part.words.map((word, i) => (
                <li key={word} className="flex items-center gap-1.5">
                  <span className="rounded-full bg-well px-3 py-1 text-body font-medium">{word}</span>
                  {i < part.words.length - 1 && <span aria-hidden="true">→</span>}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      {marked.length > 0 && (
        <p className="mt-3 rounded-tile bg-well px-3 py-2 text-label" data-testid="warmup-review">
          Eslatma: {marked.map((m) => m.name).join(" va ")} sizga qiyinroq tuyulgan edi. Avval shuni ayting.
        </p>
      )}
      <p className="mt-3 text-label text-fg-muted">Ovoz chiqarib ayting. Bu tekshiruv emas: tayyor bo’lsangiz, davom eting.</p>
    </Card>
  );
}

/* ───────────────────────── the full answer ───────────────────────── */

export type FullPart = "start" | "middle" | "end" | "q3";
const PART_TITLE: Record<FullPart, string> = { start: "BOSHI", middle: "O’RTASI", end: "OXIRI", q3: "3-SAVOL" };

/** The whole answer so far, grouped by part, with the question badges. */
export function FullAnswerSheet({ parts, details, onClose }: { parts: FullPart[]; details: StudentDetails; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-fg/30 sm:items-center" data-testid="full-answer">
      <div role="dialog" aria-modal="true" aria-label="To’liq javobim" className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-t-2xl bg-card shadow-card sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between px-4 pt-3">
          <h2 className="text-title font-semibold">To’liq javobim</h2>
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
        <div className="space-y-4 overflow-y-auto px-4 pb-5">
          {parts.map((part) => (
            <section key={part} aria-label={PART_TITLE[part]}>
              <h3 className="mb-1 text-label font-semibold tracking-wide text-fg-muted">{PART_TITLE[part]}</h3>
              {part === "start" && <AnswerText sentences={startSentences(details)} q={1} />}
              {part === "middle" && <AnswerText sentences={[...middle1Sentences(details), ...middle2Sentences()]} />}
              {part === "end" && <AnswerText sentences={endSentences(details, "happy")} q={2} />}
              {part === "q3" && (
                <>
                  <AnswerText sentences={q3Sentences()} q={3} />
                  <p className="mt-1 text-label text-fg-muted">3-savol javobi sizning fikringiz: formula shu.</p>
                </>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

