import "server-only";
import { FinishReason, ThinkingLevel } from "@google/genai";
import { aiCallParams, createGeminiClient, type GeminiClient } from "@/server/ai-observability";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { getEnv } from "@/server/config/env";
import { ProviderError } from "@/server/errors";
import { mapGeminiError } from "@/server/evaluation/gemini-evaluation-model";
import { toGeminiJsonSchema } from "@/server/evaluation/gemini-json-schema";
import { quickWinOutputSchema } from "./parse";

/** What one quick-wins call returned: the raw text (validated by parse.ts) and what it cost. */
export interface QuickWinModelOutput {
  output: string;
  provider: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
}

export interface QuickWinModel {
  readonly provider: string;
  readonly model: string;
  detect(prompt: { system: string; user: string }, part: ExamPartId): Promise<QuickWinModelOutput>;
}

const REFUSALS = new Set<string>([FinishReason.SAFETY, FinishReason.PROHIBITED_CONTENT, FinishReason.BLOCKLIST, FinishReason.SPII]);

/** Gemini, text only, low thinking, JSON out (docs/quick-wins.md, "Detection"). One call, no regeneration. */
export class GeminiQuickWinModel implements QuickWinModel {
  readonly provider = "gemini";
  private readonly client: GeminiClient;
  constructor(private readonly options: { apiKey: string; model: string; timeoutMs: number; maxTokens?: number; fetch?: typeof fetch }) {
    this.client = createGeminiClient({ apiKey: options.apiKey, httpOptions: { timeout: options.timeoutMs, retryOptions: { attempts: 1 }, ...(options.fetch ? { fetch: options.fetch } : {}) } });
  }
  get model(): string {
    return this.options.model;
  }

  async detect(prompt: { system: string; user: string }, part: ExamPartId): Promise<QuickWinModelOutput> {
    let response;
    try {
      response = await this.client.models.generateContent({
        model: this.options.model,
        contents: prompt.user,
        config: {
          systemInstruction: prompt.system,
          maxOutputTokens: this.options.maxTokens ?? 4_000,
          temperature: 0,
          responseMimeType: "application/json",
          responseJsonSchema: toGeminiJsonSchema(quickWinOutputSchema(part)),
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
        ...aiCallParams("quick_wins"),
      });
    } catch (error) {
      throw mapGeminiError(error, this.options.apiKey);
    }
    if (response.promptFeedback?.blockReason) throw new ProviderError("evaluation_refused", `Gemini blocked the request (${response.promptFeedback.blockReason})`);
    const candidate = response.candidates?.[0];
    if (!candidate) throw new ProviderError("evaluation_invalid_output", "Gemini returned no candidates");
    if (candidate.finishReason && REFUSALS.has(candidate.finishReason)) throw new ProviderError("evaluation_refused", `Gemini declined to answer (${candidate.finishReason})`);
    if (candidate.finishReason === FinishReason.MAX_TOKENS) throw new ProviderError("evaluation_invalid_output", "Gemini output was truncated (MAX_TOKENS)");
    const text = (candidate.content?.parts ?? [])
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text)
      .join("")
      .trim();
    if (!text) throw new ProviderError("evaluation_invalid_output", "Gemini returned an empty response");
    const usage = response.usageMetadata;
    // Thinking tokens are billed as output.
    const outputTokens = usage?.candidatesTokenCount === undefined && usage?.thoughtsTokenCount === undefined ? null : (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0);
    return { output: text, provider: this.provider, model: response.modelVersion ?? this.options.model, inputTokens: usage?.promptTokenCount ?? null, outputTokens };
  }
}

let override: QuickWinModel | null | undefined;

/** The configured model, or null when the call is off (QUICK_WINS_DETECTION=off, no Gemini key, or the development mock). */
export function getQuickWinModel(): QuickWinModel | null {
  if (override !== undefined) return override;
  const env = getEnv();
  if (env.QUICK_WINS_DETECTION === "off" || !env.GEMINI_API_KEY || env.EVALUATION_PROVIDER === "mock") return null;
  return new GeminiQuickWinModel({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_QUICK_WINS_MODEL ?? env.GEMINI_EVALUATION_MODEL, timeoutMs: env.QUICK_WINS_TIMEOUT_MS });
}

/** undefined = use the configured model again. */
export function setQuickWinModelForTesting(model: QuickWinModel | null | undefined): void {
  override = model;
}
