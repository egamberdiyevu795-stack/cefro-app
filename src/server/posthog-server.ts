import "server-only";
import { PostHog } from "posthog-node";

let posthogServer: PostHog | null = null;

/**
 * The server-side PostHog client, created on first use. Returns null when PostHog is not configured, so a missing
 * token never breaks the app. Route handlers are short-lived, so it sends right away instead of batching.
 */
export function getPostHogServer(): PostHog | null {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  if (!token) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
      );
    }
    return null;
  }
  posthogServer ??= new PostHog(token, {
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || undefined,
    flushAt: 1,
    flushInterval: 0,
    requestTimeout: 2000,
    fetchRetryCount: 0,
    // AI Observability keeps cost, tokens, latency and errors only: students' speech, transcripts and the model's answers
    // never leave for PostHog ($ai_input / $ai_output_choices are left out of SDK-captured LLM events).
    privacyMode: true,
    // Uncaught exceptions and unhandled promise rejections, on the Node.js runtime only
    enableExceptionAutocapture: process.env.NEXT_RUNTIME === "nodejs",
  });
  return posthogServer;
}
