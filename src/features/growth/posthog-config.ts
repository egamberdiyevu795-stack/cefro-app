/**
 * PostHog: product analytics with session replay. OFF until NEXT_PUBLIC_POSTHOG_KEY is set (a public key by design: it ships in
 * the page). Pure, so the privacy rules are tested: every input is masked in replays, nothing is captured automatically (no
 * click text, no form values), and no profile is made for a visitor who never signs in.
 */
export const DEFAULT_POSTHOG_HOST = "https://eu.i.posthog.com";

/*
 * The two values are passed in, never read from `process.env` here: Next.js puts NEXT_PUBLIC_ values into the browser code only
 * where the code names them literally (`process.env.NEXT_PUBLIC_POSTHOG_KEY`), so the caller does that.
 */
export function posthogKey(value: string | undefined): string | null {
  const key = value?.trim();
  return key ? key : null;
}

export function posthogHost(value: string | undefined): string {
  const host = value?.trim().replace(/\/+$/, "");
  return host && /^https:\/\/[a-z0-9.-]+$/i.test(host) ? host : DEFAULT_POSTHOG_HOST;
}

/** The options for `posthog.init`. */
export function posthogOptions(host: string) {
  return {
    api_host: host,
    // Pageviews on every navigation of the single-page app; UTM tags are read from the address by PostHog itself.
    capture_pageview: "history_change" as const,
    capture_pageleave: true,
    // Only the events this app names (lib/growth events): never click text or form values.
    autocapture: false,
    // A person profile only once the student has an account (identify).
    person_profiles: "identified_only" as const,
    disable_session_recording: false,
    session_recording: {
      // Every input, textarea and select is masked in the recording, whatever its type.
      maskAllInputs: true,
      // Anything marked in the page is also hidden from replays (for example a password field label).
      blockSelector: "[data-ph-block]",
    },
  };
}

/** The events that are sent. */
export const GROWTH_EVENTS = [
  "sign_up",
  "lesson_started",
  "lesson_finished",
  "first_scored_answer",
  "mock_finished",
  "invite_copied",
  "feedback_sent",
] as const;
export type GrowthEvent = (typeof GROWTH_EVENTS)[number];
