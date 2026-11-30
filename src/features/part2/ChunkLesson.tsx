"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card, PillAction } from "@/components/ds";
import {
  CARDS,
  MIDDLE_CUES,
  SETS,
  buildAnswer,
  chunkDetailKeys,
  chunkText,
  cardById,
  countWords,
  secondsFor,
  type ChunkId,
  type SetId,
} from "@/domain/part2/answer";
import { fadedCues, joinTokens, roundTokens, type RoundNo } from "@/domain/part2/rounds";
import { AnswerText } from "./AnswerText";
import { Kapi, Step, TimerBar, Tracker } from "./Chrome";
import { DetailsForm } from "./DetailsForm";
import { logRound, nowMs } from "./log";
import { RoundRunner } from "./RoundRunner";
import { useLessonStats } from "./stats-context";
import { speak } from "./speech";
import type { LessonCtx } from "./types";

/** The model card the chunk lessons are learned on: "A happy day". */
const MODEL_CARD = CARDS[0];

type Stage = "why" | "details" | "r1" | "r2" | "r3" | "join" | "done";

const WARNING = "Next round hides words. Read this one aloud first, then it gets harder.";

export interface ChunkSpec {
  lesson: "2" | "3a" | "3b" | "4";
  chunk: ChunkId;
  title: string;
  stage: "START" | "MIDDLE" | "END";
  /** Kapi's short lines before the text. */
  talk: string[];
  /** Join round (after 3b): the whole MIDDLE from one cue word per sentence. */
  join?: boolean;
  /** Seconds of the 2 minutes this chunk adds, for the milestone. */
  milestone: string;
}

export const CHUNKS: Record<ChunkSpec["lesson"], ChunkSpec> = {
  "2": {
    lesson: "2",
    chunk: "start",
    title: "The START",
    stage: "START",
    talk: [
      "Every Part 2 card starts the same way: one intro, then one sentence that answers Q1. Only a few words change with the card.",
      "The pale blue words change with the card. The dashed boxes are your own details.",
    ],
    milestone: "You can now open any Part 2 question.",
  },
  "3a": {
    lesson: "3a",
    chunk: "middle1",
    title: "MIDDLE, part 1: advice → effort",
    stage: "MIDDLE",
    talk: ["The middle never changes, and it carries your score. Tap the green phrases to see why they score.", "Tap Listen to hear the hard sentence slowly."],
    milestone: "The first half of your middle is done.",
  },
  "3b": {
    lesson: "3b",
    chunk: "middle2",
    title: "MIDDLE, part 2: setback → progress",
    stage: "MIDDLE",
    talk: ["Now the setback and the progress. After the rounds, we join both halves with one cue word per sentence."],
    join: true,
    milestone: "Your whole middle is joined up.",
  },
  "4": {
    lesson: "4",
    chunk: "end",
    title: "The END",
    stage: "END",
    talk: ["The end repeats Q2 with the feeling and the result. Only the pale blue words flip between a happy day and a bad one."],
    milestone: "That is your whole answer.",
  },
};

export function ChunkLesson({ spec, ctx, learned }: { spec: ChunkSpec; ctx: LessonCtx; learned: readonly ("START" | "MIDDLE" | "END")[] }) {
  const { progress } = ctx;
  const needsDetails = useMemo(() => chunkDetailKeys(MODEL_CARD, MODEL_CARD.set, spec.chunk), [spec.chunk]);
  const answer = buildAnswer(MODEL_CARD, MODEL_CARD.set, progress.details);
  const sentences = answer[spec.chunk];
  const text = chunkText(sentences);
  const [stage, setStage] = useState<Stage>(spec.lesson === "2" ? "why" : needsDetails.length ? "details" : "r1");
  const detailsFilled = needsDetails.every((k) => progress.details[k]?.trim());

  const practised = progress.clean[spec.chunk] ?? 0;
  // START / END: cues only on the changing slots; they fade with clean runs.
  const slotWords =
    spec.chunk === "start" || spec.chunk === "end"
      ? sentences.flatMap((s) => s.segments.filter((g) => g.kind === "slot").flatMap((g) => g.text.toLowerCase().split(/\s+/)))
      : [];
  const keepCues = new Set(fadedCues(slotWords, practised));

  const covered = learned.length ? learnedSeconds(learned, answer) : 0;
  const thisSeconds = secondsFor(countWords(text));

  const sentenceTexts = sentences.map((s) => s.text);

  return (
    <div className="space-y-4" data-testid={`lesson-${spec.lesson}`}>
      <Card className="space-y-3">
        <Tracker stage={spec.stage} learned={learned} />
        <TimerBar covered={covered} />
      </Card>

      {stage === "why" && (
        <Step title="Why this method" id="why">
          <Kapi>This is a strong base that you adapt. It is not a script to recite.</Kapi>
          <Kapi>It is the fastest way we know to lift Part 2: the answer is packed with B2 grammar and vocabulary, and its order holds your score when you slip.</Kapi>
          <Kapi>The topic is your English journey, because every CEFR candidate has learned English. The story is true for you, and easy to remember.</Kapi>
          <PillAction onClick={() => setStage("details")}>Got it</PillAction>
        </Step>
      )}

      {stage === "details" && (
        <Step title="Your details" id="details">
          {spec.talk.map((t) => (
            <Kapi key={t}>{t}</Kapi>
          ))}
          <p className="text-label text-fg-muted">Fill the boxes with your own details, so your answer is not the same as anyone else’s.</p>
          <DetailsForm keys={needsDetails} details={progress.details} onChange={ctx.setDetail} />
          <PillAction disabled={!detailsFilled} onClick={() => setStage("r1")}>
            Show my text
          </PillAction>
        </Step>
      )}

      {stage !== "why" && stage !== "details" && (
        <Step title={spec.title} id="chunk">
          {(stage === "r1" || stage === "r2" || stage === "r3") && (
            <RoundStage
              key={stage}
              stageNo={Number(stage[1]) as RoundNo}
              spec={spec}
              ctx={ctx}
              sentences={sentences}
              sentenceTexts={sentenceTexts}
              text={text}
              keepCues={keepCues}
              next={(n) => setStage(n)}
            />
          )}

          {stage === "join" && (
            <JoinStage spec={spec} ctx={ctx} sentenceTexts={[...answer.middle1, ...answer.middle2].map((s) => s.text)} onDone={() => setStage("done")} />
          )}

          {stage === "done" && (
            <MilestoneBlock spec={spec} ctx={ctx} seconds={thisSeconds} total={covered + thisSeconds} answer={answer} />
          )}
        </Step>
      )}
    </div>
  );

  function learnedSeconds(l: readonly string[], a: ReturnType<typeof buildAnswer>): number {
    let words = 0;
    if (l.includes("START")) words += countWords(chunkText(a.start));
    if (l.includes("MIDDLE")) words += countWords(chunkText([...a.middle1, ...a.middle2]));
    if (l.includes("END")) words += countWords(chunkText(a.end));
    return secondsFor(words);
  }
}

