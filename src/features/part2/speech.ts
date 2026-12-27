"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/features/speaking-practice/lib/analytics";

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort?(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/**
 * Why the speech check did not hear anything: `denied` microphone permission refused; `no-mic` no microphone
 * (audio-capture); `unavailable` the browser's speech service is off or not offered for this language; `network` the
 * connection dropped while listening (Chrome's service needs the internet): a weak connection, NOT a browser that cannot
 * check speech, so it never switches the check off; `offline` the phone is offline before recording starts; `silent`
 * nothing was heard; `failed` anything else.
 */
export type SpeechError = "denied" | "no-mic" | "unavailable" | "network" | "offline" | "silent" | "failed";

export function speechErrorOf(code: string | undefined): SpeechError {
  switch (code) {
    case "not-allowed":
      return "denied";
    case "audio-capture":
      return "no-mic";
    case "network":
      return "network";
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
 * Whether the latest speech check of any lesson ended because the microphone was refused, so the self-check card can say
 * so instead of "the check did not work" (20 Dec: a student did 18 takes in a row with the microphone blocked).
 */
let micRefused = false;
export const noteMicRefused = (refused: boolean): void => {
  micRefused = refused;
};
export const wasMicRefused = (): boolean => micRefused;

/** After "To’xtatish", a browser that does not close its recognition within this time is ended by the app. */
export const STOP_GRACE_MS = 2000;

/** Listening is reopened after a silence for at most this long from the tap (a take is never this long). */
export const MAX_LISTEN_MS = 3 * 60 * 1000;
/** Reopens in a row that heard nothing new before the take ends by itself (the student stopped talking). */
export const MAX_EMPTY_REOPENS = 3;

/**
 * Chrome on Android (and some others) ends listening by itself after a short silence or a pause between sentences, even
 * with `continuous` (14 Dec, a student: "O’qish stops by itself on the phone"). Until the student taps "To’xtatish",
 * listening opens again, keeping the words heard, unless: the student stopped it, a permanent error (microphone refused,
 * no microphone, service off), several reopens in a row heard nothing, or it has gone on for minutes. Pure.
 */
export function shouldReopenAfterSilence(s: { stopping: boolean; fatal: boolean; emptyReopens: number; startedAt: number; now: number }): boolean {
  if (s.stopping || s.fatal) return false;
  if (s.emptyReopens >= MAX_EMPTY_REOPENS) return false;
  return s.now - s.startedAt < MAX_LISTEN_MS;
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
  const onInterrupted = useRef<((text: string) => void) | null>(null);
  const onTextRef = useRef<((text: string) => void) | undefined>(undefined);
  const base = useRef("");
  const drops = useRef(0);
  const sawNetwork = useRef(false);
  const stopping = useRef(false);
  /** A refused or missing microphone, or no service: listening never reopens by itself. */
  const fatal = useRef(false);
  const startedAt = useRef(0);
  const emptyReopens = useRef(0);
  /** The words heard when this run opened: a run that adds none counts as an empty reopen. */
  const heardAtOpen = useRef("");
  /** "Nothing heard" is said only when the take really ends (a silence in the middle reopens). */
  const silentError = useRef<SpeechError | null>(null);
  const stopTimer = useRef<number | null>(null);

  useEffect(() => {
    // Support can only be known in the browser, after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(Boolean(recognitionCtor()));
    return () => {
      stopping.current = true;
      if (stopTimer.current !== null) window.clearTimeout(stopTimer.current);
      rec.current?.stop();
    };
  }, []);

  const reopen = useRef<() => void>(() => undefined);
  /** One recognition run. A network drop reopens it once, keeping the words heard so far (`base`). */
  const open = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    sawNetwork.current = false;
    heardAtOpen.current = heard.current;
    const r = new Ctor();
    r.lang = "en-GB";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (event) => {
      const now = Array.from(event.results)
        .map((res) => res[0]?.transcript ?? "")
        .join(" ");
      heard.current = `${base.current} ${now}`.trim();
      onTextRef.current?.(heard.current);
    };
    r.onerror = (event) => {
      if (event.error === "network") return void (sawNetwork.current = true);
      const kind = speechErrorOf(event.error);
      if (kind === "silent") return void (silentError.current = kind);
      if (kind === "denied") noteMicRefused(true);
      if (kind === "denied" || kind === "no-mic" || kind === "unavailable") fatal.current = true;
      setError(kind);
    };
    r.onend = () => {
      rec.current = null;
      if (stopTimer.current !== null) window.clearTimeout(stopTimer.current);
      stopTimer.current = null;
      if (sawNetwork.current && !stopping.current) {
        if (drops.current < 1) {
          // First drop: start again by itself, the words heard stay.
          drops.current += 1;
          base.current = heard.current;
          reopen.current();
          return;
        }
        // Second drop: the try is interrupted. It does not count (done is not called); the lesson says so plainly.
        setListening(false);
        setError("network");
        track("speech_network_stop", { properties: { restarted: true, heard_words: heard.current.trim() === "" ? 0 : heard.current.trim().split(/\s+/).length } });
        onInterrupted.current?.(heard.current);
        onDone.current = null;
        onInterrupted.current = null;
        return;
      }
      // A silence ended it, not the student: listen again, keeping the words heard so far.
      emptyReopens.current = heard.current.trim() === heardAtOpen.current.trim() ? emptyReopens.current + 1 : 0;
      if (shouldReopenAfterSilence({ stopping: stopping.current, fatal: fatal.current, emptyReopens: emptyReopens.current, startedAt: startedAt.current, now: Date.now() })) {
        base.current = heard.current;
        reopen.current();
        return;
      }
      if (silentError.current && heard.current.trim() === "") setError(silentError.current);
      setListening(false);
      onDone.current?.(heard.current);
      onDone.current = null;
    };
    rec.current = r;
    try {
      r.start();
    } catch {
      setListening(false);
      setError("failed");
    }
  }, []);
  useEffect(() => {
    reopen.current = open;
  }, [open]);

  /**
   * Starts listening. `onText` gets the words heard so far; `onNetworkStop` is called (with the words heard) when the
   * connection dropped twice: that try is interrupted and `done` is NOT called, so it never counts as a try.
   */
  const start = useCallback(
    (done: (text: string) => void, onText?: (text: string) => void, onNetworkStop?: (text: string) => void) => {
      if (!recognitionCtor()) return;
      // Offline: say so instead of starting (nothing would be heard).
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setError("offline");
        track("speech_network_stop", { properties: { restarted: false, offline: true, heard_words: 0 } });
        return;
      }
      // Reading aloud starts: any voice still playing stops (it would be heard as the student).
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // Nothing playing.
      }
      setError(null);
      noteMicRefused(false);
      if (stopTimer.current !== null) window.clearTimeout(stopTimer.current);
      stopTimer.current = null;
      heard.current = "";
      base.current = "";
      drops.current = 0;
      stopping.current = false;
      fatal.current = false;
      startedAt.current = Date.now();
      emptyReopens.current = 0;
      silentError.current = null;
      onDone.current = done;
      onInterrupted.current = onNetworkStop ?? null;
      onTextRef.current = onText;
      setListening(true);
      open();
    },
    [open],
  );

  const stop = useCallback(() => {
    stopping.current = true;
    const r = rec.current;
    try {
      r?.stop();
    } catch {
      // Already stopped: the timer below ends the take.
    }
    // Some phones never report the end (14 Dec: a student tapped "To’xtatish" about 50 times and left). The take then
    // ends here, with the words heard so far. Closed normally, `onend` has already cleared `rec` and nothing is left to do.
    if (stopTimer.current !== null || (r && rec.current !== r)) return;
    stopTimer.current = window.setTimeout(() => {
      stopTimer.current = null;
      if (rec.current !== r) return;
      if (r) {
        r.onresult = null;
        r.onerror = null;
        r.onend = null;
        try {
          r.abort?.();
        } catch {
          // Gone already.
        }
      }
      rec.current = null;
      setListening(false);
      onDone.current?.(heard.current);
      onDone.current = null;
    }, STOP_GRACE_MS);
  }, []);
  return {
    ready: supported !== null,
    // A network drop or being offline never switches the check off: only "the browser cannot" or a refused microphone do.
    supported: supported === true && error !== "denied" && error !== "unavailable",
    /** The browser has speech recognition at all (false: tap-to-confirm from the start). */
    available: supported === true,
    listening,
    error,
    start,
    stop,
  };
}

