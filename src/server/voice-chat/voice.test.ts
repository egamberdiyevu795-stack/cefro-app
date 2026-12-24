import { afterEach, beforeEach, expect, it, vi } from "vitest";

const asked: string[] = [];
let answer: (model: string) => AsyncGenerator<unknown>;
vi.mock("@google/genai", async (original) => ({
  ...(await original<object>()),
  GoogleGenAI: class {
    models = { generateContentStream: async ({ model }: { model: string }) => (asked.push(model), answer(model)) };
  },
}));
import { ApiError } from "@google/genai";

const chunk = { candidates: [{ content: { parts: [{ inlineData: { data: Buffer.from("ab").toString("base64") } }] } }], usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 9 } };
async function speak() {
  const { GeminiVoiceModel } = await import("./voice");
  const sound = new GeminiVoiceModel({ apiKey: "k", replyModel: "r", speechModel: "main", backupSpeechModel: "backup", voice: "Puck" }).speak("Salom");
  let pieces = 0;
  for (let next = await sound.next(); ; next = await sound.next(), pieces++) if (next.done) return { pieces, model: next.value.model };
}
beforeEach(() => {
  asked.length = 0;
  vi.resetModules();
});
afterEach(() => void vi.useRealTimers());

it("the first voice speaks while it can", async () => {
  answer = async function* () { yield chunk; yield chunk; };
  expect(await speak()).toEqual({ pieces: 2, model: "main" });
  expect(asked).toEqual(["main"]);
});

it("no answers left today: the second voice speaks, and the first is not asked again for a while", async () => {
  vi.useFakeTimers();
  answer = async function* (model) {
    if (model === "main") throw new ApiError({ status: 429, message: "quota" });
    yield chunk;
  };
  expect(await speak()).toEqual({ pieces: 1, model: "backup" });
  expect(await speak()).toEqual({ pieces: 1, model: "backup" });
  expect(asked).toEqual(["main", "backup", "backup"]);
  vi.advanceTimersByTime(16 * 60 * 1000);
  await speak();
  expect(asked.slice(3)).toEqual(["main", "backup"]);
});

it("a voice that breaks in the middle is not started over", async () => {
  answer = async function* () { yield chunk; throw new Error("line"); };
  await expect(speak()).rejects.toBeDefined();
  expect(asked).toEqual(["main"]);
});
