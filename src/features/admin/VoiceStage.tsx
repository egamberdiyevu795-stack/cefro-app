"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PillAction, cx, styles } from "@/components/ds";
import { ADMIN_COPY } from "@/content/copy/admin";
import { WAVE_HEIGHT, WAVE_WIDTH, clock, loudness, smooth, wavePath } from "./voice-wave";

const copy = ADMIN_COPY.voice;
const LIMIT_MS = 2 * 60 * 1000;

type Phase = "idle" | "listening" | "speaking";

/**
 * The screen the owner films: Gapirish → the wave moves with the student → To’xtatish → the chosen voice file answers and
 * the same wave moves with it. Nothing is recorded, uploaded or saved: the microphone and the file only move the wave.
 * The setup line (admin link, voice file) shows only before the start, so it never appears in the video.
 */
export function VoiceStage() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [file, setFile] = useState<{ name: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const back = useRef<SVGPathElement>(null);
  const front = useRef<SVGPathElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const context = useRef<AudioContext | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const mic = useRef<{ stream: MediaStream; source: MediaStreamAudioSourceNode } | null>(null);
  const voiceWired = useRef(false);
  const starting = useRef(false);
  const mounted = useRef(true);

  // The wave: drawn on every frame straight into the two paths, so React does not re-render 60 times a second.
  useEffect(() => {
    let frame = 0;
    let level = 0;
    let last = performance.now();
    let phaseBack = 0;
    let phaseFront = 0;
    const samples = new Uint8Array(1024);
    const draw = (now: number) => {
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      let heard = 0;
      if (analyser.current) {
        analyser.current.getByteTimeDomainData(samples);
        heard = loudness(samples);
      }
      level = smooth(level, heard);
      phaseFront -= seconds * (1.6 + level * 4);
      phaseBack -= seconds * (1.1 + level * 2.6);
      front.current?.setAttribute("d", wavePath(phaseFront, level, 2));
      back.current?.setAttribute("d", wavePath(phaseBack + 1.8, level * 0.75, 1.5));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  function closeMic() {
    mic.current?.source.disconnect();
    mic.current?.stream.getTracks().forEach((track) => track.stop());
    mic.current = null;
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      closeMic();
      void context.current?.close();
      context.current = null;
      analyser.current = null;
      voiceWired.current = false;
    };
  }, []);

  const url = file?.url;
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  async function start() {
    if (starting.current) return;
    starting.current = true;
    setError(null);
    try {
      if (!context.current) {
        context.current = new AudioContext();
        analyser.current = context.current.createAnalyser();
        analyser.current.fftSize = 1024;
      }
      const ctx = context.current;
      void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser.current!); // to the analyser only: the student is not played back
      mic.current = { stream, source };
      setElapsed(0);
      setPhase("listening");
    } catch {
      setError(copy.noMicrophone);
    } finally {
      starting.current = false;
    }
  }

  async function answer() {
    closeMic();
    const player = audio.current;
    const ctx = context.current;
    if (!file || !player || !ctx || !analyser.current) return setPhase("idle");
    if (!voiceWired.current) {
      const source = ctx.createMediaElementSource(player);
      source.connect(analyser.current);
      source.connect(ctx.destination);
      voiceWired.current = true;
    }
    player.currentTime = 0;
    setPhase("speaking");
    try {
      await player.play();
    } catch {
      setPhase("idle");
      setError(copy.cannotPlay);
    }
  }

  // The clock, and the exam's 2 minutes: at the end the voice answers by itself.
  const finish = useRef(answer);
  useEffect(() => {
    finish.current = answer;
  });
  useEffect(() => {
    if (phase !== "listening") return;
    const from = Date.now();
    const timer = setInterval(() => {
      const ms = Date.now() - from;
      setElapsed(Math.min(ms, LIMIT_MS));
      if (ms >= LIMIT_MS) {
        clearInterval(timer);
        void finish.current();
      }
    }, 200);
    return () => clearInterval(timer);
  }, [phase]);

  function stopVoice() {
    audio.current?.pause();
    setPhase("idle");
  }

  return (
    <main className="flex min-h-dvh flex-col bg-page px-4 py-5 font-ui text-fg" data-testid="voice-stage" data-phase={phase}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
        {phase === "idle" && (
          <>
            <Link href="/admin" className={cx("inline-flex min-h-11 items-center rounded-full px-2 text-label text-fg-muted hover:text-fg", styles.FOCUS_RING)}>
              {copy.back}
            </Link>
            <label className="inline-flex min-h-11 max-w-full cursor-pointer items-center rounded-full bg-well px-4 text-label font-medium text-fg focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
              <span className="truncate">{file ? file.name : copy.choose}</span>
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                data-testid="voice-file"
                onChange={(event) => {
                  const picked = event.target.files?.[0];
                  if (picked) setFile({ name: picked.name, url: URL.createObjectURL(picked) });
                }}
              />
            </label>
          </>
        )}
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-8">
        <svg viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`} className="w-full" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-testid="voice-wave">
          <path ref={back} stroke="#85B7EB" strokeWidth={3} d={wavePath(1.8, 0, 1.5)} />
          <path ref={front} stroke="#378ADD" strokeWidth={4} d={wavePath(0, 0, 2)} />
        </svg>
        <p className="min-h-6 text-body tabular-nums text-fg-muted" data-testid="voice-line">
          {phase === "listening" && `Yozilmoqda… ${clock(elapsed)} / ${clock(LIMIT_MS)}`}
        </p>
        {phase === "idle" ? (
          <PillAction size="lg" testId="voice-start" onClick={() => void start()}>
            Gapirish
          </PillAction>
        ) : (
          <PillAction size="lg" testId="voice-stop" onClick={phase === "listening" ? () => void answer() : stopVoice}>
            To’xtatish
          </PillAction>
        )}
        {error && (
          <p role="alert" className="text-center text-label text-fg">
            {error}
          </p>
        )}
      </div>
      <audio ref={audio} src={file?.url} preload="auto" onEnded={() => setPhase("idle")} />
    </main>
  );
}
