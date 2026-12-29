import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GeminiVoiceModel } from "@/server/voice-chat/voice";
import { wav } from "./wav";

/** One coaching line in several of Google's ready voices, for Umid to choose from. */
const apiKey = process.env.GEMINI_API_KEY ?? "";
const VOICES = ["Puck", "Fenrir", "Achird", "Sadachbia", "Zubenelgenubi", "Algenib", "Sulafat"];
const LINE =
  "Malades! Ingliz tilingiz yaxshi ekan, bitta-ikkita narsa qolgan. Bilasizmi, <short pause> har partning o‘z darajasi bor. Endi sizga bitta layfhak aytaman: maksimal ball olmoqchi bo‘lsangiz, part so‘ragan darajadan balandroq gapiring. <chuckle> Masalan, hikoyangizga mana bu gapni qo‘shing: Had it not been for my father’s advice, I would never have finished school. Qani, o‘zingiz bir aytib ko‘ring-chi?";

describe.skipIf(!apiKey)("Cefro's voices", () => {
  it("says the same line in each", async () => {
    mkdirSync("eval-reports", { recursive: true });
    for (const voice of VOICES) {
      const model = new GeminiVoiceModel({ apiKey, replyModel: "gemini-3.8-flash", speechModel: "gemini-3.8-flash-lite-tts", backupSpeechModel: "gemini-3.8-flash-tts", voice });
      const sound: Buffer[] = [];
      for await (const piece of model.speak(LINE)) sound.push(piece);
      writeFileSync(`eval-reports/voice-${voice}.wav`, wav(Buffer.concat(sound)));
      expect(sound.length).toBeGreaterThan(0);
      await new Promise((r) => setTimeout(r, 6_500)); // Google: 10 spoken texts a minute
    }
    writeFileSync("eval-reports/voices.md", `# Voices\n${VOICES.join(", ")}\n\n${LINE}`);
  }, 600_000);
});
