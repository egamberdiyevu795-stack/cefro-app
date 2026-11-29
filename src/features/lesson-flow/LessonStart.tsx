"use client";

import { useEffect, useRef, useState } from "react";
import { Card, Icon, PillAction, cx } from "@/components/ds";
import type { RoundStats } from "@/domain/part2/round-log";
import {
  EXAMS,
  PEOPLE_CHIPS,
  PLACE_CHIPS,
  manyPeeks,
  sentencesPassed,
  startRoundTokens,
  startSentences,
  type StartDetails,
  type StartPiece,
} from "@/domain/part2/start-details";
import { matchShare } from "@/domain/part2/speech-match";
import { nowMs } from "@/features/part2/log";
import { speak, useSpeechCheck } from "@/features/part2/speech";

const GAP_BOX = "inline-block min-w-6 rounded-md border border-dashed border-fg-subtle px-1.5 text-center text-fg-subtle";
const GAP_CHIP = "inline-block min-w-8 rounded-full bg-well px-2 text-center text-fg-subtle";

/** One START sentence, piece by piece: gaps look like a chip (the topic) or a dashed box (a detail); score lines are green. */
function Pieces({ pieces, highlight, scoreLines }: { pieces: StartPiece[]; highlight: boolean; scoreLines: boolean }) {
  return (
    <>
      {pieces.map((p, i) => {
        if (p.kind === "text") return <span key={i}>{p.text}</span>;
        if (p.kind === "score") return <span key={i} className={cx(scoreLines && "rounded bg-good px-0.5")}>{p.text}</span>;
        if (!p.filled) return <span key={i} className={p.kind === "topic" ? GAP_CHIP : GAP_BOX} aria-label="bo’sh joy">▢</span>;
        return (
          <span key={i} className={cx("font-semibold", highlight && (p.kind === "topic" ? "rounded-full bg-well px-2" : "rounded-md bg-well px-1"))}>
            {p.text}
          </span>
        );
      })}
    </>
  );
}

/**
 * The START as a card (screens 2.2, 2.3, 2.5). `empty`: the structure with its gaps; `example`: Aziz's filled START
 * (filled gaps highlighted, with a listen button: the browser's voice, no sound file); `personal`: the student's own,
 * its score line green.
 */
export function StartCard({ mode, topic, details }: { mode: "empty" | "example" | "personal"; topic: string; details: StartDetails }) {
  const sentences = startSentences(topic, details, mode === "empty");
  const plain = sentences.map((s) => s.map((p) => p.text).join("")).join(" ");
  return (
    <Card className="lesson-pop max-w-[90%] !p-4 sm:!p-4" data-testid={`start-card-${mode}`}>
      {mode === "example" && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-label font-medium text-fg-muted">Aziz · 0:15</p>
          <PillAction size="sm" variant="quiet" icon="sound" onClick={() => speak(plain)}>
            Tinglash
          </PillAction>
        </div>
      )}
      <p lang="en" className="text-body leading-7">
        <span aria-label="1-qism" className="mr-1.5 font-semibold">①</span>
        {sentences.map((pieces, i) => (
          <span key={i} className="mr-1">
            <Pieces pieces={pieces} highlight={mode === "example"} scoreLines={mode === "personal"} />
          </span>
        ))}
      </p>
    </Card>
  );
}

/** Screen 2.4: the student's five details. "Qayerda" and "Kim bilan" are written in English (their own words go straight into the answer). */
export function DetailsForm({ details, onChange }: { details: StartDetails; onChange: (patch: StartDetails) => void }) {
  return (
    <Card className="lesson-pop max-w-[90%] space-y-4 !p-4 sm:!p-4" data-testid="details-form">
      <Field label="Imtihon">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Imtihon">
          {EXAMS.map((exam) => (
            <Chip key={exam} on={details.exam === exam} onClick={() => onChange({ exam })} testId={`exam-${exam}`}>
              {exam}
            </Chip>
          ))}
        </div>
      </Field>
      <Field label="Yil">
        <TextInput value={details.year ?? ""} onChange={(year) => onChange({ year: year.replace(/\D/g, "").slice(0, 4) })} numeric label="Yil" testId="detail-year" />
      </Field>
      <Field label="Yoshingiz">
        <TextInput value={details.age ?? ""} onChange={(age) => onChange({ age: age.replace(/\D/g, "").slice(0, 2) })} numeric label="Yoshingiz" testId="detail-age" />
      </Field>
      <ChipsField label="Qayerda" chips={PLACE_CHIPS} value={details.place ?? ""} onChange={(place) => onChange({ place })} id="place" />
      <ChipsField label="Kim bilan" chips={PEOPLE_CHIPS} value={details.people ?? ""} onChange={(people) => onChange({ people })} id="people" />
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-label font-medium text-fg-muted">{label}</p>
      {children}
    </div>
  );
}

function Chip({ on, onClick, children, testId }: { on: boolean; onClick: () => void; children: React.ReactNode; testId?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      data-testid={testId}
      className={cx(
        "h-11 rounded-full border px-4 text-body font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        on ? "border-fg bg-well" : "border-line bg-card hover:bg-well",
      )}
    >
      {children}
    </button>
  );
}

