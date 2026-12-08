"use client";

import { isMockQuery } from "@/features/demo/demo-mode";
import { track } from "@/features/speaking-practice/lib/analytics";
import { posthogHost, posthogKey, posthogOptions, type GrowthEvent } from "./posthog-config";

/*
 * Client side of the growth analytics. PostHog is loaded only when NEXT_PUBLIC_POSTHOG_KEY was set when the app was built; without
 * it nothing is imported, nothing is sent, and every function here does nothing. The demo (?mock=1) sends nothing either.
 * Never throws: analytics must not touch what a student is doing.
 */

type PostHog = (typeof import("posthog-js"))["default"];
let loading: Promise<PostHog | null> | null = null;

function demo(): boolean {
  return typeof window !== "undefined" && isMockQuery(Object.fromEntries(new URLSearchParams(window.location.search)));
}

/** PostHog, started once; null when it is off. */
export function loadPostHog(): Promise<PostHog | null> {
  const key = posthogKey(process.env.NEXT_PUBLIC_POSTHOG_KEY);
  if (!key || typeof window === "undefined" || demo()) return Promise.resolve(null);
  loading ??= import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(key, posthogOptions(posthogHost(process.env.NEXT_PUBLIC_POSTHOG_HOST)));
      return posthog;
    })
    .catch(() => null);
  return loading;
}

/** One of the named events, with small flat properties (never a transcript, an email or a name). */
export function growthEvent(name: GrowthEvent, properties: Record<string, string | number | boolean | null> = {}): void {
  void loadPostHog().then((posthog) => posthog?.capture(name, properties)).catch(() => undefined);
  // The two the owner reads on the admin pages also go to our own table.
  if (name === "invite_copied" || name === "feedback_sent") track(name, { properties });
}

/** After sign-up or sign-in: the person is the account id (never the email) from now on. */
export function identifyAccount(userId: string): void {
  void loadPostHog().then((posthog) => posthog?.identify(userId)).catch(() => undefined);
}

/** Remember where the visitor came from on every event (share link, invite code), next to the UTM tags PostHog reads itself. */
export function registerSource(properties: Record<string, string>): void {
  void loadPostHog().then((posthog) => posthog?.register(properties)).catch(() => undefined);
}
