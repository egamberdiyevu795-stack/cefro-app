import { describe, expect, it } from "vitest";
import { forVoice, isHappy, MAX_TURNS_KEPT, parseTurns, withoutTags } from "./voice-chat";
import { samplesFrom } from "@/features/voice-chat/voice-client";
import { priceFor } from "@/server/evaluation/pricing";

describe("Cefro bilan suhbat", () => {
  it("keeps only well-formed turns, the newest few, and never breaks on nonsense", () => {
    expect(parseTurns(null)).toEqual([]);
    expect(parseTurns("{bad")).toEqual([]);
    expect(parseTurns(JSON.stringify([null, 3, { heard: "a" }, { heard: "a", said: "b", extra: 1 }]))).toEqual([{ heard: "a", said: "b" }]);
    const many = Array.from({ length: 20 }, (_, i) => ({ heard: String(i), said: "x".repeat(5000) }));
    const kept = parseTurns(JSON.stringify(many));
    expect(kept).toHaveLength(MAX_TURNS_KEPT);
    expect(kept.at(-1)?.heard).toBe("19");
    expect(kept[0].said.length).toBe(1500);
  });
  it("hides the voice's tags from the words on the screen", () => {
    expect(withoutTags("<laugh> Zo‘r-ku <short pause>, davom eting!")).toBe("Zo‘r-ku, davom eting!");
  });
  it("puts a sample back together when a piece of sound ends in its middle", () => {
    const sound = Buffer.from(new Int16Array([0, 16384, -32768, 32767]).buffer);
    const carry: number[] = [];
    const heard = [sound.subarray(0, 3), sound.subarray(3)].flatMap((p) => [...samplesFrom(p.toString("base64"), carry)]);
    expect(heard.map((v) => Math.round(v * 100) / 100)).toEqual([0, 0.5, -1, 1]);
    expect(carry).toEqual([]);
  });
  it("prices the voice as a voice, not as the cheaper text model with the same first name", () => {
    expect(priceFor("gemini-3.8-flash-tts", {})?.outputPerMillion).toBe(18);
    expect(priceFor("gemini-3.8-flash", {})?.outputPerMillion).toBe(3.75);
  });
});

describe("isHappy", () => {
  it("a laugh or praise at the start, nothing else", () => {
    for (const say of ["<laugh> Yo‘g‘-e!", "Qoyil, Part 2 da to‘rt ball!", "Malades! Ingliz tilingiz yaxshi.", "Zo‘r! Unda daftarga yozing."]) expect(isHappy(say)).toBe(true);
    for (const say of ["Bu gapni miyangizdan chiqarib tashlang! <sigh>", "Zo‘riqmang, vaqt bor.", "Til zo‘r, lekin savol javobsiz."]) expect(isHappy(say)).toBe(false);
  });
});

it("forVoice keeps the tags the voice knows and drops invented ones", () => {
  expect(forVoice("Zo‘r! <smile> Endi <short pause> eshiting. <laugh>")).toBe("Zo‘r! Endi <short pause> eshiting. <laugh>");
});
