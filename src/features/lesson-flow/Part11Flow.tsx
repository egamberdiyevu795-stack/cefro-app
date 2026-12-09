"use client";

import { useMemo, useRef, useState } from "react";
import { Card, Icon, PillAction } from "@/components/ds";
import { builtSentences, bankQuestion } from "@/content/lesson-flow/part1-1-answers";
import {
  BUILD_SENTENCES,
  FORMULA,
  MEMO_COPY,
  MEMO_TRIES,
  STRUCTURES,
  encodeApply,
  encodeMemo,
  hasExample,
  hasReason,
  recallText,
  strongCount,
  type ApplyConfig,
  type ApplyResult,
  type Facts,
} from "@/content/lesson-flow/part1-1-pieces";
import { markedSentences, plainText } from "@/content/lesson-flow/part1-2-pieces";
import { keyRoundTokens } from "@/domain/part2/rounds";
import { formatClock } from "@/domain/part2/answer";
import { matchShare, PASS_SHARE } from "@/domain/part2/speech-match";
import { useSpeechCheck } from "@/features/part2/speech";
import { HelpNotice, NetworkStop, SpeakButton } from "./LessonHelp";
import { loadMine, TakeClock } from "./Part11Answers";
import { RoundLine, Row, StopLink, Tick, roundTokens, useTake } from "./Part12Pieces";
import { SelfCheckConfirm, SelfCheckIntro } from "./SelfCheck";

/*
 * The 3-level memorising component of Part 1.1 (2.5–2.7, 3.r1–3.r3, lesson 4) and the "apply" screens (2.8, 2.9, 3.a1–3.a3).
 * A level passes at once when it is said without peeking and the free check passes; at most 3 tries per level (a try that
 * peeked, or missed a sentence, is a try that did not pass). Every try starts with all words closed again. Everything is checked
 * in this browser; where it cannot listen the student taps "Hammasini aytdim".
 */

const FACTS_KEY = "cefro-p11-facts";
function loadFacts(): Facts {
  try {
    return JSON.parse(window.sessionStorage.getItem(FACTS_KEY) ?? "{}") as Facts;
  } catch {
    return {};
  }
}

