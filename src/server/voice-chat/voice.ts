import "server-only";
import { ApiError, GoogleGenAI, ThinkingLevel, Modality } from "@google/genai";
import { aiCallParams, createGeminiClient } from "@/server/ai-observability";
import { getEnv } from "@/server/config/env";
import { HttpError, ProviderError } from "@/server/errors";
import { logger } from "@/server/logging/logger";
import { mapGeminiError } from "@/server/evaluation/gemini-evaluation-model";
import { VOICE_RATE, triesIn } from "@/domain/voice-chat";
import { hedged } from "./hedge";
import { forgetCopy, keepKnowledge, knownCopy } from "./knowledge";
import { KNOWLEDGE, REPLY_SCHEMA, VOICE_STYLE, contextText, ownRules, systemPrompt, type TalkContext } from "./prompt";

export interface VoiceUsage {
  provider: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  cachedInputTokens?: number;
}
export interface VoiceReply {
  heard: string;
  /** Null: nobody spoke. */
  say: string | null;
  usage: VoiceUsage;
}

/** Hears a turn and answers it; speaks a text. The two steps are apart so the words show even when the sound fails. */
export interface VoiceModel {
  /** Before a talk: what it takes for the answers to be quick and cheap. Returns what that cost, null when nothing. Never throws. */
  prepare(): Promise<VoiceUsage | null>;
  /** `audio` null: the coach opens the session, nobody has spoken yet. */
  reply(turn: TalkContext & { audio: { data: Buffer; mimeType: string } | null; signal?: AbortSignal }): Promise<VoiceReply>;
  /** Raw 16-bit mono sound at 24 kHz, as it is made. Returns what it cost. */
  speak(text: string, signal?: AbortSignal): AsyncGenerator<Buffer, VoiceUsage>;
}

const REPLY_TIMEOUT_MS = 25_000;
const SPEAK_TIMEOUT_MS = 45_000;
/** Slower than nearly every good answer (2-3.5 s) and first sound (0.6 s): past this the request is probably stuck. */
const REPLY_STUCK_MS = 4_500;
const SPEAK_STUCK_MS = 2_500;
/**
 * Google counts spoken answers per day and per speech model: 100 on the account's first paid tier (seen 24 Dec). When the
 * first model has none left, the second one speaks with the same voice; the first is asked again after this long.
 */
const SPENT_FOR_MS = 15 * 60 * 1000;
let mainVoiceSpentUntil = 0;

/** Marks the cost of keeping the knowledge in ai_calls: priced like the model, and not an answer (limits.ts). */
export const KEPT = "-kept";

export class GeminiVoiceModel implements VoiceModel {
  constructor(private readonly options: { apiKey: string; replyModel: string; speechModel: string; backupSpeechModel?: string; voice: string }) {}

  async prepare(): Promise<VoiceUsage | null> {
    const { apiKey, replyModel } = this.options;
    const tokens = await keepKnowledge(new GoogleGenAI({ apiKey, httpOptions: { timeout: 10_000 } }), replyModel, KNOWLEDGE);
    return tokens > 0 ? { provider: "gemini", model: `${replyModel}${KEPT}`, inputTokens: tokens, outputTokens: 0 } : null;
  }

  async reply({ audio, signal, ...context }: Parameters<VoiceModel["reply"]>[0]): Promise<VoiceReply> {
    const { apiKey, replyModel } = this.options;
    const client = createGeminiClient({ apiKey, httpOptions: { timeout: REPLY_TIMEOUT_MS, retryOptions: { attempts: 2 } } });
    const kept = knownCopy();
    const ask = (copy: string | null) => hedged((abortSignal) => client.models.generateContent({
        model: replyModel,
        contents: [{ role: "user", parts: [{ text: copy ? `${ownRules(context)}\n${contextText(context)}` : contextText(context) }, ...(audio ? [{ inlineData: { mimeType: audio.mimeType, data: audio.data.toString("base64") } }] : [])] }],
        config: {
          ...(copy ? { cachedContent: copy } : { systemInstruction: systemPrompt(context) }),
          temperature: 1,
          maxOutputTokens: 2_000,
          responseMimeType: "application/json",
          responseJsonSchema: REPLY_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal,
        },
        ...aiCallParams("voice_reply"),
      }), REPLY_STUCK_MS, signal);
    let response;
    try {
      response = await ask(kept).catch((error: unknown) => {
        // The copy ended or was removed: the same question once more, with everything in it.
        const status = error instanceof ApiError ? error.status : 0;
        if (!kept || ![400, 403, 404].includes(status)) throw error;
        forgetCopy();
        return ask(null);
      });
    } catch (error) {
      throw mapGeminiError(error, apiKey);
    }
    const raw = (response.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("");
    let parsed: { speech?: unknown; heard?: unknown; say?: unknown };
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new ProviderError("evaluation_invalid_output", `The voice reply was not JSON (${response.candidates?.[0]?.finishReason ?? response.promptFeedback?.blockReason ?? "no candidate"})`);
    }
    const heard = typeof parsed.heard === "string" ? parsed.heard.trim() : "";
    const say = typeof parsed.say === "string" ? parsed.say.trim() : "";
    const usage = response.usageMetadata;
    return {
      heard: audio ? heard : "",
      say: say && (!audio || (parsed.speech === true && heard)) ? say : null,
      usage: {
        provider: "gemini",
        model: response.modelVersion ?? replyModel,
        inputTokens: usage?.promptTokenCount ?? null,
        outputTokens: usage ? (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0) : null,
        cachedInputTokens: usage?.cachedContentTokenCount ?? 0,
      },
    };
  }

