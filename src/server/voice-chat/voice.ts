import "server-only";
import { GoogleGenAI, ThinkingLevel, Modality } from "@google/genai";
import { aiCallParams, createGeminiClient } from "@/server/ai-observability";
import { getEnv } from "@/server/config/env";
import { HttpError, ProviderError } from "@/server/errors";
import { mapGeminiError } from "@/server/evaluation/gemini-evaluation-model";
import { VOICE_RATE, type VoiceTurn } from "@/domain/voice-chat";
import { REPLY_SCHEMA, SYSTEM_PROMPT, VOICE_STYLE, contextText } from "./prompt";

export interface VoiceUsage {
  provider: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
}
export interface VoiceReply {
  heard: string;
  /** Null: nobody spoke. */
  say: string | null;
  usage: VoiceUsage;
}

/** Hears a turn and answers it; speaks a text. The two steps are apart so the words show even when the sound fails. */
export interface VoiceModel {
  reply(turn: { audio: Buffer; mimeType: string; question: string | null; turns: readonly VoiceTurn[]; signal?: AbortSignal }): Promise<VoiceReply>;
  /** Raw 16-bit mono sound at 24 kHz, as it is made. Returns what it cost. */
  speak(text: string, signal?: AbortSignal): AsyncGenerator<Buffer, VoiceUsage>;
}

const REPLY_TIMEOUT_MS = 25_000;
const SPEAK_TIMEOUT_MS = 45_000;

export class GeminiVoiceModel implements VoiceModel {
  constructor(private readonly options: { apiKey: string; replyModel: string; speechModel: string; voice: string }) {}

  async reply({ audio, mimeType, question, turns, signal }: Parameters<VoiceModel["reply"]>[0]): Promise<VoiceReply> {
    const { apiKey, replyModel } = this.options;
    const client = createGeminiClient({ apiKey, httpOptions: { timeout: REPLY_TIMEOUT_MS, retryOptions: { attempts: 2 } } });
    let response;
    try {
      response = await client.models.generateContent({
        model: replyModel,
        contents: [{ role: "user", parts: [{ text: contextText(question, turns) }, { inlineData: { mimeType, data: audio.toString("base64") } }] }],
        config: {
          systemInstruction: SYSTEM_PROMPT,
          temperature: 1,
          maxOutputTokens: 2_000,
          responseMimeType: "application/json",
          responseJsonSchema: REPLY_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          abortSignal: signal,
        },
        ...aiCallParams("voice_reply"),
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
      heard,
      say: parsed.speech === true && heard && say ? say : null,
      usage: {
        provider: "gemini",
        model: response.modelVersion ?? replyModel,
        inputTokens: usage?.promptTokenCount ?? null,
        outputTokens: usage ? (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0) : null,
      },
    };
  }

  async *speak(text: string, signal?: AbortSignal): AsyncGenerator<Buffer, VoiceUsage> {
    const { apiKey, speechModel, voice } = this.options;
    const client = new GoogleGenAI({ apiKey, httpOptions: { timeout: SPEAK_TIMEOUT_MS } });
    let usage;
    try {
      const stream = await client.models.generateContentStream({
        model: speechModel,
        contents: [{ role: "user", parts: [{ text, speechMetadata: { style: VOICE_STYLE } }] }],
        config: { responseModalities: [Modality.AUDIO], speechConfig: { voiceConfig: { voice } }, abortSignal: signal },
      });
      for await (const chunk of stream) {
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
  async reply({ audio, turns }: Parameters<VoiceModel["reply"]>[0]): Promise<VoiceReply> {
    const usage = { provider: "mock", model: "mock-voice", inputTokens: 0, outputTokens: 0 };
    if (audio.byteLength < 100) return { heard: "", say: null, usage };
    return { heard: `My friend gave me advice number ${turns.length + 1}`, say: `<laugh> Sinov javobi ${turns.length + 1}. Bu haqiqiy AI emas!`, usage };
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
  return new GeminiVoiceModel({ apiKey: env.GEMINI_API_KEY, replyModel: env.VOICE_REPLY_MODEL, speechModel: env.VOICE_SPEECH_MODEL, voice: env.VOICE_NAME });
}
