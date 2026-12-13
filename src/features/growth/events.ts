"use client";

import { isMockQuery } from "@/features/demo/demo-mode";
import { track } from "@/features/speaking-practice/lib/analytics";
import { recheckIdentityNextPage } from "./identify-on-load";
import { onPostHog, postHogSoon } from "./posthog-client";
import type { GrowthEvent } from "./posthog-config";

/*
 * Client side of the growth analytics, on the app's one PostHog instance (src/instrumentation-client.ts). Without it every
 * function here does nothing. The demo (?mock=1) sends nothing either.
 * Never throws: analytics must not touch what a student is doing.
 */

function demo(): boolean {
  return typeof window !== "undefined" && isMockQuery(Object.fromEntries(new URLSearchParams(window.location.search)));
}

/** Run with the app's one PostHog instance (features/growth/posthog-client.ts), now or once it loads; never in the demo. */
function withPostHog(fn: Parameters<typeof onPostHog>[0]): void {
  if (typeof window === "undefined" || demo()) return;
  onPostHog(fn);
}

/** One of the named events, with small flat properties (never a transcript, an email or a name). */
export function growthEvent(name: GrowthEvent, properties: Record<string, string | number | boolean | null> = {}): void {
  withPostHog((posthog) => posthog.capture(name, properties));
  // The two the owner reads on the admin pages also go to our own table.
  if (name === "invite_copied" || name === "feedback_sent") track(name, { properties });
}

/** After sign-up or sign-in: the person is the account id (never the email) from now on. */
export function identifyAccount(userId: string): void {
  recheckIdentityNextPage();
  withPostHog((posthog) => posthog.identify(userId));
}

/** Remember where the visitor came from on every event (share link, invite code), next to the UTM tags PostHog reads itself. */
export function registerSource(properties: Record<string, string>): void {
  withPostHog((posthog) => posthog.register(properties));
}

/**
 * After a Telegram sign-in (bot or widget): the same as the email form does, so Telegram accounts are counted as sign-ups
 * and their lessons belong to the account. No email (a Telegram account's email is a made-up placeholder).
 */
export function telegramSignedIn(body: unknown): Promise<void> {
  const { user, newUser } = (body ?? {}) as { user?: { id?: unknown }; newUser?: unknown };
  if (typeof user?.id !== "string" || !user.id) return Promise.resolve();
  const userId = user.id;
  recheckIdentityNextPage();
  // Resolves once the event is queued (PostHog sends it with a beacon as the page leaves), or after 1 s at most.
  if (demo()) return Promise.resolve();
  // Loads PostHog now if the page has not done it yet: this event must leave before the page does.
  const sent = postHogSoon(1000)
    .then((posthog) => {
      posthog?.identify(userId);
      posthog?.capture(newUser === true ? "user_signed_up" : "user_signed_in", { method: "telegram" });
    })
    .catch(() => undefined);
  return Promise.race([sent, new Promise<void>((resolve) => window.setTimeout(resolve, 1000))]);
}