  async *speak(text: string, signal?: AbortSignal): AsyncGenerator<Buffer, VoiceUsage> {
    const { speechModel, backupSpeechModel } = this.options;
    if (!backupSpeechModel) return yield* this.speakWith(speechModel, text, signal);
    if (Date.now() >= mainVoiceSpentUntil) {
      let started = false;
      try {
        const sound = this.speakWith(speechModel, text, signal);
        for (let next = await sound.next(); ; next = await sound.next()) {
          if (next.done) return next.value;
          started = true;
          yield next.value;
        }
      } catch (error) {
        if (started || signal?.aborted) throw error; // half an answer is not said again from the start
        if (error instanceof ProviderError && error.failureCode === "provider_rate_limited") mainVoiceSpentUntil = Date.now() + SPENT_FOR_MS;
        logger.warn("Cefro's first voice failed; the second one speaks", { error });
      }
    }
    return yield* this.speakWith(backupSpeechModel, text, signal);
  }

  private async *speakWith(speechModel: string, text: string, signal?: AbortSignal): AsyncGenerator<Buffer, VoiceUsage> {
    const { apiKey, voice } = this.options;
    const client = new GoogleGenAI({ apiKey, httpOptions: { timeout: SPEAK_TIMEOUT_MS } });
    let usage;
    try {
      const { stream, first } = await hedged(
        async (abortSignal) => {
          const stream = await client.models.generateContentStream({
            model: speechModel,
            contents: [{ role: "user", parts: [{ text, speechMetadata: { style: VOICE_STYLE } }] }],
            config: { responseModalities: [Modality.AUDIO], speechConfig: { voiceConfig: { voice } }, abortSignal },
          });
          return { stream, first: await stream.next() };
        },
        SPEAK_STUCK_MS,
        signal,
      );
      for (let next = first; !next.done; next = await stream.next()) {
        if (signal?.aborted) return { provider: "gemini", model: speechModel, inputTokens: null, outputTokens: null };
        const chunk = next.value;
        usage = chunk.usageMetadata ?? usage;
        for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
          if (part.inlineData?.data) yield Buffer.from(part.inlineData.data, "base64");
        }
      }
    } catch (error) {
      throw mapGeminiError(error, apiKey);
    }
    return { provider: "gemini", model: speechModel, inputTokens: usage?.promptTokenCount ?? null, outputTokens: usage?.candidatesTokenCount ?? null };
  }
}

/** For development and the browser tests: no AI, a short tone as the voice. */
export class MockVoiceModel implements VoiceModel {
  async prepare(): Promise<null> {
    return null;
  }
  async reply({ audio, turns, coach }: Parameters<VoiceModel["reply"]>[0]): Promise<VoiceReply> {
    const usage = { provider: "mock", model: "mock-voice", inputTokens: 0, outputTokens: 0 };
    if (!audio) return { heard: "", say: "Sinov murabbiyi: mockingizni ko‘rdim. Shu savolga yana javob bering.", usage };
    if (coach?.step === "last") return { heard: "I think people need advice because it helps", say: "Sinov: bugunga yetarli!", usage };
    if (audio.data.byteLength < 100) return { heard: "", say: null, usage };
    return { heard: `My friend gave me advice number ${triesIn(turns) + 1}`, say: `<laugh> Sinov javobi ${triesIn(turns) + 1}. Bu haqiqiy AI emas!`, usage };
  }
  async *speak(): AsyncGenerator<Buffer, VoiceUsage> {
    const piece = VOICE_RATE / 4;
    for (let part = 0; part < 10; part++) {
      const sound = Buffer.alloc(piece * 2);
      for (let i = 0; i < piece; i++) sound.writeInt16LE(Math.round(Math.sin(((part * piece + i) / VOICE_RATE) * 2 * Math.PI * 220) * 18_000), i * 2);
      yield sound;
    }
    return { provider: "mock", model: "mock-voice", inputTokens: 0, outputTokens: 0 };
  }
}

export function getVoiceModel(): VoiceModel {
  const env = getEnv();
  if (env.EVALUATION_PROVIDER === "mock") return new MockVoiceModel();
  if (!env.GEMINI_API_KEY) throw new HttpError(503, "service_not_configured", "Cefro hozir gapira olmayapti.");
  return new GeminiVoiceModel({ apiKey: env.GEMINI_API_KEY, replyModel: env.VOICE_REPLY_MODEL, speechModel: env.VOICE_SPEECH_MODEL, backupSpeechModel: env.VOICE_BACKUP_SPEECH_MODEL, voice: env.VOICE_NAME });
}
