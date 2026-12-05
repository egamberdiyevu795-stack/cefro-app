import type { CueResult } from "./cue-player";

/** The part of `speechSynthesis` this module uses, so tests can pass a fake. */
export interface VoiceSynth {
  speak(utterance: VoiceUtterance): void;
  cancel(): void;
  getVoices(): { lang: string; name: string }[];
}

export interface VoiceUtterance {
  text: string;
  lang: string;
  rate: number;
  voice: unknown;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
}

export interface VoiceTimeouts {
  /** Nothing started within this time → failed ("timeout_start"): no voice installed, or the browser stays silent. */
  startMs: number;
  /** Speaking for longer than this → failed ("timeout_end"). */
  maxMs: number;
}

export const DEFAULT_VOICE_TIMEOUTS: VoiceTimeouts = { startMs: 4_000, maxMs: 30_000 };

/**
 * Reads a question aloud with the browser's own voice (tasks without recordings) and, like `CuePlayer`, always settles:
 * "ended", or a failure reason that never stops the part (the text is on screen, the chime still plays).
 */
export class BrowserVoice {
  private cancelCurrent: (() => void) | null = null;

  constructor(
    private readonly synth: VoiceSynth | undefined = typeof window !== "undefined" ? (window.speechSynthesis as unknown as VoiceSynth | undefined) : undefined,
    private readonly makeUtterance: (text: string) => VoiceUtterance = (text) => new SpeechSynthesisUtterance(text) as unknown as VoiceUtterance,
    private readonly timeouts: VoiceTimeouts = DEFAULT_VOICE_TIMEOUTS,
  ) {}

  speak(text: string): Promise<CueResult> {
    this.cancelCurrent?.();
    const synth = this.synth;
    if (!synth) return Promise.resolve({ ok: false, reason: "unsupported" });
    return new Promise<CueResult>((resolve) => {
      let settled = false;
      const finish = (result: CueResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(startTimer);
        clearTimeout(maxTimer);
        if (this.cancelCurrent === cancel) this.cancelCurrent = null;
        if (!result.ok) synth.cancel();
        resolve(result);
      };
      const cancel = () => finish({ ok: false, reason: "superseded" });
      this.cancelCurrent = cancel;

      const utterance = this.makeUtterance(text);
      utterance.lang = "en-GB";
      utterance.rate = 0.9;
      utterance.voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("en")) ?? null;
      utterance.onstart = () => clearTimeout(startTimer);
      utterance.onend = () => finish({ ok: true });
      utterance.onerror = (event) => finish({ ok: false, reason: event.error === "canceled" || event.error === "interrupted" ? "superseded" : "load_error" });
      const startTimer = setTimeout(() => finish({ ok: false, reason: "timeout_start" }), this.timeouts.startMs);
      const maxTimer = setTimeout(() => finish({ ok: false, reason: "timeout_end" }), this.timeouts.maxMs);
      try {
        synth.cancel(); // drop anything still queued from an earlier question
        synth.speak(utterance);
      } catch {
        finish({ ok: false, reason: "play_rejected" });
      }
    });
  }

  /** Stop talking and settle the current question. */
  stop(): void {
    this.cancelCurrent?.();
    this.synth?.cancel();
  }
}

/** Plays a question: a recording, or (a task without recordings) the browser's voice. Same `play` / `stop` as `CuePlayer`. */
export class QuestionAudioPlayer {
  private readonly voice: BrowserVoice | null;

  constructor(
    private readonly cue: { play(src: string): Promise<CueResult>; stop(): void },
    browserVoice: boolean,
    timeScale = 1,
  ) {
    this.voice = browserVoice
      ? new BrowserVoice(undefined, undefined, { startMs: Math.max(300, DEFAULT_VOICE_TIMEOUTS.startMs * timeScale), maxMs: Math.max(1_000, DEFAULT_VOICE_TIMEOUTS.maxMs * timeScale) })
      : null;
  }

  play(src: string, text: string): Promise<CueResult> {
    return this.voice ? this.voice.speak(text) : this.cue.play(src);
  }

  stop(): void {
    this.cue.stop();
    this.voice?.stop();
  }
}