function RoundStage({
  stageNo,
  spec,
  ctx,
  sentences,
  sentenceTexts,
  text,
  keepCues,
  next,
}: {
  stageNo: RoundNo;
  spec: ChunkSpec;
  ctx: LessonCtx;
  sentences: ReturnType<typeof buildAnswer>["start"];
  sentenceTexts: string[];
  text: string;
  keepCues: ReadonlySet<string>;
  next: (stage: Stage) => void;
}) {
  const [passed, setPassed] = useState<{ peeks: number; retries: number } | null>(null);
  const tokens = roundTokens(sentenceTexts, stageNo, keepCues);
  const last = stageNo === 3;
  const intro =
    stageNo === 1 ? `Round 1 of 3. Read your text aloud. ${WARNING}` : stageNo === 2 ? "Round 2 of 3. About half of the words are hidden. Say the whole text." : "Round 3 of 3. Only first letters. Say the whole text.";
  return (
    <div className="space-y-3">
      <RoundRunner
        lesson={spec.lesson}
        chunk={spec.chunk}
        round={stageNo}
        card={MODEL_CARD.taskId}
        tokens={tokens}
        expected={text}
        intro={intro}
        mask={stageNo !== 1}
        rich={stageNo === 1 ? <AnswerText sentences={sentences} /> : undefined}
        extra={
          stageNo === 1 && spec.lesson === "3a" ? (
            <PillAction variant="quiet" icon="play" onClick={() => speak(sentences[2].text, 0.7)}>
              Listen to the conditional, slowly
            </PillAction>
          ) : undefined
        }
        onPassed={(s) => {
          setPassed({ peeks: s.peeks, retries: s.retries });
          if (last && s.peeks === 0 && s.retries === 0) ctx.addClean(spec.chunk);
        }}
      />
      {passed && (
        <>
          {last && (passed.peeks > 0 || passed.retries > 0) && (
            <Kapi>One more run without peeking and this chunk counts as ready. You can move on now, too.</Kapi>
          )}
          <div className="flex flex-wrap gap-2">
            <PillAction
              onClick={() => next(last ? (spec.join ? "join" : "done") : (`r${stageNo + 1}` as Stage))}
            >
              {last ? (spec.join ? "Join the two halves" : "Finish") : `Round ${stageNo + 1}`}
            </PillAction>
            {last && (passed.peeks > 0 || passed.retries > 0) && (
              <PillAction variant="quiet" icon="retry" onClick={() => next("r3")}>
                Another run
              </PillAction>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** Join round: the whole MIDDLE from one cue word per sentence (3b). The cues fade with clean runs. */
function JoinStage({ spec, ctx, sentenceTexts, onDone }: { spec: ChunkSpec; ctx: LessonCtx; sentenceTexts: string[]; onDone: () => void }) {
  const [ok, setOk] = useState(false);
  const cues = fadedCues(MIDDLE_CUES, ctx.progress.clean.join ?? 0);
  const tokens = joinTokens(sentenceTexts, MIDDLE_CUES.map((c, i) => (i < cues.length ? c : "")));
  return (
    <div className="space-y-3">
      <RoundRunner
        lesson={spec.lesson}
        chunk="middle"
        round={4}
        card={MODEL_CARD.taskId}
        tokens={tokens}
        expected={sentenceTexts.join(" ")}
        intro="Join round. Say the whole middle in one go. You only see one cue word per sentence, and the cues fade the more you practise."
        onPassed={(s) => {
          setOk(true);
          if (s.peeks === 0 && s.retries === 0) ctx.addClean("join");
        }}
      />
      {ok && <PillAction onClick={onDone}>Finish</PillAction>}
    </div>
  );
}

function MilestoneBlock({ spec, ctx, seconds, total, answer }: { spec: ChunkSpec; ctx: LessonCtx; seconds: number; total: number; answer: ReturnType<typeof buildAnswer> }) {
  const [flipped, setFlipped] = useState(spec.lesson !== "4");
  return (
    <div className="space-y-3" data-testid="milestone">
      <Kapi>
        {spec.milestone} That is about {seconds} seconds of your 2 minutes, and about {total} seconds in total. Nice work, you earned the coffee.
      </Kapi>
      {spec.lesson === "4" && !flipped && <FlipDrill onDone={() => setFlipped(true)} ctx={ctx} />}
      {spec.lesson === "4" && flipped && (
        <div className="space-y-2" data-testid="full-answer">
          <h3 className="text-label font-semibold text-fg">Your whole answer</h3>
          <FullAnswer answer={answer} />
        </div>
      )}
      {flipped && <PillAction onClick={ctx.finish}>Continue</PillAction>}
    </div>
  );
}

/** Grouped START / MIDDLE / END, with the Q badges. */
export function FullAnswer({ answer, highlightQ = null }: { answer: ReturnType<typeof buildAnswer>; highlightQ?: 1 | 2 | 3 | null }) {
  const groups: [string, ReturnType<typeof buildAnswer>["start"]][] = [
    ["START", answer.start],
    ["MIDDLE", [...answer.middle1, ...answer.middle2]],
    ["END", answer.end],
  ];
  return (
    <div className="space-y-4">
      {groups.map(([name, s]) => (
        <section key={name}>
          <h4 className="mb-1 text-caption font-semibold text-fg-muted">{name}</h4>
          <AnswerText sentences={s} highlightQ={highlightQ} />
        </section>
      ))}
    </div>
  );
}

/** The flip drill: a card whose story ends badly. The student flips each pale blue slot of the END from the happy to the bad set. */
function FlipDrill({ onDone, ctx }: { onDone: () => void; ctx: LessonCtx }) {
  const card = cardById("b2-part2-trying-and-failing")!;
  const slots: { key: "result" | "feel" | "because" | "was"; label: string }[] = [
    { key: "result", label: "the result" },
    { key: "feel", label: "the feeling" },
    { key: "because", label: "the link" },
    { key: "was", label: "the verb" },
  ];
  const [picked, setPicked] = useState<Record<string, SetId>>({ result: "happy", feel: "happy", because: "happy", was: "happy" });
  const [checks, setChecks] = useState(0);
  const stats0 = useLessonStats();
  const [result, setResult] = useState<"idle" | "wrong" | "right">("idle");
  const task = ctx.tasks[card.taskId];
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = nowMs();
  }, []);
  return (
    <div className="space-y-3" data-testid="flip-drill">
      <Kapi>New card: “{task?.title ?? card.title}”. This time the story ends badly: you prepared hard but did not get the certificate. Flip the END words to the bad set.</Kapi>
      <ul className="space-y-2">
        {slots.map(({ key, label }) => (
          <li key={key} className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-label text-fg-muted">{label}</span>
            <span className="flex gap-1.5">
              {(["happy", "bad"] as SetId[]).map((set) => (
                <button
                  key={set}
                  type="button"
                  aria-pressed={picked[key] === set}
                  onClick={() => {
                    setPicked((p) => ({ ...p, [key]: set }));
                    setResult("idle");
                  }}
                  className={`min-h-11 rounded-full px-3 text-body focus-visible:outline-2 focus-visible:outline-accent ${picked[key] === set ? "bg-brand-soft font-semibold text-brand" : "bg-well text-fg"}`}
                >
                  {SETS[set][key]}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {result === "wrong" && (
        <p role="status" className="text-label text-fg-muted">
          Not yet: the bad set changes all four. Try again.
        </p>
      )}
      {result === "right" ? (
        <PillAction onClick={onDone}>Show my whole answer</PillAction>
      ) : (
        <PillAction
          variant="quiet"
          onClick={() => {
            const ok = slots.every(({ key }) => picked[key] === "bad");
            setResult(ok ? "right" : "wrong");
            if (!ok) setChecks((c) => c + 1);
            else {
              // Round 5 = the flip drill: wrong checks are its retries.
              const stats = { lesson: "4", chunk: "flip", round: 5, peeks: 0, retries: checks, ms: nowMs() - startedAt.current, matchPct: null, method: "tap" as const, card: card.taskId };
              logRound(stats);
              stats0.add(stats);
            }
          }}
        >
          Check
        </PillAction>
      )}
    </div>
  );
}
