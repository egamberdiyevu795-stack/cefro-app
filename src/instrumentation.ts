/**
 * Runs once per server start: logs any provider or sign-in configuration problem (variable names only). It never
 * throws: a throwing hook makes every route return 500. Enforcement is per route (see server/config/boot-check.ts).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // `next build` collects page data in production mode with no runtime secrets: not a deploy-time check.
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { checkProvidersAtBoot } = await import("@/server/config/boot-check");
  checkProvidersAtBoot();

  // PostHog Logs: one start-up line, and a bounded flush on shutdown (nothing waits on delivery while serving).
  const { postHogLog, flushPostHogLogsOnShutdown } = await import("@/server/posthog-logs");
  postHogLog("info", "Server started", { nodeEnv: process.env.NODE_ENV ?? "unknown" });
  flushPostHogLogsOnShutdown();
}

/**
 * Next.js calls this when a Server Component, route handler or server action throws: the one place server errors
 * reach PostHog. It never throws or stalls the request: a failed send is dropped.
 */
export async function onRequestError(
  error: unknown,
  request: { method: string; headers?: Record<string, string | string[] | undefined> },
  context: { routePath: string; routeType: string },
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { getPostHogServer } = await import("@/server/posthog-server");
    const posthog = getPostHogServer();
    if (!posthog) return;
    // The browser's posthog-js sends who the person is and which session this is on every request to this app
    // (`tracing_headers`). Client-controlled, so used only to attribute the error, never for access decisions.
    const header = (name: string) => {
      const value = request.headers?.[name];
      return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
    };
    const distinctId = header("x-posthog-distinct-id");
    const sessionId = header("x-posthog-session-id");
    // The route template (not the URL) keeps ids and query strings out of the event.
    posthog.captureException(error, {
      distinctId,
      properties: {
        ...(sessionId ? { $session_id: sessionId } : {}),
        route_path: context.routePath,
        route_type: context.routeType,
        request_method: request.method,
      },
    });
    await posthog.flush().catch(() => {});
  } catch {
    // Error reporting must never fail the request.
  }
}
