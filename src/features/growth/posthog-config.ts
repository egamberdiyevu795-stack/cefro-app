/**
 * The growth events the app names. PostHog itself is started once in src/instrumentation-client.ts
 * (NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN, the same-origin /ingest proxy); src/features/growth/events.ts sends these on it.
 */
export const GROWTH_EVENTS = [
  "sign_up",
  "lesson_started",
  "lesson_finished",
  "first_scored_answer",
  "mock_started",
  "mock_finished",
  "invite_copied",
  "feedback_sent",
] as const;
export type GrowthEvent = (typeof GROWTH_EVENTS)[number];
