import { describe, expect, it } from "vitest";
import { stoppedAfterIntro, telegramLink } from "./stalled";

const now = new Date("2026-12-14T18:00:00Z");
const h = (hours: number) => now.getTime() - hours * 3_600_000;
const base = { name: "Aziza", email: null, telegramId: "777", telegramUsername: "aziza_k", createdAt: "2026-12-13T10:00:00.000Z", examDate: null };

describe("Stopped after the intro (owner, 14 Dec)", () => {
  it("lists students who finished the intro 12+ hours ago and nothing after it, newest first", () => {
    const list = stoppedAfterIntro(
      [
        { ...base, id: "a", progress: { done: { "speaking-intro": h(30) }, resume: {} } },
        { ...base, id: "b", progress: { done: { "speaking-intro": h(13), intro: h(12) }, resume: {} } },
        { ...base, id: "too-soon", progress: { done: { "speaking-intro": h(2) }, resume: {} } },
        { ...base, id: "went-on", progress: { done: { "speaking-intro": h(30), "part-2-lesson-0": h(29) }, resume: {} } },
        { ...base, id: "never", progress: { done: {}, resume: {} } },
      ],
      now,
    );
    expect(list.map((s) => s.id)).toEqual(["b", "a"]);
    expect(list[1].introDoneAt).toBe(new Date(h(30)).toISOString());
  });

  it("links to @username, else the Telegram id, else nothing", () => {
    expect(telegramLink({ telegramUsername: "aziza_k", telegramId: "777" })).toBe("https://t.me/aziza_k");
    expect(telegramLink({ telegramUsername: null, telegramId: "777" })).toBe("tg://user?id=777");
    expect(telegramLink({ telegramUsername: "bad name!", telegramId: null })).toBeNull();
  });
});
