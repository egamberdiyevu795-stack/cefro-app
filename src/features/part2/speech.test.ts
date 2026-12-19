import { describe, expect, it } from "vitest";
import { MAX_EMPTY_REOPENS, MAX_LISTEN_MS, pickLocalEnglishVoice, shouldReopenAfterSilence, speechErrorOf } from "./speech";

describe("speechErrorOf (STT-1)", () => {
  it("keeps a network drop apart from 'the browser cannot check speech'", () => {
    expect(speechErrorOf("network")).toBe("network");
    expect(speechErrorOf("network")).not.toBe("unavailable");
  });
  it("still maps the permanent causes", () => {
    expect(speechErrorOf("not-allowed")).toBe("denied");
    expect(speechErrorOf("audio-capture")).toBe("no-mic");
    expect(speechErrorOf("service-not-allowed")).toBe("unavailable");
    expect(speechErrorOf("language-not-supported")).toBe("unavailable");
    expect(speechErrorOf("no-speech")).toBe("silent");
    expect(speechErrorOf(undefined)).toBe("failed");
  });
});

describe("listening goes on after a silence until To’xtatish (14 Dec, Android stopped by itself)", () => {
  const base = { stopping: false, fatal: false, emptyReopens: 0, startedAt: 0, now: 5_000 };
  it("reopens when the browser ended it, not the student", () => {
    expect(shouldReopenAfterSilence(base)).toBe(true);
  });
  it("stops for the student's tap, a refused microphone, repeated silence or minutes of listening", () => {
    expect(shouldReopenAfterSilence({ ...base, stopping: true })).toBe(false);
    expect(shouldReopenAfterSilence({ ...base, fatal: true })).toBe(false);
    expect(shouldReopenAfterSilence({ ...base, emptyReopens: MAX_EMPTY_REOPENS })).toBe(false);
    expect(shouldReopenAfterSilence({ ...base, now: MAX_LISTEN_MS })).toBe(false);
  });
});

describe("pickLocalEnglishVoice", () => {
  const v = (lang: string, localService: boolean, name = lang) => ({ lang, localService, name });
  it("prefers a British voice on the phone", () => {
    expect(pickLocalEnglishVoice([v("en-US", true), v("en-GB", false), v("en-GB", true, "gb-local")])?.name).toBe("gb-local");
  });
  it("falls back to US, then any local English voice", () => {
    expect(pickLocalEnglishVoice([v("en-IN", true), v("en-US", true)])?.lang).toBe("en-US");
    expect(pickLocalEnglishVoice([v("ru-RU", true), v("en_IN", true)])?.lang).toBe("en_IN");
  });
  it("is null when the phone has no English voice of its own", () => {
    expect(pickLocalEnglishVoice([v("en-GB", false), v("uz-UZ", true)])).toBeNull();
  });
});
