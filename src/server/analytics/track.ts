import "server-only";
import type { AnalyticsEventName, EventProperties } from "@/domain/analytics/events";
import { getPostHogServer } from "@/server/posthog-server";
import { getDb } from "@/server/db/client";
import { analyticsEvents } from "@/server/db/schema";
import { newId, nowIso } from "@/server/ids";
import { logger } from "@/server/logging/logger";

export interface TrackEventInput {
  name: AnalyticsEventName;
  source: "client" | "server";
  userId?: string | null;
  /** Must already be verified as belonging to `userId` (see sessions/session-service.ts). */
  sessionId?: string | null;
  taskId?: string | null;
  attemptId?: string | null;
  properties?: EventProperties;
  occurredAt?: string;
}

/**
 * Record analytics events. Analytics must never break the product, so
 * failures are logged and swallowed.
 *
 * Events go to the `analytics_events` table for now; forwarding to a
 * hosted analytics tool later only requires changing this function.
 */
export async function trackEvents(events: TrackEventInput[]): Promise<void> {
  if (events.length === 0) return;
  try {
    const db = await getDb();
    await db
      .insert(analyticsEvents)
      .values(
        events.map((event) => ({
          id: newId(),
          name: event.name,
          source: event.source,
          userId: event.userId ?? null,
          sessionId: event.sessionId ?? null,
          taskId: event.taskId ?? null,
          attemptId: event.attemptId ?? null,
          properties: event.properties ?? null,
          occurredAt: event.occurredAt ?? nowIso(),
        })),
      )
      .run();
  } catch (error) {
    logger.error("Failed to record analytics events", { error, names: events.map((e) => e.name) });
  }
}

/** The server events that are outcomes (not "started" steps or the owner's own review labels): these also go to PostHog. */
const POSTHOG_SERVER_EVENTS: ReadonlySet<AnalyticsEventName> = new Set([
  "recording_submitted",
  "speech_guard_blocked",
  "transcription_completed",
  "transcription_failed",
  "evaluation_completed",
  "evaluation_failed",
  "retry_completed",
]);

export async function trackServerEvent(event: Omit<TrackEventInput, "source">): Promise<void> {
  await trackEvents([{ ...event, source: "server" }]);
  await sendToPostHog(event);
}

/**
 * Send a product event straight to PostHog (no analytics_events row), attributed to the signed-in user's own id.
 * Never throws or stalls the work.
 */
export async function capturePostHogEvent(userId: string, event: string, properties: EventProperties = {}): Promise<void> {
  try {
    const posthog = getPostHogServer();
    if (!posthog) return;
    posthog.capture({ distinctId: userId, event, properties });
    await Promise.race([posthog.flush().catch(() => {}), new Promise<void>((resolve) => setTimeout(resolve, 300))]); // never stall for analytics
  } catch {
    // Analytics is best effort.
  }
}

/**
 * Forward an outcome event to PostHog. The distinct id is the user's own id, which is also what the browser identifies an
 * account as. Without a user there is nobody to attribute it to, so nothing is sent. Never throws or stalls the work.
 */
async function sendToPostHog(event: Omit<TrackEventInput, "source">): Promise<void> {
  if (!event.userId || !POSTHOG_SERVER_EVENTS.has(event.name)) return;
  try {
    const posthog = getPostHogServer();
    if (!posthog) return;
    posthog.capture({
      distinctId: event.userId,
      event: event.name,
      properties: { ...event.properties, taskId: event.taskId ?? null, attemptId: event.attemptId ?? null },
    });
    // Never hold a request or a scoring run for analytics: wait at most 300 ms for delivery (it was up to 2 s per event, and a
    // scoring run sends several events, so results came back seconds later). flushAt: 1 has already started the send.
    await Promise.race([posthog.flush().catch(() => {}), new Promise<void>((resolve) => setTimeout(resolve, 300))]);
  } catch {
    // Analytics is best effort.
  }
}
