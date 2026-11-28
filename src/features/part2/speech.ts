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
 * The speech check: the browser's own speech recognition. Where it is missing (or fails), `supported` is false and the
 * lesson falls back to tap-to-confirm. Test on Android and iPhone.
 */
export function useSpeechCheck() {
  // null until the browser has been asked (after mount), so no button flips under a finger.
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const heard = useRef("");
  const onDone = useRef<((text: string) => void) | null>(null);

  useEffect(() => {
    // Support can only be known in the browser, after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(Boolean(recognitionCtor()));
    return () => rec.current?.stop();
  }, []);

  const start = useCallback((done: (text: string) => void) => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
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
    };
    r.onerror = (event) => {
      setError(event.error === "not-allowed" || event.error === "service-not-allowed" ? "denied" : "failed");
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
  return { ready: supported !== null, supported: supported === true && error !== "denied", listening, error, start, stop };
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
