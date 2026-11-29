"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* The browser's free speech-to-text (Chrome, Safari; not Firefox). Used only for the word checks, never for timing. */
interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionCtor = new () => Recognition;

function ctor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechRecognitionSupported(): boolean {
  return ctor() !== null;
}

export interface SpeechCheck {
  /** True when this browser has speech-to-text. When false the lesson shows the self-check instead. */
  supported: boolean;
  listening: boolean;
  /** Starts listening. False when it could not start (then the self-check takes over). */
  start: () => boolean;
  /** Stops and resolves with everything heard; `failed` = the browser could not listen, so the self-check applies. */
  stop: () => Promise<{ text: string; failed: boolean }>;
  /** Set when the browser refused or lost the microphone during a take: the lesson falls back to the self-check. */
  failed: boolean;
}

export function useSpeechCheck(): SpeechCheck {
  const [supported] = useState(() => speechRecognitionSupported());
  const [listening, setListening] = useState(false);
  const [failed, setFailed] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const heard = useRef("");
  const failedRef = useRef(false);
  const waiting = useRef<((result: { text: string; failed: boolean }) => void) | null>(null);

  const finish = useCallback(() => {
    setListening(false);
    waiting.current?.({ text: heard.current, failed: failedRef.current });
    waiting.current = null;
  }, []);

  const start = useCallback((): boolean => {
    const Ctor = ctor();
    if (!Ctor) return false;
    try {
      rec.current?.abort();
      const r = new Ctor();
      r.lang = "en-US";
      r.continuous = true;
      r.interimResults = true;
      heard.current = "";
      failedRef.current = false;
      r.onresult = (event) => {
        let text = "";
        for (let i = 0; i < event.results.length; i += 1) text += `${event.results[i][0].transcript} `;
        heard.current = text.trim();
      };
      r.onerror = (event) => {
        if (["not-allowed", "service-not-allowed", "audio-capture", "network", "language-not-supported"].includes(event.error)) {
          failedRef.current = true;
          setFailed(true);
        }
      };
      r.onend = finish;
      rec.current = r;
      r.start();
      setListening(true);
      setFailed(false);
      return true;
    } catch {
      failedRef.current = true;
      setFailed(true);
      return false;
    }
  }, [finish]);

  const stop = useCallback((): Promise<{ text: string; failed: boolean }> => {
    const r = rec.current;
    if (!r) return Promise.resolve({ text: heard.current, failed: true });
    return new Promise((resolve) => {
      waiting.current = resolve;
      try {
        r.stop();
      } catch {
        finish();
      }
      // Some browsers never fire `end`; do not wait for ever.
      window.setTimeout(() => {
        if (waiting.current === resolve) finish();
      }, 1500);
    });
  }, [finish]);

  useEffect(
    () => () => {
      try {
        rec.current?.abort();
      } catch {
        // Nothing to stop.
      }
    },
    [],
  );

  return { supported, listening, start, stop, failed };
}

/** Reads English aloud with the browser's voice ("Tinglash"). Returns false when the browser has no voice. */
export function speakEnglish(text: string, rate = 0.95): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = rate;
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  } catch {
    // Nothing to stop.
  }
}
