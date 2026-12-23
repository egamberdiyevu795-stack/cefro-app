"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon, cx, styles } from "@/components/ds";
import { LogoMark } from "@/components/ds/LogoLockup";
import { ADMIN_COPY, VOICE_STAGE_COPY as say } from "@/content/copy/admin";
import { VoiceSetup, type Reply, type VoiceMode } from "./VoiceSetup";
import { keepReplies, readReplies } from "./voice-store";
import { WAVE_HEIGHT, WAVE_WIDTH, clock, freshEar, hear, loudness, smooth, toBars, turnOver, wavePath, wordsSaid } from "./voice-wave";

const copy = ADMIN_COPY.voice;
const clockNow = () => performance.now();
const LIMIT_MS = 2 * 60 * 1000;
const THINK_MS = 1200;
/** A press shorter than this is a tap: it keeps listening until the next tap, so nobody has to hold the button. */
const TAP_MS = 350;
const DEFAULT_QUESTION = "Describe a time when you received advice from someone.";

type Phase = "idle" | "listening" | "thinking" | "speaking";
type Message = { id: number; from: "student"; ms: number; bars: number[] } | { id: number; from: "cefro"; ms: number; words: string[] };
type Engine = { context: AudioContext; analyser: AnalyserNode };

/** Decoding empties the bytes it is given, so it gets a copy: the original is what is kept on the device. */
const decode = (bytes: ArrayBuffer): Promise<AudioBuffer> => new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes.slice(0));

/** Everything that changes many times a second or must be read at once, outside React's state. */
function freshLive() {
  return {
    phase: "idle" as Phase,
    since: 0,
    ear: freshEar(),
    levels: [] as number[],
    player: null as AudioBufferSourceNode | null,
    startedAt: 0,
    length: 0,
    words: [] as string[],
    said: 0,
    second: 0,
    think: 0 as number | ReturnType<typeof setTimeout>,
    turn: 0,
    pressedAt: 0,
    held: false,
    opening: false,
  };
}

/**
 * The screen the owner films (23 Dec): a conversation with Cefro. Hold the button and speak (or hands-free: it hears the
 * end by itself); the turn becomes a voice message, Cefro "thinks", then his prepared answer plays with its words lighting up.
 * The wave is blue for the student and orange for Cefro. The answers are prepared by the owner: no AI is called, and nothing
 * is uploaded; the prepared answers stay on his device. With `onClose` it is the panel over another page (VoiceDock).
 */