function TextInput({ value, onChange, label, numeric, hint, testId }: { value: string; onChange: (v: string) => void; label: string; numeric?: boolean; hint?: string; testId?: string }) {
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
 * One memorising round of the student's START: 1 read aloud, 2 half the words hidden, 3 first letters. The student says it;
 * each sentence passes at ~80% of its words heard (the browser's speech check; tap-to-confirm where it is not available)
 * and its hidden words appear. Peeks (a 3-second look) never block; retries and time are counted. All three are logged.
 */
export function StartRound({
  round,
  topic,
  details,
  card,
  priorPeeks,
  onPassed,
}: {
  round: 1 | 2 | 3;
  topic: string;
  details: StartDetails;
  /** The speaking task the START belongs to (for the log). */
  card: string;
  /** Peeks already made in the earlier rounds, to decide whether "Yana bir marta" is offered after round 3. */
  priorPeeks: number;
  onPassed: (stats: RoundStats) => void;
}) {
  const speech = useSpeechCheck();
  const texts = startSentences(topic, details).map((s) => s.map((p) => p.text).join(""));
  const tokens = startRoundTokens(texts, round, topic, details);
  const [passed, setPassed] = useState<boolean[]>(() => texts.map(() => false));
  const [peeks, setPeeks] = useState(0);
  const [retries, setRetries] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const [peeking, setPeeking] = useState(false);
  const [note, setNote] = useState(false);
  const [done, setDone] = useState(false);
  const startedAt = useRef(0);

  useEffect(() => {
    startedAt.current = nowMs();
  }, []);

  function finish(method: "speech" | "tap", matchPct: number | null, extraRetries = 0) {
    if (done) return;
    setDone(true);
    setPassed(texts.map(() => true));
    onPassed({ lesson: "2", chunk: "start", round, peeks, retries: retries + extraRetries, ms: nowMs() - startedAt.current, matchPct, method, card });
  }

  function check(heard: string) {
    const next = sentencesPassed(texts, passed, heard);
    const pct = Math.round(matchShare(texts.join(" "), heard) * 100);
    setBest((b) => Math.max(b ?? 0, pct));
    setPassed(next);
    if (next.every(Boolean)) finish("speech", Math.max(best ?? 0, pct));
    else {
      setRetries((r) => r + 1);
      setNote(true);
    }
  }

  function peek() {
    if (peeking) return;
    setPeeks((n) => n + 1);
    setPeeking(true);
    window.setTimeout(() => setPeeking(false), 3000);
  }

  function again() {
    setPassed(texts.map(() => false));
    setPeeks(0);
    setRetries(0);
    setBest(null);
    setNote(false);
    setDone(false);
    startedAt.current = nowMs();
  }

  const showAgain = done && round === 3 && manyPeeks(priorPeeks + peeks);

  return (
    <div className="lesson-pop space-y-3" data-testid={`round-${round}`} data-peeks={peeks} data-retries={retries}>
      <Card className="max-w-[90%] !p-4 sm:!p-4">
        <p lang="en" className="text-body leading-7" aria-live="polite" data-testid="round-text">
          {tokens.map((sentence, i) => (
            <span key={i} className={cx("rounded", passed[i] && "bg-good px-0.5")}>
              {sentence.map((t, j) => (
                <span key={j}>
                  <span className={cx(t.hidden && !peeking && !passed[i] && "font-mono tracking-wide text-fg-muted")}>{t.hidden && !peeking && !passed[i] ? t.shown : t.word}</span>{" "}
                </span>
              ))}
            </span>
          ))}
        </p>
      </Card>
      {note && !done && (
        <p role="status" className="px-1 text-label text-fg-muted" data-testid="round-note">
          Qayta urinib ko’ring
        </p>
      )}
      {!done && speech.ready && (
        <div className="flex flex-wrap items-center gap-2">
          {round === 1 ? (
            <PillAction variant="quiet" icon="sound" onClick={() => speak(texts.join(" "))}>
              Tinglash
            </PillAction>
          ) : (
            <PillAction variant="quiet" icon="eyeOff" onClick={peek} disabled={peeking} testId="round-peek">
              Ko’rish
            </PillAction>
          )}
          {speech.supported ? (
            speech.listening ? (
              <PillAction icon="stop" onClick={speech.stop} testId="round-stop">
                To’xtatish
              </PillAction>
            ) : (
              <PillAction icon="mic" onClick={() => speech.start(check)} testId="round-say">
                {round === 1 ? "O’qish" : "Aytish"}
              </PillAction>
            )
          ) : (
            <PillAction icon="check" onClick={() => finish("tap", null)} testId="round-tap">
              Aytdim
            </PillAction>
          )}
          {speech.supported && !speech.listening && (
            <button type="button" className="min-h-11 px-1 text-label text-fg-muted underline" onClick={() => finish("tap", best)} data-testid="round-tap">
              Ovoz tekshiruvi ishlamayaptimi? Bosib tasdiqlang
            </button>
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

