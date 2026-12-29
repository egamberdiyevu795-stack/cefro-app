"use client";

import { BackLink } from "@/features/shell/BackLink";
import { useEffect, useRef, useState } from "react";
import { Icon, PillAction, PillButton, cx, styles } from "@/components/ds";
import { LogoMark } from "@/components/ds/LogoLockup";
import { VOICE_COPY as say } from "@/content/copy/voice";
import { attemptOfSession, VOICE_RATE, type CoachScreen, type VoiceEvent, type VoiceTurn } from "@/domain/voice-chat";
import { VOICE_SECONDS } from "@/config/voice";
import { VoiceRefused, prepare, samplesFrom, talk } from "./voice-client";
import { DOT_HEIGHT, DOT_R, DOT_WIDTH, DOT_X, DOT_Y, HAND, RINGS, newDot, stepDot } from "./cefro-dot";
import { clock, freshEar, hear, loudness, smooth, toBars, turnOver, wordsSaid } from "./voice-wave";

const clockNow = () => performance.now();
const LIMIT_MS = VOICE_SECONDS * 1000;
/** "Hmm…", in his own voice, while the answer is on its way: a person makes a sound at once too. */
const SOUNDS = ["hmm", "aha", "mhm"].map((name) => `/audio/cefro/${name}.mp3`);
const SOUND_AFTER_MS = 350;
/** Hands-free and nobody speaks for this long: it stops listening, so a forgotten phone sends nothing. */
const NOBODY_MS = 20_000;
/** A press shorter than this is a tap: it keeps listening until the next tap, so nobody has to hold the button. */
const TAP_MS = 350;
/** How long a tap waits for a sleeping speaker to wake before a new one is made (after a phone call). */
const WAKE_MS = 400;
/** This close to the end of the talk counts as "at the bottom", so the newest words are followed. */
const BOTTOM_PX = 48;
/** Spoken Uzbek, letters a second: only until the whole voice has arrived and its real length is known. */
const LETTERS_A_SECOND = 13;

type Phase = "idle" | "listening" | "thinking" | "speaking";
type Message = { id: number; from: "student"; ms: number; bars: number[]; text: string } | { id: number; from: "cefro"; words: string[] };
type Engine = { context: AudioContext; analyser: AnalyserNode };

/** Everything that changes many times a second or must be read at once, outside React's state. */
function freshLive() {
  return {
    phase: "idle" as Phase,
    since: 0,
    ear: freshEar(),
    levels: [] as number[],
    second: 0,
    pressedAt: 0,
    held: false,
    opening: false,
    /** The answer on its way: leaving, restarting or speaking over Cefro cancels it. */
    call: null as AbortController | null,
    players: new Set<AudioBufferSourceNode>(),
    carry: [] as number[],
    startedAt: 0,
    playUntil: 0,
    complete: false,
    words: [] as string[],
    letters: 0,
    said: 0,
    last: false,
    hum: null as AudioBufferSourceNode | null,
    humTimer: undefined as ReturnType<typeof setTimeout> | undefined,
    humUntil: 0,
  };
}

/**
 * Cefro bilan suhbat: a real talk. Hold the button and speak (or hands-free: it hears the end by itself); the recording goes to
 * /api/voice-chat, Cefro hears it, and his answer starts playing while it is still being made, its words lighting up. The wave
 * is blue for the student and orange for Cefro. The talk lives on this screen only: nothing is stored.
 *
 * With `coach` it is the session after a mock: Cefro speaks first about the one main mistake, the student tries that moment
 * again, and after a few tries he ends it with the lesson to do next.
 */