/** The marked sentences of what is memorised (`{{…}}` = the student's own words, always visible). */
function memoSentences(kind: "answer" | "own" | "mine", q?: number): string[] {
  if (kind === "answer") return [...BUILD_SENTENCES];
  if (kind === "own") return markedSentences(recallText(loadFacts()));
  const bank = bankQuestion(q ?? 1);
  return builtSentences(bank, loadMine(q ?? 1)).map((segs) =>
    segs
      .map((s) => (s.kind === "mine" ? `{{${s.text}}}` : s.text))
      .join("")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean).map((word) => ({ word }));

export function Memo({ kind, stage, q, copy, stop, saved, onDone }: { kind: "answer" | "own" | "mine"; stage: 1 | 2 | 3; q?: number; copy: "l2" | "l3" | "l4"; stop?: boolean; saved?: string; onDone: (result: string) => void }) {
  const words = MEMO_COPY[copy];
  const speech = useSpeechCheck();
  const texts = useMemo(() => memoSentences(kind, q), [kind, q]);
  const [tries, setTries] = useState(0);
  /** The try whose hidden words are on screen (moves on when the next try begins). */
  const [attempt, setAttempt] = useState(0);
  const [passed, setPassed] = useState<boolean[]>(() => texts.map(() => false));
  const [peeks, setPeeks] = useState(0);
  const peeksRef = useRef(0);
  const [peeking, setPeeking] = useState(false);
  const [note, setNote] = useState<"pass" | "retry" | "exhausted" | null>(null);
  const [done, setDone] = useState(!!saved);
  const [tapOnly, setTapOnly] = useState(false);
  const timed = kind === "answer" && stage === 3;

  const tokens = useMemo(() => {
    if (done || stage === 1) return texts.map((s) => roundTokens(s, 1));
    if (kind === "answer") return keyRoundTokens(texts.map(wordsOf), stage as 2 | 3, attempt);
    return texts.map((s) => roundTokens(s, stage));
  }, [texts, kind, stage, attempt, done]);

  const finishTry = (flags: boolean[]) => {
    const n = tries + 1;
    setTries(n);
    const ok = flags.every(Boolean) && peeksRef.current === 0;
    if (ok) {
      setPassed(texts.map(() => true));
      setDone(true);
      setNote("pass");
      onDone(encodeMemo(true, n));
    } else if (n >= MEMO_TRIES) {
      setPassed(flags);
      setDone(true);
      setNote("exhausted");
      onDone(encodeMemo(false, n));
    } else {
      setPassed(flags);
      setNote("retry");
    }
  };
  const check = (heard: string) => {
    if (heard.trim() === "") {
      setTapOnly(true);
      return;
    }
    finishTry(texts.map((s) => matchShare(plainText(s), heard) >= PASS_SHARE));
  };
  const take = useTake({
    prep: 5,
    speak: 30,
    watch: [],
    onEnd: (t) => {
      if (t.checked) check(t.heard.text);
      else setTapOnly(true);
    },
  });
  /** Every try starts fresh: all words closed, no peeks. */
  const begin = () => {
    setAttempt(tries);
    setPassed(texts.map(() => false));
    peeksRef.current = 0;
    setPeeks(0);
    setNote(null);
  };
  const peek = () => {
    if (peeking) return;
    peeksRef.current += 1;
    setPeeks(peeksRef.current);
    setPeeking(true);
    window.setTimeout(() => setPeeking(false), 3000);
  };

  const noCheck = speech.ready && (!speech.supported || tapOnly);
  const netKind = !speech.listening && !noCheck && (speech.error === "network" || speech.error === "offline") ? speech.error : null;
  const busy = !done;
  const clock = timed && take.phase !== "idle";

  return (
    <div className="lesson-pop space-y-3" data-testid="p11-memo" data-stage={stage} data-tries={tries} data-done={done || undefined}>
      <Card className="max-w-[95%] !p-4 sm:!p-4">
        <p lang="en" className="text-body leading-7" aria-live="polite" data-testid="p11-memo-text">
          {tokens.map((sentence, i) => (
            <span key={i}>
              <RoundLine tokens={sentence} open={peeking || passed[i] || done} />
              {passed[i] && !done && <Icon name="check" size={14} className="mr-1 inline align-text-bottom text-fg-muted" aria-label="Eshitildi" />}
            </span>
          ))}
        </p>
      </Card>
      {note && (
        <p role="status" className="px-1 text-label font-medium" data-testid="p11-memo-note" data-note={note}>
          {note === "pass" ? words.pass : note === "retry" ? words.retry(tries) : words.exhausted}
        </p>
      )}
      {done && stop && (
        <div>
          <StopLink />
        </div>
      )}
      {busy && clock && <TakeClock phase={take.phase} t={take.elapsed} banner onStop={() => void take.stop()} />}
      {busy && speech.ready && (
        <div className="space-y-2">
          {noCheck && <HelpNotice>Har bir gapni ovoz chiqarib ayting, keyin “Hammasini aytdim” ni bosing.</HelpNotice>}
          {netKind && <NetworkStop kind={netKind} onRetry={() => { begin(); speech.start(check); }} onSelfCheck={() => setTapOnly(true)} testId="p11-memo-network" />}
          {speech.listening && (
            <p role="status" className="flex items-center gap-2 px-1 text-label font-medium">
              <span className="size-2 animate-pulse rounded-full bg-mark" aria-hidden="true" />
              Yozilmoqda… Tugatgach “To’xtatish” ni bosing.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {stage === 1 ? <SpeakButton text={texts.map(plainText).join(" ")} /> : <PillAction variant="quiet" icon="eyeOff" onClick={peek} disabled={peeking} testId="p11-memo-peek">Ko’rish</PillAction>}
            {noCheck ? (
              <PillAction icon="check" onClick={() => { begin(); finishTry(texts.map(() => true)); }} testId="p11-memo-tap">
                Hammasini aytdim
              </PillAction>
            ) : timed ? (
              !clock && (
                <PillAction icon="mic" onClick={() => { begin(); take.start(); }} testId="p11-memo-start">
                  Tayyorlanishni boshlash
                </PillAction>
              )
            ) : speech.listening ? (
              <PillAction icon="stop" onClick={speech.stop} testId="p11-memo-stop">
                To’xtatish
              </PillAction>
            ) : netKind ? null : (
              <PillAction icon="mic" onClick={() => { begin(); speech.start(check); }} testId="p11-memo-say">
                {stage === 1 ? "O’qish" : "Aytish"}
              </PillAction>
            )}
          </div>
        </div>
      )}
      {peeks > 0 && busy && <span className="sr-only">{peeks}</span>}
    </div>
  );
}

/* ───────────────────────── apply: a new question with the formula ───────────────────────── */

const STARTERS = ["Javob: I'm from …", "Sabab: I like it because …", "Misol: For example, …"];

export function Apply({ config, saved, onDone, onReset }: { config: ApplyConfig; saved?: string; onDone: (result: string) => void; onReset: () => void }) {
  const [result, setResult] = useState<ApplyResult | null>(() => {
    const m = /^f([01])b([01])e([01])c(\d)k(\d)$/.exec(saved ?? "");
    return m ? { first: m[1] === "1", because: m[2] === "1", example: m[3] === "1", strong: Number(m[4]), peeks: Number(m[5]) } : null;
  });
  const [self, setSelf] = useState<{ first: boolean; because: boolean; example: boolean; strong: boolean; seconds: number; playback: string | null } | null>(null);
  const [showSample, setShowSample] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [listening, setListening] = useState(false);
  const [playback, setPlayback] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const peeks = useRef(0);
  const finish = (r: Omit<ApplyResult, "peeks">, s: number, url: string | null) => {
    const full = { ...r, peeks: peeks.current };
    setResult(full);
    setSeconds(s);
    setPlayback(url);
    onDone(encodeApply(full));
  };
  const take = useTake({
    prep: 5,
    speak: 30,
    watch: config.keys,
    onEnd: (t) => {
      if (t.checked) {
        finish(
          { first: config.keys.some((k) => (t.heard.at[k] ?? Infinity) <= 5), because: hasReason(t.heard.text), example: hasExample(t.heard.text), strong: strongCount(t.heard.text) },
          t.seconds,
          t.playback,
        );
      } else setSelf({ first: false, because: false, example: false, strong: false, seconds: t.seconds, playback: t.playback });
    },
  });
  const again = () => {
    setResult(null);
    setSelf(null);
    setShowSample(false);
    setShowHelp(false);
    setListening(false);
    peeks.current = 0;
    take.reset();
    onReset();
  };
  const busy = !result && !self;
  const formula = config.rows === "formula";
  return (
    <div className="lesson-pop max-w-[95%] space-y-3" data-testid="p11-apply" data-phase={result ? "result" : self ? "selfcheck" : take.phase}>
      {config.help === "starters" && (
        <Card className="space-y-1 !p-4 sm:!p-4" data-testid="p11-apply-starters">
          {STARTERS.map((line) => (
            <p key={line} lang="en" className="text-body">
              {line}
            </p>
          ))}
        </Card>
      )}
      {config.help === "formula" && (
        <Card className="!p-4 sm:!p-4" data-testid="p11-apply-formula">
          <p className="text-body font-semibold">{FORMULA.join(" → ")}</p>
        </Card>
      )}
      {config.help === "formula-structures" && showHelp && (
        <Card className="space-y-2 !p-4 sm:!p-4" data-testid="p11-formula-card">
          <p className="text-body font-semibold">{FORMULA.join(" → ")}</p>
          <ol className="space-y-1" lang="en">
            {STRUCTURES.map((s) => (
              <li key={s.n} className="text-body">
                {s.n} · {s.title}
              </li>
            ))}
          </ol>
        </Card>
      )}
      {busy && take.phase === "idle" && (
        <PillAction size="lg" icon="mic" className="w-full" onClick={take.start} testId="p11-start">
          Tayyorlanishni boshlash
        </PillAction>
      )}
      {busy && <TakeClock phase={take.phase} t={take.elapsed} banner onStop={() => void take.stop()} />}
      {busy && config.help === "formula-structures" && (
        <PillAction
          size="md"
          variant="light"
          icon="book"
          onClick={() => {
            if (!showHelp) peeks.current += 1;
            setShowHelp((v) => !v);
          }}
          testId="p11-formula"
        >
          Ko’rish
        </PillAction>
      )}
      {self && !result && (
        <Card className="space-y-1 !p-4" data-testid="p11-selfcheck">
          <SelfCheckIntro playback={self.playback} />
          <Tick checked={self.first} onChange={(v) => setSelf({ ...self, first: v })} testId="p11-tick-first">
            Birinchi gapingiz savolga javob berdimi?
          </Tick>
          {formula ? (
            <>
              <Tick checked={self.because} onChange={(v) => setSelf({ ...self, because: v })} testId="p11-tick-because">
                Sabab
              </Tick>
              <Tick checked={self.example} onChange={(v) => setSelf({ ...self, example: v })} testId="p11-tick-example">
                Misol
              </Tick>
            </>
          ) : (
            <Tick checked={self.strong} onChange={(v) => setSelf({ ...self, strong: v })} testId="p11-tick-strong">
              Kuchli tuzilma ishlatdingizmi? (masalan, who, which, although)
            </Tick>
          )}
          <SelfCheckConfirm
            testId="p11-selfcheck-confirm"
            onClick={() => finish({ first: self.first, because: self.because, example: self.example, strong: self.strong ? 1 : 0 }, self.seconds, self.playback)}
          />
        </Card>
      )}
      {result && (
        <>
          <Card className="space-y-1.5 !p-4" data-testid="p11-result">
            <Row ok={result.first} testId="p11-row-first">Birinchi gapda javob</Row>
            {formula ? (
              <>
                <Row ok={result.because} testId="p11-row-because">Sabab</Row>
                <Row ok={result.example} testId="p11-row-example">Misol</Row>
              </>
            ) : (
              <Row ok={result.strong > 0} testId="p11-row-strong">Kuchli tuzilma</Row>
            )}
            {seconds > 0 && (
              <p className="flex items-center gap-2 px-2 pt-1 text-label text-fg-muted" data-testid="p11-row-time">
                <Icon name="clock" size={16} /> Vaqt: {formatClock(Math.round(seconds))} / 0:30
              </p>
            )}
            {result.peeks > 0 && (
              <p className="px-2 text-label text-fg-muted" data-testid="p11-row-peeks">
                Ko’rdingiz: {result.peeks} marta
              </p>
            )}
          </Card>
          <div className="flex flex-wrap gap-2">
            <PillAction size="md" variant="light" icon="info" onClick={() => setShowSample((v) => !v)} testId="p11-sample">
              Namuna javobni ko’rish
            </PillAction>
            {playback && (
              <PillAction size="md" variant="light" icon="play" onClick={() => setListening((v) => !v)} testId="p11-playback">
                Yozuvimni tinglash
              </PillAction>
            )}
            <PillAction size="md" variant="light" icon="retry" onClick={again} testId="p11-again">
              Qayta urinish
            </PillAction>
          </div>
          {showSample && (
            <Card className="space-y-2 !p-4 sm:!p-4" data-testid="p11-sample-card">
              <p lang="en" className="text-body leading-7">
                {config.sample}
              </p>
              {!config.sample.startsWith("TODO") && <SpeakButton size="sm" variant="light" text={config.sample} rate={0.85} />}
            </Card>
          )}
          {playback && listening && <audio controls autoPlay src={playback} className="w-full" />}
        </>
      )}
    </div>
  );
}
