import { describe, expect, it, vi } from "vitest";
import { BrowserVoice, QuestionAudioPlayer, type VoiceSynth, type VoiceUtterance } from "./browser-voice";

/** A fake speechSynthesis: `speak` records the utterance; the test fires its events. */
function fake() {
  const spoken: VoiceUtterance[] = [];
  const synth: VoiceSynth = {
    speak: (u) => void spoken.push(u),
    cancel: vi.fn(),
    getVoices: () => [
      { lang: "de-DE", name: "German" },
      { lang: "en-GB", name: "British" },
    ],
  };
  const make = (text: string): VoiceUtterance => ({ text, lang: "", rate: 1, voice: null, onstart: null, onend: null, onerror: null });
  return { spoken, synth, make };
}
const TIMEOUTS = { startMs: 1_000, maxMs: 5_000 };

describe("BrowserVoice", () => {
  it("reads the text in an English voice and settles ok when it ends", async () => {
    const { spoken, synth, make } = fake();
    const voice = new BrowserVoice(synth, make, TIMEOUTS);
    const result = voice.speak("What can you see in these pictures?");
    expect(spoken[0]).toMatchObject({ text: "What can you see in these pictures?", lang: "en-GB", voice: { name: "British" } });
    spoken[0]!.onstart?.();
    spoken[0]!.onend?.();
    await expect(result).resolves.toEqual({ ok: true });
  });

  it("never hangs: no voice at all, an error and silence each settle as a failure", async () => {
    await expect(new BrowserVoice(undefined, fake().make, TIMEOUTS).speak("x")).resolves.toEqual({ ok: false, reason: "unsupported" });
    const a = fake();
    const errored = new BrowserVoice(a.synth, a.make, TIMEOUTS).speak("x");
    a.spoken[0]!.onerror?.({ error: "synthesis-failed" });
    await expect(errored).resolves.toEqual({ ok: false, reason: "load_error" });
    vi.useFakeTimers();
    const b = fake();
    const silent = new BrowserVoice(b.synth, b.make, TIMEOUTS).speak("x");
    vi.advanceTimersByTime(1_001);
    await expect(silent).resolves.toEqual({ ok: false, reason: "timeout_start" });
    vi.useRealTimers();
  });

  it("a new question supersedes the one still being read", async () => {
    const { spoken, synth, make } = fake();
    const voice = new BrowserVoice(synth, make, TIMEOUTS);
    const first = voice.speak("one");
    void voice.speak("two");
    await expect(first).resolves.toEqual({ ok: false, reason: "superseded" });
    expect(spoken.map((u) => u.text)).toEqual(["one", "two"]);
  });
});

describe("QuestionAudioPlayer", () => {
  it("plays the recording when the task has recordings, and the browser's voice when it has none", async () => {
    const cue = { play: vi.fn(async () => ({ ok: true }) as const), stop: vi.fn() };
    await new QuestionAudioPlayer(cue, false).play("/audio/q4.wav", "text");
    expect(cue.play).toHaveBeenCalledWith("/audio/q4.wav");
    cue.play.mockClear();
    const player = new QuestionAudioPlayer(cue, true);
    void player.play("", "Why do many people prefer to travel by bus or by metro?"); // no speechSynthesis here: settles as unsupported
    expect(cue.play).not.toHaveBeenCalled();
    player.stop();
    expect(cue.stop).toHaveBeenCalled();
  });
});