export function VoiceChat({ questions, backHref, coach = null }: { questions: readonly string[]; backHref: string; coach?: CoachScreen | null }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [messages, setMessages] = useState<Message[]>([]);
  const [asked, setAsked] = useState(0);
  const [hands, setHands] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [locked, setLocked] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [said, setSaid] = useState(0);
  const [over, setOver] = useState(false);
  const [refused, setRefused] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** The student opened the folded question card again during the talk. */
  const [unfolded, setUnfolded] = useState(false);

  const live = useRef(freshLive());
  const turns = useRef<VoiceTurn[]>([]);
  const engine = useRef<Engine | null>(null);
  const mic = useRef<{ stream: MediaStream; source: MediaStreamAudioSourceNode } | null>(null);
  const take = useRef<{ recorder: MediaRecorder; chunks: Blob[] } | null>(null);
  const mounted = useRef(true);
  const ids = useRef(0);
  const cefro = useRef(newDot());
  const dotEl = useRef<SVGCircleElement>(null);
  const shadowEl = useRef<SVGEllipseElement>(null);
  const handEl = useRef<SVGPathElement>(null);
  const ringEls = useRef<(SVGCircleElement | null)[]>([]);
  const sounds = useRef<AudioBuffer[]>([]);
  const nextSound = useRef(0);
  const halo = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const question = coach ? coach.question : questions.length ? questions[asked % questions.length] : null;

  function go(next: Phase) {
    live.current.phase = next;
    live.current.since = clockNow();
    setPhase(next);
  }

  function open(): Engine {
    // A phone call (or another app taking the sound) leaves the old speaker "interrupted" or closed for good on some phones,
    // and nothing played into it is heard. A new one is made here, inside the student's tap, where phones allow sound.
    const state = engine.current?.context.state as AudioContextState | "interrupted" | undefined;
    if (engine.current && (state === "closed" || state === "interrupted")) dropEngine();
    if (!engine.current) {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.onstatechange = () => interrupted(context);
      engine.current = { context, analyser };
    }
    void engine.current.context.resume().catch(() => undefined);
    return engine.current;
  }

  function dropEngine() {
    const old = engine.current;
    engine.current = null;
    if (!old) return;
    old.context.onstatechange = null;
    void old.context.close().catch(() => undefined);
  }

  /** The speaker after a tap: running, or a new one if the old one would not wake (a call took it). */
  async function wake(): Promise<Engine> {
    const current = open();
    if (current.context.state === "running") return current;
    await Promise.race([current.context.resume().catch(() => undefined), new Promise((done) => setTimeout(done, WAKE_MS))]);
    if ((current.context.state as string) === "running") return current;
    dropEngine();
    return open();
  }

  /** A microphone the student can be heard through: a call can end its track or keep it muted after the call. */
  function micWorks(stream: MediaStream): boolean {
    const tracks = stream.getAudioTracks();
    return stream.active && tracks.length > 0 && tracks.every((track) => track.readyState === "live" && track.enabled && !track.muted);
  }

  function dropMic() {
    mic.current?.source.disconnect();
    mic.current?.stream.getTracks().forEach((track) => track.stop());
    mic.current = null;
  }

  /** The microphone, asked for once and kept until the page is left (or a call takes it), so a press starts listening at once. */
  async function openMic(): Promise<MediaStream | null> {
    const { context } = await wake();
    if (mic.current && !micWorks(mic.current.stream)) dropMic();
    if (mic.current) {
      // The speaker was made again after a call: the microphone joins the new one.
      if (mic.current.source.context !== context) {
        mic.current.source.disconnect();
        mic.current = { stream: mic.current.stream, source: context.createMediaStreamSource(mic.current.stream) };
      }
      return mic.current.stream;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop());
        return null;
      }
      for (const track of stream.getAudioTracks()) {
        track.onended = () => interrupted(null);
        track.onmute = () => interrupted(null);
      }
      mic.current = { stream, source: context.createMediaStreamSource(stream) };
      return stream;
    } catch {
      setNote(say.noMicrophone);
      return null;
    }
  }

  /**
   * A call or another app took the sound or the microphone mid-turn: everything stops and waits for the next tap, which
   * makes the speaker and the microphone again. Nothing to do when nothing is going on.
   */
  function interrupted(context: AudioContext | null) {
    if (context && engine.current?.context !== context) return;
    const state = context?.state as AudioContextState | "interrupted" | undefined;
    if (context && state === "running") return;
    const l = live.current;
    if (l.phase === "idle") return;
    quiet();
    setLocked(false);
    setMessages((all) => {
      const last = all.at(-1);
      return last?.from === "student" && !last.text ? all.slice(0, -1) : all;
    });
    setNote(say.interrupted);
    go("idle");
  }

  /** Everything stops: the recording, the answer on its way, and Cefro's voice. */
  function quiet() {
    const l = live.current;
    l.call?.abort();
    l.call = null;
    for (const player of l.players) {
      player.onended = null;
      player.stop();
      player.disconnect();
    }
    l.players.clear();
    clearTimeout(l.humTimer);
    l.hum?.stop();
    l.hum = null;
    if (take.current) {
      take.current.recorder.onstop = null;
      if (take.current.recorder.state !== "inactive") take.current.recorder.stop();
      take.current = null;
    }
    mic.current?.source.disconnect();
  }

  async function listen() {
    const l = live.current;
    if (l.opening) return;
    quiet(); // speaking over Cefro stops him, as in a real talk
    setNote(null);
    l.opening = true;
    void prepare(coach?.mockId ?? null);
    const firstTime = !mic.current?.stream.active;
    const stream = await openMic();
    l.opening = false;
    if (!stream || !mic.current || !engine.current) return go("idle");
    mic.current.source.connect(engine.current.analyser); // to the analyser only: the student is not played back
    const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 24_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.start();
    take.current = { recorder, chunks };
    l.ear = freshEar();
    l.levels = [];
    l.second = 0;
    setSeconds(0);
    // The permission question took the finger off the button: keep listening until the next tap.
    if (firstTime && !l.held) setLocked(true);
    go("listening");
  }

  function send() {
    const l = live.current;
    const current = take.current;
    if (l.phase !== "listening" || !current) return;
    const ms = clockNow() - l.since;
    const id = ++ids.current;
    setLocked(false);
    atBottom.current = true;
    setMessages((all) => [...all, { id, from: "student", ms, bars: toBars(l.levels), text: "" }]);
    mic.current?.source.disconnect();
    take.current = null;
    const call = new AbortController();
    l.call = call;
    go("thinking");
    l.humTimer = setTimeout(hum, SOUND_AFTER_MS);
    current.recorder.onstop = () => {
      if (!call.signal.aborted) void ask(new Blob(current.chunks, { type: current.recorder.mimeType }), id, call);
    };
    current.recorder.stop();
  }

  function hum() {
    const l = live.current;
    const sound = sounds.current[nextSound.current++ % Math.max(1, sounds.current.length)];
    if (!sound || l.phase !== "thinking") return;
    const { context, analyser } = open();
    const player = context.createBufferSource();
    player.buffer = sound;
    player.connect(analyser);
    player.connect(context.destination);
    player.start();
    l.hum = player;
    l.humUntil = context.currentTime + sound.duration;
  }

  /** The coach speaks first. A tap starts it: phones play no sound before one. */
  function begin() {
    open();
    setNote(null);
    const call = new AbortController();
    live.current.call = call;
    go("thinking");
    void ask(null, 0, call);
  }

  async function ask(audio: Blob | null, id: number, call: AbortController) {
    const l = live.current;
    try {
      await talk({ audio, question, turns: turns.current, mock: coach?.mockId ?? null, signal: call.signal }, (event) => {
        if (!call.signal.aborted) answer(event, id);
      });
    } catch (error) {
      if (call.signal.aborted) return;
      l.call = null;
      if (error instanceof VoiceRefused && error.text) {
        setMessages((all) => all.filter((m) => m.id !== id));
        setNote(error.text);
        setRefused(true);
        return go("idle");
      }
      // Cut off in the middle of his voice: what arrived is played to its end.
      if (l.phase === "speaking") answer({ type: "end", voice: true }, id);
      else answer({ type: "failed" }, id);
    }
  }

  function answer(event: VoiceEvent, id: number) {
    const l = live.current;
    if (event.type === "silent" || event.type === "failed") {
      // Nothing heard can be a microphone a call left silent: the next tap opens it again.
      if (event.type === "silent") dropMic();
      setMessages((all) => all.filter((m) => m.id !== id));
      setNote(event.type === "silent" ? say.silent : say.failed);
      go("idle");
    } else if (event.type === "reply") {
      turns.current = [...turns.current, { heard: event.heard, said: event.text }];
      l.last = event.last === true;
      if (event.happy) cefro.current.jumps = 2;
      l.words = event.text.split(/\s+/).filter(Boolean);
      l.letters = event.text.length;
      l.said = 0;
      l.carry = [];
      l.complete = false;
      l.playUntil = 0;
      setSaid(0);
      setMessages((all) => all.map((m) => (m.id === id && m.from === "student" ? { ...m, text: event.heard } : m)));
    } else if (event.type === "sound") {
      const samples = samplesFrom(event.data, l.carry);
      if (samples.length) play(samples);
    } else {
      l.complete = true;
      if (!event.voice) {
        showWords();
        setSaid(l.words.length);
        if (l.last) setOver(true);
        go("idle");
      } else if (l.players.size === 0) done();
    }
  }

  function showWords() {
    const { words } = live.current;
    setMessages((all) => [...all, { id: ++ids.current, from: "cefro", words }]);
  }

  /** Pieces of his voice, one right after the other. */
  function play(samples: Float32Array<ArrayBuffer>) {
    const l = live.current;
    const { context, analyser } = open();
    const sound = context.createBuffer(1, samples.length, VOICE_RATE);
    sound.copyToChannel(samples, 0);
    const player = context.createBufferSource();
    player.buffer = sound;
    player.connect(analyser);
    player.connect(context.destination);
    if (l.playUntil === 0) {
      // A small start, so a late second piece leaves no gap; and never over his own "hmm".
      l.startedAt = Math.max(context.currentTime + 0.12, l.humUntil + 0.1);
      l.playUntil = l.startedAt;
      showWords();
      go("speaking");
    }
    const at = Math.max(l.playUntil, context.currentTime);
    l.startedAt += at - l.playUntil; // a gap in the line: the words wait too
    player.start(at);
    l.playUntil = at + sound.duration;
    l.players.add(player);
    player.onended = () => {
      l.players.delete(player);
      if (l.complete && l.players.size === 0) done();
    };
  }

  function done() {
    const l = live.current;
    l.said = l.words.length;
    setSaid(l.said);
    if (l.last) {
      quiet();
      setOver(true);
      go("idle");
    } else if (handsRef.current) void listen();
    else {
      quiet();
      go("idle");
    }
  }

  function restart() {
    quiet();
    turns.current = [];
    setMessages([]);
    setUnfolded(false);
    setOver(false);
    setLocked(false);
    setNote(null);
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
    if (l.pressedAt === 0 || hands) return;
    if (clockNow() - l.pressedAt < TAP_MS || l.opening) setLocked(true);
    else send();
  }

  // One loop moves Cefro straight into the page and watches the turn, so React does not re-render 60 times a second.
  const handsRef = useRef(false);
  const endTurn = useRef(send);
  const giveUp = useRef(restart);
  useEffect(() => {
    handsRef.current = hands;
    endTurn.current = send;
    giveUp.current = () => {
      quiet();
      setNote(say.silent);
      go("idle");
    };
  });
  useEffect(() => {
    let frame = 0;
    let level = 0;
    let last = performance.now();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    cefro.current.jumps = 1; // he greets with a jump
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
      level = smooth(level, heard);
      const pose = stepDot(cefro.current, { ms, phase: l.phase, heard, calm: calm.matches });
      dotEl.current?.setAttribute("transform", pose.dot);
      shadowEl.current?.setAttribute("cx", String(pose.shadow.cx));
      shadowEl.current?.setAttribute("rx", String(pose.shadow.rx));
      shadowEl.current?.setAttribute("opacity", String(pose.shadow.opacity));
      handEl.current?.setAttribute("transform", pose.hand.transform);
      handEl.current?.setAttribute("opacity", String(pose.hand.opacity));
      pose.rings.forEach((ring, i) => {
        ringEls.current[i]?.setAttribute("r", String(ring.r));
        ringEls.current[i]?.setAttribute("opacity", String(ring.opacity));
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
        if (handsRef.current && !l.ear.spoke && spent >= NOBODY_MS) giveUp.current();
        else if (spent >= LIMIT_MS || (handsRef.current && turnOver(l.ear))) endTurn.current();
      }
      if (l.phase === "speaking" && engine.current) {
        const ready = l.playUntil - l.startedAt;
        const length = l.complete ? ready : Math.max(ready, l.letters / LETTERS_A_SECOND);
        const count = wordsSaid(l.words, (engine.current.context.currentTime - l.startedAt) / length);
        if (count > l.said) {
          l.said = count;
          setSaid(count);
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  // Back on the page after a call or another app: a turn that was going on cannot go on.
  const onBack = useRef(() => undefined as void);
  useEffect(() => {
    onBack.current = () => {
      if (document.visibilityState !== "visible") return;
      const state = engine.current?.context.state as AudioContextState | "interrupted" | undefined;
      const micDead = mic.current !== null && !micWorks(mic.current.stream);
      if (state === "running" && !micDead) return;
      if (micDead) dropMic();
      interrupted(null);
    };
  });
  useEffect(() => {
    const back = () => onBack.current();
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pageshow", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pageshow", back);
    };
  }, []);

  useEffect(() => {
    mounted.current = true;
    const l = live.current;
    return () => {
      mounted.current = false;
      l.call?.abort();
      mic.current?.stream.getTracks().forEach((track) => track.stop());
      mic.current = null;
      void engine.current?.context.close();
      engine.current = null;
    };
  }, []);

  const mock = coach?.mockId ?? null;
  const single = mock !== null && attemptOfSession(mock) !== null;
  useEffect(() => {
    let here = true;
    void prepare(mock).then((no) => {
      if (!here || !no?.text) return;
      setNote(no.text);
      setRefused(true);
    });
    void Promise.all(
      SOUNDS.map(async (src) => new OfflineAudioContext(1, 1, 44_100).decodeAudioData(await (await fetch(src)).arrayBuffer())),
    )
      .then((ready) => {
        sounds.current = ready;
      })
      .catch(() => undefined); // no sound, no harm: he just thinks quietly
    return () => {
      here = false;
    };
  }, [mock]);

  // The talk follows the newest words only while the student is at the bottom: scrolled up to read, it stays where they are
  // (it pulled them down at every word before, 26 Dec). Their own turn brings them back down.
  const atBottom = useRef(true);
  const followed = useRef(0);
  useEffect(() => {
    const el = list.current;
    if (!el || !atBottom.current) return;
    followed.current = el.scrollHeight - el.clientHeight;
    el.scrollTop = followed.current;
  }, [messages, phase, said]);
  const scrolled = () => {
    const el = list.current;
    if (!el) return;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < BOTTOM_PX;
  };

  // The question card folds to one line once the talk starts, so the talk has room (on a short laptop screen it had none).
  const started = messages.length > 0;
  const questionOpen = !started || unfolded;

  const status = phase === "idle" ? say.ready : phase === "listening" ? say.listening : phase === "thinking" ? say.thinking : say.speaking;
  const hint =
    phase === "listening" ? (hands ? say.hintAuto : locked ? say.hintLocked : say.hintRelease) : phase === "speaking" ? say.hintInterrupt : phase === "thinking" ? "" : hands ? say.hintTap : say.hintHold;
  const waiting = coach !== null && messages.length === 0 && phase === "idle";
  const round = cx("inline-flex size-12 items-center justify-center rounded-full bg-card text-fg shadow-card transition-colors hover:bg-well", styles.FOCUS_RING);
  const side = "flex w-20 flex-col items-center gap-1.5 text-label text-fg-muted";

  return (
    <main className="fixed inset-0 z-50 flex justify-center bg-page font-ui text-fg" data-testid="voice-chat" data-phase={phase} data-hands={hands}>
      <div className="flex h-full w-full max-w-md flex-col px-4 pb-5 pt-3 lg:max-w-2xl">
        <header className="flex items-center justify-between">
          <BackLink href={backHref} label={say.back} iconOnly testId="voice-back" />
          <div className="flex items-center gap-2.5">
            <LogoMark className="size-9 text-fg" />
            <div>
              <h1 className="text-title font-semibold leading-tight">Cefro</h1>
              <p className="text-label text-fg-muted" aria-live="polite" data-testid="voice-status">
                {status}
              </p>
            </div>
          </div>
          <button type="button" aria-label={say.captions} aria-pressed={captions} onClick={() => setCaptions((on) => !on)} className={cx(round, !captions && "text-fg-subtle")} data-testid="voice-captions">
            <Icon name="quote" size={20} />
          </button>
        </header>

        {question && (
          <section className="mt-4 rounded-card bg-card p-4 shadow-card" data-testid="voice-question">
            <div className="flex items-center justify-between gap-3">
              <p className="text-label text-fg-muted">{coach ? (single ? say.answerQuestion : say.coachQuestion)(coach.partLabel) : say.question}</p>
              {!coach && questions.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setAsked((n) => n + 1);
                    restart();
                  }}
                  className={cx(styles.SMALL_ACTION, "-my-3 min-h-11")}
                  data-testid="voice-other"
                >
                  <Icon name="shuffle" size={16} /> {say.otherQuestion}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setUnfolded(!questionOpen)}
              aria-expanded={questionOpen}
              disabled={!started}
              className={cx("mt-1 flex w-full items-start gap-2 text-left disabled:cursor-default", styles.FOCUS_RING)}
              data-testid="voice-question-toggle"
            >
              <span className={cx("min-w-0 flex-1 text-title font-medium", !questionOpen && "truncate")} lang="en">
                {question}
              </span>
              {started && <Icon name="chevronDown" size={20} className={cx("mt-0.5 shrink-0 text-fg-muted transition-transform", questionOpen && "rotate-180")} />}
            </button>
            {questionOpen && coach?.details.map((detail) => (
              <p key={detail} className="mt-1.5 text-body text-fg-muted" lang="en">
                {detail}
              </p>
            ))}
            {questionOpen && coach && coach.images.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {coach.images.map((image) => (
                  // eslint-disable-next-line @next/next/no-img-element -- the exam's own small pictures, as on its result page
                  <img key={image.src} src={image.src} alt={image.alt} width={image.width} height={image.height} className="h-24 w-full rounded-tile object-cover" />
                ))}
              </div>
            )}
          </section>
        )}

        <div ref={list} onScroll={scrolled} className="mt-3 min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]" data-testid="voice-messages">
          <div className="flex min-h-full flex-col justify-end gap-3 py-2">
            {messages.length === 0 && phase === "idle" && <p className="mb-auto mt-auto px-6 text-center text-lead text-fg-muted">{!coach ? say.empty : single ? say.answerEmpty : say.coachEmpty}</p>}
            {messages.map((m, i) =>
              m.from === "student" ? (
                <div key={m.id} className="ml-auto max-w-[88%] rounded-card rounded-br-md bg-primary px-4 py-3 text-on-primary" data-testid="voice-student">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 items-center gap-[3px]" aria-hidden="true">
                      {m.bars.map((bar, n) => (
                        <span key={n} className="w-[3px] rounded-full bg-current" style={{ height: `${Math.round(bar * 100)}%` }} />
                      ))}
                    </span>
                    <span className="text-label tabular-nums">{clock(m.ms)}</span>
                  </div>
                  {captions && m.text && <p className="mt-2 text-lead">{m.text}</p>}
                </div>
              ) : (
                <div key={m.id} className="mr-auto max-w-[88%] rounded-card rounded-bl-md bg-card px-4 py-3 shadow-card" data-testid="voice-cefro">
                  {captions ? (
                    <p className="text-title font-medium">
                      {m.words.map((word, n) => (
                        <span key={n} className={cx("transition-colors duration-200", i === messages.length - 1 && n >= said ? "text-fg/30" : "text-fg")}>
                          {word}{" "}
                        </span>
                      ))}
                    </p>
                  ) : (
                    <Icon name="sound" size={20} />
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

        <svg viewBox={`0 0 ${DOT_WIDTH} ${DOT_HEIGHT}`} className="h-28 w-full shrink-0 overflow-visible text-fg" fill="none" aria-hidden="true" data-testid="cefro-dot">
          <ellipse ref={shadowEl} cx={DOT_X} cy={DOT_Y + DOT_R + 3} rx={DOT_R * 0.8} ry={3} fill="currentColor" opacity={0.16} />
          {Array.from({ length: RINGS }, (_, n) => (
            <circle
              key={n}
              ref={(el) => {
                ringEls.current[n] = el;
              }}
              cx={DOT_X}
              cy={DOT_Y}
              r={DOT_R}
              stroke="currentColor"
              strokeWidth={1.75}
              opacity={0}
              data-ring
            />
          ))}
          <path ref={handEl} d={HAND} stroke="currentColor" strokeWidth={8} strokeLinecap="round" opacity={0} data-hand />
          <circle ref={dotEl} r={DOT_R} fill="currentColor" transform={`translate(${DOT_X} ${DOT_Y})`} data-dot />
        </svg>

        <p className="mt-1 min-h-6 text-center text-label tabular-nums text-fg-muted" role="status" data-testid="voice-line">
          {note ?? (over ? "" : waiting ? say.coachStartHint : phase === "listening" ? `${clock(seconds * 1000)} · ${hint}` : hint)}
        </p>

        {over ? (
          <div className="mt-2 grid gap-2" data-testid="voice-over">
            {coach?.lesson && (
              <PillButton href={coach.lesson.href} size="lg" icon="book" className="w-full">
                {coach.lesson.title}
              </PillButton>
            )}
            <PillButton href={backHref} variant="quiet" size="lg" className="w-full">
              {say.coachBack}
            </PillButton>
          </div>
        ) : waiting ? (
          <PillAction size="lg" disabled={refused} onClick={begin} className="mt-2 w-full" testId="voice-begin">
            {say.coachStart}
          </PillAction>
        ) : (
        <div className="mt-2 flex items-start justify-between">
          <span className={side}>
            <button
              type="button"
              aria-pressed={hands}
              aria-label={say.handsFree}
              onClick={() => setHands((on) => !on)}
              className={cx("inline-flex h-12 w-20 items-center rounded-full p-1 transition-colors", hands ? "bg-primary" : "bg-line", styles.FOCUS_RING)}
              data-testid="voice-hands"
            >
              <span className={cx("inline-flex size-10 items-center justify-center rounded-full bg-card text-fg transition-transform", hands && "translate-x-8")}>
                <Icon name="sound" size={18} />
              </span>
            </button>
            <span aria-hidden="true">{say.handsFree}</span>
          </span>
          <span className="relative inline-flex size-20 items-center justify-center">
            <span ref={halo} aria-hidden="true" className={cx("absolute inset-0 rounded-full transition-opacity duration-300", phase === "listening" ? "opacity-100" : "opacity-0")} style={{ background: "rgb(55 138 221 / 0.22)" }} />
            <button
              type="button"
              aria-label={phase === "listening" ? say.micStop : say.micStart}
              aria-pressed={phase === "listening"}
              data-testid="voice-mic"
              disabled={phase === "thinking" || refused}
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
                "relative inline-flex size-20 touch-none select-none items-center justify-center rounded-full transition duration-200 active:scale-95 disabled:opacity-40 [-webkit-touch-callout:none]",
                // White, so the only black circle on the screen is Cefro himself.
                phase === "listening" ? "bg-[#1F6FC2] text-on-primary" : "bg-card text-fg shadow-card",
                styles.FOCUS_RING,
              )}
            >
              {phase === "listening" && (locked || hands) ? <span className="size-6 rounded-md bg-current" aria-hidden="true" /> : <Icon name="mic" size={32} />}
            </button>
          </span>
          <span className={side}>
            <button type="button" aria-label={say.again} onClick={restart} className={round} data-testid="voice-restart">
              <Icon name="retry" size={20} />
            </button>
            <span aria-hidden="true">{say.again}</span>
          </span>
        </div>
        )}
      </div>
    </main>
  );
}