export function VoiceStage({ onClose }: { onClose?: () => void }) {
  const panel = Boolean(onClose);
  const [phase, setPhase] = useState<Phase>("idle");
  const [messages, setMessages] = useState<Message[]>([]);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [mode, setMode] = useState<VoiceMode>("hold");
  const [question, setQuestion] = useState(DEFAULT_QUESTION);
  const [captions, setCaptions] = useState(true);
  const [locked, setLocked] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [said, setSaid] = useState(0);
  const [setupOpen, setSetupOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const live = useRef(freshLive());
  const engine = useRef<Engine | null>(null);
  const mic = useRef<{ stream: MediaStream; source: MediaStreamAudioSourceNode } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const mounted = useRef(true);
  const ids = useRef(0);
  const lines = useRef<(SVGPathElement | null)[]>([]);
  const halo = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLDivElement>(null);

  function go(next: Phase) {
    live.current.phase = next;
    live.current.since = clockNow();
    setPhase(next);
  }

  function open(): Engine {
    if (!engine.current) {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      engine.current = { context, analyser };
    }
    void engine.current.context.resume();
    return engine.current;
  }

  /** The microphone, asked for once and kept until the page is left, so a press starts listening at once. */
  async function openMic(): Promise<MediaStream | null> {
    const { context } = open();
    if (mic.current?.stream.active) return mic.current.stream;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop());
        return null;
      }
      mic.current = { stream, source: context.createMediaStreamSource(stream) };
      setError(null);
      return stream;
    } catch {
      setError(copy.noMicrophone);
      return null;
    }
  }

  function quiet() {
    const l = live.current;
    clearTimeout(l.think);
    if (l.player) {
      l.player.onended = null;
      l.player.stop();
      l.player.disconnect();
      l.player = null;
    }
    mic.current?.source.disconnect();
  }

  async function listen() {
    const l = live.current;
    if (l.opening) return;
    quiet(); // speaking over Cefro stops him, as in a real talk
    l.opening = true;
    const asked = !mic.current?.stream.active;
    const stream = await openMic();
    l.opening = false;
    if (!stream || !mic.current || !engine.current) return go("idle");
    mic.current.source.connect(engine.current.analyser); // to the analyser only: the student is not played back
    l.ear = freshEar();
    l.levels = [];
    l.second = 0;
    setSeconds(0);
    // The permission question took the finger off the button: keep listening until the next tap.
    if (asked && !l.held) setLocked(true);
    go("listening");
  }

  function send() {
    const l = live.current;
    if (l.phase !== "listening") return;
    const ms = clockNow() - l.since;
    quiet();
    setLocked(false);
    const bars = toBars(l.levels);
    setMessages((all) => [...all, { id: ++ids.current, from: "student", ms, bars }]);
    if (replies.length === 0) return go("idle");
    go("thinking");
    l.think = setTimeout(answer, THINK_MS);
  }

  function answer() {
    const l = live.current;
    const reply = replies[l.turn % replies.length];
    const { context, analyser } = open();
    l.turn += 1;
    l.words = reply.text.trim() ? reply.text.trim().split(/\s+/) : [];
    l.said = 0;
    l.length = reply.sound.duration;
    setSaid(0);
    setMessages((all) => [...all, { id: ++ids.current, from: "cefro", ms: reply.sound.duration * 1000, words: l.words }]);
    const player = context.createBufferSource();
    player.buffer = reply.sound;
    player.connect(analyser);
    player.connect(context.destination);
    player.onended = () => {
      quiet();
      setSaid(l.words.length);
      // Hands-free goes on by itself; after the last prepared answer it stops, so the video has an end.
      if (mode === "auto" && l.turn % replies.length !== 0) void listen();
      else go("idle");
    };
    l.player = player;
    l.startedAt = context.currentTime;
    player.start();
    go("speaking");
  }

  function restart() {
    quiet();
    live.current = freshLive();
    setMessages([]);
    setLocked(false);
    go("idle");
  }

  function press() {
    const l = live.current;
    l.held = true;
    l.pressedAt = clockNow();
    if (l.phase === "listening") {
      l.pressedAt = 0; // this press ends the turn; letting go does nothing more
      send();
    } else void listen();
  }
  function release() {
    const l = live.current;
    if (!l.held) return;
    l.held = false;
    if (l.pressedAt === 0 || mode === "auto") return;
    if (clockNow() - l.pressedAt < TAP_MS || l.opening) setLocked(true);
    else send();
  }

  async function addSound(data: Blob, name: string) {
    try {
      const bytes = await data.arrayBuffer();
      const sound = await decode(bytes);
      setReplies((all) => [...all, { id: ++ids.current, name, sound, data: bytes, text: "" }]);
      setError(null);
    } catch {
      setError(copy.cannotPlay);
    }
  }
  async function record() {
    if (recorder.current) return recorder.current.stop();
    const stream = await openMic();
    if (!stream) return;
    const chunks: Blob[] = [];
    const take = new MediaRecorder(stream);
    take.ondataavailable = (e) => chunks.push(e.data);
    take.onstop = () => {
      recorder.current = null;
      setRecording(false);
      void addSound(new Blob(chunks, { type: take.mimeType }), copy.recorded);
    };
    recorder.current = take;
    take.start();
    setRecording(true);
  }

  // One loop draws the wave straight into the page and watches the turn, so React does not re-render 60 times a second.
  const endTurn = useRef(send);
  useEffect(() => {
    endTurn.current = send;
  });
  const hands = mode === "auto";
  useEffect(() => {
    let frame = 0;
    let level = 0;
    let last = clockNow();
    const at = [0, 1.8, 3.4];
    const samples = new Uint8Array(1024);
    const draw = (now: number) => {
      const ms = Math.min(100, now - last);
      last = now;
      const l = live.current;
      let heard = 0;
      if (engine.current && (l.phase === "listening" || l.phase === "speaking")) {
        engine.current.analyser.getByteTimeDomainData(samples);
        heard = loudness(samples);
      }
      if (l.phase === "thinking") heard = 0.1 + 0.08 * Math.sin(now / 180);
      level = smooth(level, heard);
      [1.6, 1.1, 0.7].forEach((speed, i) => {
        at[i] -= (ms / 1000) * speed * (1 + level * 2.5);
        lines.current[i]?.setAttribute("d", wavePath(at[i], level * [1, 0.72, 0.45][i], [2, 1.5, 2.6][i]));
      });
      if (halo.current) halo.current.style.transform = `scale(${l.phase === "listening" ? 1.12 + level * 0.5 : 1})`;
      if (l.phase === "listening") {
        l.levels.push(level);
        l.ear = hear(l.ear, level, ms);
        const spent = now - l.since;
        const second = Math.max(0, Math.floor(spent / 1000));
        if (second !== l.second) {
          l.second = second;
          setSeconds(second);
        }
        if (spent >= LIMIT_MS || (hands && turnOver(l.ear))) endTurn.current();
      }
      if (l.phase === "speaking" && engine.current) {
        const count = wordsSaid(l.words, (engine.current.context.currentTime - l.startedAt) / l.length);
        if (count !== l.said) {
          l.said = count;
          setSaid(count);
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [hands]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(live.current.think);
      mic.current?.stream.getTracks().forEach((track) => track.stop());
      mic.current = null;
      void engine.current?.context.close();
      engine.current = null;
    };
  }, []);

  // The answers prepared before, from this device.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let here = true;
    void (async () => {
      const kept = await readReplies().catch(() => null);
      if (!kept) return setError(copy.notKept); // never write over answers that could not be read
      const ready: Reply[] = [];
      for (const reply of kept) {
        const sound = await decode(reply.data).catch(() => null);
        if (sound) ready.push({ ...reply, sound });
      }
      if (!here) return;
      ids.current = Math.max(ids.current, ...ready.map((r) => r.id));
      setReplies((added) => [...ready, ...added]);
      setLoaded(true);
    })();
    return () => {
      here = false;
    };
  }, []);
  // Kept when the setup closes, and shortly after a change while it is open (not on every letter typed).
  useEffect(() => {
    if (!loaded) return;
    const save = () => void keepReplies(replies.map(({ id, name, data, text }) => ({ id, name, data, text }))).catch(() => setError(copy.notKept));
    if (!setupOpen) return save();
    const timer = setTimeout(save, 400);
    return () => clearTimeout(timer);
  }, [replies, setupOpen, loaded]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, phase, said]);

  const status = phase === "idle" ? say.ready : phase === "listening" ? say.listening : phase === "thinking" ? say.thinking : say.speaking;
  const hint =
    phase === "listening" ? (hands ? say.hintAuto : locked ? say.hintLocked : say.hintRelease) : phase === "speaking" ? say.hintInterrupt : phase === "thinking" ? "" : hands ? say.hintTap : say.hintHold;
  const Frame = panel ? "section" : "main"; // over a page, the page keeps its own <main>
  const round = cx("inline-flex size-12 items-center justify-center rounded-full bg-card text-fg shadow-card transition-colors hover:bg-well", styles.FOCUS_RING);

  return (
    <Frame
      className={cx(
        "flex justify-center bg-page font-ui text-fg",
        panel
          ? "fixed inset-x-0 bottom-0 z-[60] h-[62dvh] rounded-t-card shadow-[0_-8px_40px_-8px_rgb(21_21_23/0.35)] transition-transform duration-300 starting:translate-y-full motion-reduce:transition-none md:inset-x-auto md:bottom-6 md:right-6 md:h-[min(620px,80dvh)] md:w-[400px] md:rounded-card"
          : "h-dvh",
      )}
      aria-label={panel ? copy.openButton : undefined}
      data-testid="voice-stage"
      data-phase={phase}
      data-mode={mode}
    >
      <div className={cx("flex h-full w-full max-w-md flex-col px-4 pt-3", panel ? "pb-4" : "pb-6")}>
        <header className="flex items-center justify-between">
          {onClose ? (
            <button type="button" aria-label={copy.close} onClick={onClose} className={round} data-testid="voice-close">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m5 9.5 7 7 7-7" />
              </svg>
            </button>
          ) : (
            <Link href="/admin" aria-label={copy.back} className={round}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m14.5 5-7 7 7 7" />
            </svg>
          </Link>
          )}
          <div className="flex items-center gap-2.5">
            <LogoMark className="size-9 text-fg" />
            <div>
              <p className="text-title font-semibold leading-tight">Cefro</p>
              <p className="text-label text-fg-muted" aria-live="polite" data-testid="voice-status">
                {status}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={copy.setup}
            data-testid="voice-setup-open"
            className={round}
            onClick={() => {
              restart();
              setSetupOpen(true);
            }}
          >
            <Icon name="settings" size={20} />
          </button>
        </header>

        {!panel && question.trim() && (
          <section className="mt-4 rounded-card bg-card p-4 shadow-card" data-testid="voice-question">
            <p className="text-label text-fg-muted">{say.question}</p>
            <p className="mt-1 text-title font-medium">{question}</p>
          </section>
        )}

        <div ref={list} className="mt-3 min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]" data-testid="voice-messages">
          <div className="flex min-h-full flex-col justify-end gap-3 py-2">
            {messages.map((m, i) =>
              m.from === "student" ? (
                <div key={m.id} className="ml-auto flex items-center gap-3 rounded-card rounded-br-md bg-primary px-4 py-3 text-on-primary" data-testid="voice-student">
                  <span className="flex h-7 items-center gap-[3px]" aria-hidden="true">
                    {m.bars.map((bar, n) => (
                      <span key={n} className="w-[3px] rounded-full bg-current" style={{ height: `${Math.round(bar * 100)}%` }} />
                    ))}
                  </span>
                  <span className="text-label tabular-nums">{clock(m.ms)}</span>
                </div>
              ) : (
                <div key={m.id} className="mr-auto max-w-[88%] rounded-card rounded-bl-md bg-card px-4 py-3 shadow-card" data-testid="voice-cefro">
                  {captions && m.words.length > 0 ? (
                    <p className="text-title font-medium">
                      {m.words.map((word, n) => (
                        <span key={n} className={cx("transition-colors duration-200", i === messages.length - 1 && n >= said ? "text-fg/30" : "text-fg")}>
                          {word}{" "}
                        </span>
                      ))}
                    </p>
                  ) : (
                    <p className="flex items-center gap-2 text-body text-fg-muted">
                      <Icon name="sound" size={18} /> {clock(m.ms)}
                    </p>
                  )}
                </div>
              ),
            )}
            {phase === "thinking" && (
              <div className="mr-auto flex gap-1.5 rounded-card rounded-bl-md bg-card px-4 py-4 shadow-card" data-testid="voice-thinking">
                {[0, 1, 2].map((n) => (
                  <span key={n} className="size-2 animate-bounce rounded-full bg-fg-subtle" style={{ animationDelay: `${n * 140}ms` }} />
                ))}
              </div>
            )}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}
          className={cx("w-full shrink-0 transition-colors duration-500", panel ? "h-20" : "h-28")}
          style={{ color: phase === "speaking" || phase === "thinking" ? "#F26A21" : "#378ADD" }}
          preserveAspectRatio="none"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          data-testid="voice-wave"
        >
          <defs>
            <linearGradient id="voice-line" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={WAVE_WIDTH} y2="0">
              <stop offset="0" stopColor="currentColor" stopOpacity="0" />
              <stop offset="0.22" stopColor="currentColor" />
              <stop offset="0.78" stopColor="currentColor" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[2, 1, 0].map((n) => (
            <path
              key={n}
              ref={(el) => {
                lines.current[n] = el;
              }}
              stroke="url(#voice-line)"
              strokeWidth={[4, 3, 2][n]}
              opacity={[1, 0.5, 0.3][n]}
              vectorEffect="non-scaling-stroke"
              d={wavePath([0, 1.8, 3.4][n], 0, [2, 1.5, 2.6][n])}
            />
          ))}
        </svg>

        <p className="mt-1 min-h-6 text-center text-label tabular-nums text-fg-muted" data-testid="voice-line">
          {error ?? (phase === "listening" ? `${clock(seconds * 1000)} · ${hint}` : hint)}
        </p>

        <div className="mt-3 flex items-center justify-between px-4">
          <button type="button" aria-label={say.captions} aria-pressed={captions} onClick={() => setCaptions((on) => !on)} className={cx(round, !captions && "text-fg-subtle")}>
            <Icon name="quote" size={20} />
          </button>
          <span className="relative inline-flex size-20 items-center justify-center">
            <span
              ref={halo}
              aria-hidden="true"
              className={cx("absolute inset-0 rounded-full transition-opacity duration-300", phase === "listening" ? "opacity-100" : "opacity-0")}
              style={{ background: "rgb(55 138 221 / 0.22)" }}
            />
            <button
              type="button"
              aria-label={phase === "listening" ? say.micStop : say.micStart}
              aria-pressed={phase === "listening"}
              data-testid="voice-mic"
              disabled={phase === "thinking"}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                press();
              }}
              onPointerUp={release}
              onPointerCancel={release}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => {
                if (e.key !== " " && e.key !== "Enter") return;
                e.preventDefault();
                if (!e.repeat) press();
              }}
              onKeyUp={(e) => {
                if (e.key !== " " && e.key !== "Enter") return;
                e.preventDefault();
                release();
              }}
              // A screen reader's own click has no press before it (detail 0): one click starts, the next one sends.
              onClick={(e) => {
                if (e.detail !== 0) return;
                press();
                release();
              }}
              className={cx(
                "relative inline-flex size-20 touch-none select-none items-center justify-center rounded-full text-on-primary transition duration-200 active:scale-95 disabled:opacity-40 [-webkit-touch-callout:none]",
                phase === "listening" ? "bg-[#1F6FC2]" : "bg-primary",
                styles.FOCUS_RING,
              )}
            >
              {phase === "listening" && (locked || hands) ? <span className="size-6 rounded-md bg-current" aria-hidden="true" /> : <Icon name="mic" size={32} />}
            </button>
          </span>
          <button type="button" aria-label={say.again} onClick={restart} className={round} data-testid="voice-restart">
            <Icon name="retry" size={20} />
          </button>
        </div>
      </div>

      <VoiceSetup
        open={setupOpen}
        onClose={() => {
          recorder.current?.stop();
          setSetupOpen(false);
        }}
        mode={mode}
        onMode={setMode}
        question={panel ? null : question}
        onQuestion={setQuestion}
        replies={replies}
        onReplies={setReplies}
        onFile={(file) => void addSound(file, file.name)}
        onRecord={() => void record()}
        recording={recording}
        error={error}
      />
    </Frame>
  );
}
