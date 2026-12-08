import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from "@google/genai";
import { GoogleGenAI as PostHogGoogleGenAI } from "@posthog/ai/gemini";
import { getPostHogServer } from "@/server/posthog-server";

/**
 * AI Observability helpers: every model call made while one attempt is processed shares one trace (the run), grouped under
 * the practice session, and is attributed to the student (users.id, the same id the browser identifies).
 */
interface AiTrace {
  traceId: string;
  sessionId: string;
  distinctId?: string;
}

const traces = new AsyncLocalStorage<AiTrace>();

/** `$ai_session_id` accepts letters, numbers and `- _ ~ . @ ( ) ! ' : |` only. */
const safeId = (value: string) => value.replace(/[^A-Za-z0-9\-_~.@()!':|]/g, "_");

/** Run `fn` as one trace: every model call it makes (however deep) lands in the same PostHog trace. */
export function runInAiTrace<T>(seed: { attemptId: string }, fn: () => Promise<T>): Promise<T> {
  return traces.run({ traceId: randomUUID(), sessionId: safeId(seed.attemptId) }, fn);
}

/** Attach the student and the practice session once the attempt row has been read. */
export function identifyAiTrace(who: { userId: string; sessionId?: string | null }): void {
  const trace = traces.getStore();
  if (!trace) return;
  trace.distinctId = who.userId;
  if (who.sessionId) trace.sessionId = safeId(who.sessionId);
}

/** Per-call arguments of the PostHog wrappers. Empty when PostHog is not configured, so the plain SDK request is unchanged. */
export interface AiCallParams {
  posthogDistinctId?: string;
  posthogTraceId?: string;
  posthogProperties?: Record<string, unknown>;
}

export function aiCallParams(spanName: string): AiCallParams {
  if (!getPostHogServer()) return {};
  const trace = traces.getStore();
  return {
    ...(trace?.distinctId ? { posthogDistinctId: trace.distinctId } : {}),
    ...(trace ? { posthogTraceId: trace.traceId } : {}),
    posthogProperties: { $ai_span_name: spanName, ...(trace ? { $ai_session_id: trace.sessionId } : {}) },
  };
}

/** The part of the Google Gen AI client the app uses. */
export interface GeminiClient {
  models: { generateContent(params: GenerateContentParameters & AiCallParams): Promise<GenerateContentResponse> };
}

/** A Gemini client that reports each generateContent call to PostHog; the plain client when PostHog is not configured. */
export function createGeminiClient(config: ConstructorParameters<typeof GoogleGenAI>[0]): GeminiClient {
  const posthog = getPostHogServer();
  if (!posthog) return new GoogleGenAI(config);
  return new PostHogGoogleGenAI({ ...config, posthog }) as unknown as GeminiClient;
}

/**
 * Manual `$ai_generation` capture, for calls no PostHog wrapper covers (Anthropic `beta.messages.parse`, OpenAI's REST
 * transcription endpoint). Never throws or waits: the model call has already finished.
 */
export function captureAiGeneration(generation: {
  spanName: string;
  provider: string;
  model: string;
  input: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  output?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  latencyMs: number;
  httpStatus?: number;
  error?: string;
}): void {
  try {
    const posthog = getPostHogServer();
    if (!posthog) return;
    const trace = traces.getStore();
    posthog.captureAi({
      distinctId: trace?.distinctId ?? randomUUID(),
      event: "$ai_generation",
      properties: {
        ...(trace?.distinctId ? {} : { $process_person_profile: false }),
        ...(trace ? { $ai_trace_id: trace.traceId, $ai_session_id: trace.sessionId } : {}),
        $ai_span_id: randomUUID(),
        $ai_span_name: generation.spanName,
        $ai_provider: generation.provider,
        $ai_model: generation.model,
        // Content stays out, like the SDK wrappers in privacy mode (posthog-server.ts): cost, tokens and timing only.
        $ai_input: null,
        $ai_output_choices: null,
        $ai_input_tokens: generation.inputTokens ?? undefined,
        $ai_output_tokens: generation.outputTokens ?? undefined,
        $ai_latency: generation.latencyMs / 1000,
        ...(generation.httpStatus !== undefined ? { $ai_http_status: generation.httpStatus } : {}),
        ...(generation.error ? { $ai_is_error: true, $ai_error: generation.error } : {}),
      },
    });
  } catch {
    // Observability is best effort.
  }
}