/**
 * True when the microphone is blocked for this site: the latest check was refused, or the browser says so. Read once the
 * self-check card shows; false until then and where the browser cannot tell.
 */
export function useMicBlocked(): boolean {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    let alive = true;
    // Only known in the browser, after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (wasMicRefused()) setBlocked(true);
    // Not every browser knows "microphone" here (it rejects or throws): then only the check's own error counts.
    try {
      void navigator.permissions?.query({ name: "microphone" as PermissionName }).then(
        (p) => alive && p.state === "denied" && setBlocked(true),
        () => undefined,
      );
    } catch {
      // No permissions API.
    }
    return () => {
      alive = false;
    };
  }, []);
  return blocked;
}

/** Live "is the phone online" (navigator.onLine): true on the server and before the first check. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    // Read once after mount, then follow the browser's events.
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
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

type VoiceLike = { lang: string; localService: boolean; name: string; default?: boolean };

/**
 * 19 Dec (replays: "Ovoz yuklanmadi" on slow internet, then the student left): an English voice that lives on the phone,
 * so "Tinglash" needs no internet. British first, then any English; `null` when the phone has none (the browser picks).
 */
export function pickLocalEnglishVoice<V extends VoiceLike>(voices: readonly V[]): V | null {
  const local = voices.filter((v) => v.localService && /^en[-_]/i.test(v.lang));
  return local.find((v) => /^en[-_]GB$/i.test(v.lang)) ?? local.find((v) => /^en[-_]US$/i.test(v.lang)) ?? local[0] ?? null;
}

