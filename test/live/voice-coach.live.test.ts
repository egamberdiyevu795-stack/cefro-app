import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { describe, it, vi } from "vitest";
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => new Map() }));
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { KNOWLEDGE } from "@/server/voice-chat/prompt";
const apiKey = process.env.GEMINI_API_KEY ?? "";
const TASK = `You are now WRITING, not talking: you rewrite one of the app's written lessons so it is shorter. Below is the lesson's code; the texts in it are what the student reads on a phone, screen by screen.
- Write in your own spoken Uzbek: natural, warm, lively, "siz", light humour at most twice in a lesson, no sound tags. Not bookish, not translated.
- Cut the text the student READS to about half. Remove: greetings, praise of the lesson, announcements of what comes next, anything said twice, anything that does not raise the score. A message is at most 2 short sentences.
- Do NOT change: English sentences, score rules and numbers, names, which option is correct, what is taught, the order. Add no new facts. Join screens when it helps, but keep every task the student does.
- Every wrong and right answer still gets one short reply.
- Uzbek letters: o‘ and g‘ with ‘, tutuq belgisi ’. No emoji.
Output plain text only: "Ekran 1", then each line as it appears, options as "( ) …" with the reply after "→", the button last as "[ … ]".`;
describe.skipIf(!apiKey)("shorten", () => {
  it("two lessons", async () => {
    mkdirSync("eval-reports", { recursive: true });
    const ai = new GoogleGenAI({ apiKey });
    const out: string[] = [];
    for (const f of ["part1-1-lesson-1", "part1-2-lesson-1"]) {
      const t = performance.now();
      const r = await ai.models.generateContent({ model: "gemini-3.8-flash", contents: `${TASK}\n\n${readFileSync(`src/content/lesson-flow/${f}.ts`, "utf8")}`, config: { systemInstruction: KNOWLEDGE, temperature: 0.8, thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } } });
      const u = r.usageMetadata;
      out.push(`## ${f}: ${((performance.now() - t) / 1000).toFixed(0)} s, in ${u?.promptTokenCount}, out ${u?.candidatesTokenCount}, thinking ${u?.thoughtsTokenCount}`, r.text ?? "", "");
    }
    writeFileSync("eval-reports/short.md", out.join("\n"));
  }, 600_000);
});
