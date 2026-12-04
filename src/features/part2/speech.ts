"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/**
 * Why the speech check did not hear anything: `denied` microphone permission refused; `no-mic` no microphone
 * (audio-capture); `unavailable` the browser's speech service is off or unreachable (Chrome's needs the internet, so a
 * slow or broken connection lands here); `silent` nothing was heard; `failed` anything else.
 */
export type SpeechError = "denied" | "no-mic" | "unavailable" | "silent" | "failed";

export function speechErrorOf(code: string | undefined): SpeechError {
  switch (code) {
    case "not-allowed":
      return "denied";
    case "audio-capture":
      return "no-mic";
    case "network":
    case "service-not-allowed":
    case "language-not-supported":
      return "unavailable";
    case "no-speech":
    case "aborted":
      return "silent";
    default:
      return "failed";
  }
}

/**
 * The speech check: the browser's own speech recognition. Where it is missing (or fails), `supported` is false and the
 * lesson falls back to tap-to-confirm. Test on Android and iPhone.
 */
export function useSpeechCheck() {
  // null until the browser has been asked (after mount), so no button flips under a finger.
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<SpeechError | null>(null);
  const rec = useRef<Recognition | null>(null);
  const heard = useRef("");
  const onDone = useRef<((text: string) => void) | null>(null);

  useEffect(() => {
    // Support can only be known in the browser, after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(Boolean(recognitionCtor()));
    return () => rec.current?.stop();
  }, []);

  const start = useCallback((done: (text: string) => void, onText?: (text: string) => void) => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    // Reading aloud starts: any voice still playing stops (it would be heard as the student).
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Nothing playing.
    }
    setError(null);
    heard.current = "";
    onDone.current = done;
    const r = new Ctor();
    r.lang = "en-GB";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (event) => {
      heard.current = Array.from(event.results)
        .map((res) => res[0]?.transcript ?? "")
        .join(" ");
      onText?.(heard.current);
    };
    r.onerror = (event) => {
      setError(speechErrorOf(event.error));
    };
    r.onend = () => {
      setListening(false);
      rec.current = null;
      onDone.current?.(heard.current);
      onDone.current = null;
    };
    rec.current = r;
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
      setError("failed");
    }
  }, []);

  const stop = useCallback(() => rec.current?.stop(), []);
  return {
    ready: supported !== null,
    supported: supported === true && error !== "denied" && error !== "unavailable",
    /** The browser has speech recognition at all (false: tap-to-confirm from the start). */
    available: supported === true,
    listening,
    error,
    start,
    stop,
  };
}

/** Say a sentence aloud with the browser's voice (slowly: rate < 1). Silent where unsupported. */
export function speak(text: string, rate = 0.85): void {
  try {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB";
    u.rate = rate;
    window.speechSynthesis.speak(u);
  } catch {
    // No voice available.
  }
}

export type SpeakState = "idle" | "loading" | "speaking" | "failed";

/** Everything any voice button started: leaving the page (or the app going to the background) stops it. */
let pageHideHooked = false;
function stopVoiceOnLeave(): void {
  if (pageHideHooked || typeof window === "undefined") return;
  pageHideHooked = true;
  const stopAll = () => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Nothing to stop.
    }
  };
  window.addEventListener("pagehide", stopAll);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && stopAll());
}

/**
 * `speak` with a state for its button: `loading` until the voice actually starts (on a slow connection Android fetches
 * the voice from the internet, which can take seconds), `speaking` (with `progress` 0–1, from the words read or else
 * from the time), then back to `idle`; `failed` when no voice started within 8 s or the browser has none. `stop()`
 * stops it; so does unmounting (a new screen, ‹ back) and leaving the page.
 */
export function useSpeak() {
  const [state, setState] = useState<SpeakState>("idle");
  const [progress, setProgress] = useState(0);
  const timer = useRef<number | null>(null);
  const ticker = useRef<number | null>(null);
  const active = useRef(false);
  const clear = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (ticker.current !== null) window.clearInterval(ticker.current);
    timer.current = null;
    ticker.current = null;
  }, []);
  const stop = useCallback(() => {
    clear();
    if (active.current) {
      active.current = false;
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // Nothing to stop.
      }
    }
    setState((s) => (s === "failed" ? s : "idle"));
  }, [clear]);
  useEffect(
    () => () => {
      clear();
      if (active.current) {
        try {
          window.speechSynthesis?.cancel();
        } catch {
          // Nothing to stop.
        }
      }
    },
    [clear],
  );
  const say = useCallback(
    (text: string, rate = 0.85) => {
      clear();
      stopVoiceOnLeave();
      try {
        if (!("speechSynthesis" in window)) {
          setState("failed");
          return;
        }
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "en-GB";
        u.rate = rate;
        // About 14 characters a second at rate 1: the progress line moves on time where the browser reports no words.
        const expectedMs = Math.max(1000, (text.length / 14 / rate) * 1000);
        let startedAt = 0;
        let byWords = false;
        u.onstart = () => {
          clear();
          startedAt = performance.now();
          setProgress(0);
          setState("speaking");
          ticker.current = window.setInterval(() => {
            if (!byWords) setProgress(Math.min(0.95, (performance.now() - startedAt) / expectedMs));
          }, 200);
        };
        u.onboundary = (e) => {
          byWords = true;
          setProgress(Math.min(1, (e.charIndex + (e.charLength ?? 0)) / Math.max(1, text.length)));
        };
        u.onend = () => {
          clear();
          active.current = false;
          setProgress(1);
          setState("idle");
        };
        u.onerror = (e) => {
          clear();
          active.current = false;
          // A cancel (the student tapped again, or left) is not a failure.
          setState(e.error === "canceled" || e.error === "interrupted" ? "idle" : "failed");
        };
        setState("loading");
        timer.current = window.setTimeout(() => {
          window.speechSynthesis.cancel();
          active.current = false;
          setState("failed");
        }, 8000);
        active.current = true;
        window.speechSynthesis.speak(u);
      } catch {
        setState("failed");
      }
    },
    [clear],
  );
  return { state, progress, say, stop };
}
