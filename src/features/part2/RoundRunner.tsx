"use client";

import { useEffect, useRef, useState } from "react";
import { PillAction, cx } from "@/components/ds";
import { matchShare, PASS_SHARE } from "@/domain/part2/speech-match";
import type { Token } from "@/domain/part2/rounds";
import type { RoundStats } from "@/domain/part2/round-log";
import { logRound, nowMs } from "./log";
import { useLessonStats } from "./stats-context";
import { useSpeechCheck } from "./speech";

/**
 * One memorising round. The student sees the text (full, half hidden or first letters), says it aloud, and the speech
 * check passes it at ~80% of the words (tap-to-confirm where speech is not available).
 *
 * Peek: unlimited and it never blocks; each reveal is counted quietly. Retries: attempts that did not pass.
 * Time: from when the round appears to when it is passed. No stars, no points. All three go to the log.
 */
export function RoundRunner({
  lesson,
  chunk,
  round,
  card,
  tokens,
  expected,
  intro,
  onPassed,
  mask = true,
  rich,
  extra,
}: {
  lesson: string;
  chunk: string;
  round: number;
  card: string;
  tokens: Token[][];
  /** The words the student should say (the full text, whatever is hidden). */
  expected: string;
  intro: string;
  onPassed: (stats: RoundStats) => void;
  mask?: boolean;
  /** Shown instead of the plain text (round 1: the text with its slots, details, score lines and Q badges). */
  rich?: React.ReactNode;
  /** Extra controls under the text (e.g. Listen). */
  extra?: React.ReactNode;
}) {
  const speech = useSpeechCheck();
  const lessonStats = useLessonStats();
  const startedAt = useRef(0);
  const [peeking, setPeeking] = useState(false);
  const [peeks, setPeeks] = useState(0);
  const [retries, setRetries] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [passed, setPassed] = useState(false);

  useEffect(() => {
    startedAt.current = nowMs();
  }, []);

  function finish(method: "speech" | "tap", matchPct: number | null, extraRetries = 0) {
    if (passed) return;
    const stats: RoundStats = { lesson, chunk, round, peeks, retries: retries + extraRetries, ms: nowMs() - startedAt.current, matchPct, method, card };
    setPassed(true);
    logRound(stats);
    lessonStats.add(stats);
    onPassed(stats);
  }

  function check(heard: string) {
    const share = matchShare(expected, heard);
    const pct = Math.round(share * 100);
    setBest((b) => Math.max(b ?? 0, pct));
    if (share >= PASS_SHARE) {
      setNote(`Matched ${pct}%. Well done.`);
      finish("speech", pct);
    } else {
      setRetries((r) => r + 1);
      setNote(heard.trim() ? `Matched ${pct}%. Try again. Peeking is fine.` : "Kapi did not hear anything. Try again, or confirm by tap.");
    }
  }

  const peek = () => {
    if (!peeking) setPeeks((n) => n + 1);
    setPeeking(!peeking);
  };

  return (
    <div className="space-y-3" data-testid={`round-${round}`}>
      <p className="text-body text-fg">{intro}</p>
      {rich ?? (
      <div className="rounded-tile bg-well p-3 text-body leading-7 text-fg" aria-live="polite" data-testid="round-text">
        {tokens.map((sentence, i) => (
          <span key={i} className="mr-1">
            {sentence.map((t, j) => (
              <span key={j} className={cx("mr-1 inline-block", t.hidden && !peeking && mask && "font-mono tracking-wide text-fg-muted", t.cue && "rounded-tile bg-brand-soft px-0.5 font-semibold text-brand")}>
                {peeking || !mask ? t.word : t.shown}
              </span>
            ))}
          </span>
        ))}
      </div>
      )}
      {extra}
      {note && (
        <p role="status" className="text-label text-fg-muted" data-testid="round-note">
          {note}
        </p>
      )}
      {!passed && !speech.ready ? null : !passed ? (
        <div className="flex flex-wrap items-center gap-2">
          {speech.supported ? (
            speech.listening ? (
              <PillAction icon="stop" onClick={speech.stop}>Stop and check</PillAction>
            ) : (
              <PillAction icon="mic" onClick={() => speech.start(check)}>Say it</PillAction>
            )
          ) : (
            <PillAction icon="check" onClick={() => finish("tap", null)}>I said it</PillAction>
          )}
          {mask && round > 1 && (
            <PillAction variant="quiet" icon="eyeOff" onClick={peek}>
              {peeking ? "Hide again" : "Peek"}
            </PillAction>
          )}
          {speech.supported && !speech.listening && (
            <button type="button" className="min-h-11 px-1 text-label text-fg-muted underline" onClick={() => finish("tap", best)}>
              Speech check not working? Tap to confirm
            </button>
          )}
        </div>
      ) : (
        <p className="text-label font-semibold text-fg" data-testid="round-passed">
          Round {round} done{peeks === 0 && retries === 0 ? ": a clean run." : "."}
        </p>
      )}
    </div>
  );
}