function localEnglishVoice(): SpeechSynthesisVoice | null {
  try {
    return pickLocalEnglishVoice(window.speechSynthesis.getVoices());
  } catch {
    return null;
  }
}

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
  const sayRef = useRef<((text: string, rate?: number, retried?: boolean) => void) | null>(null);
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
    (text: string, rate = 0.85, retried = false) => {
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
        // A voice on the phone first (no download); the second try always uses one if the phone has any.
        const local = localEnglishVoice();
        if (local) {
          u.voice = local;
          u.lang = local.lang;
        }
        // One quiet second try before "Ovoz yuklanmadi": a stalled or failed voice is retried once by itself.
        const failOrRetry = () => {
          if (!retried) {
            track("speak_retry", { properties: { local_voice: local !== null } });
            sayRef.current?.(text, rate, true);
            return;
          }
          track("speak_failed", { properties: { local_voice: local !== null } });
          setState("failed");
        };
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
          if (e.error === "canceled" || e.error === "interrupted") setState("idle");
          else failOrRetry();
        };
        setState("loading");
        timer.current = window.setTimeout(() => {
          window.speechSynthesis.cancel();
          active.current = false;
          failOrRetry();
        }, retried ? 8000 : 6000);
        active.current = true;
        window.speechSynthesis.speak(u);
      } catch {
        setState("failed");
      }
    },
    [clear],
  );
  useEffect(() => {
    sayRef.current = say;
  }, [say]);
  const sayOnce = useCallback((text: string, rate?: number) => say(text, rate), [say]);
  return { state, progress, say: sayOnce, stop };
}
