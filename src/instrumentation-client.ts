import { identifyOnLoad } from "@/features/growth/identify-on-load";
import { configurePostHog, loadPostHogNow, onPostHog, whenPageIdle } from "@/features/growth/posthog-client";

// Leave a missing token unset and the client uninitialized rather than passing an empty or placeholder key.
const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

if (token) {
  // Owner, 13 Dec: PostHog is downloaded only once the page is on screen and idle (features/growth/posthog-client.ts), never
  // before the first paint. Calls made earlier wait in its queue.
  configurePostHog((posthog) => posthog.init(token, {
    // Events go through the same-origin /ingest rewrite in next.config.ts so ad blockers do not drop them.
    api_host: "/ingest",
    // The PostHog app for the region of NEXT_PUBLIC_POSTHOG_HOST
    ui_host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.includes("eu.") ? "https://eu.posthog.com" : "https://us.posthog.com",
    defaults: "2026-08-30",
    // Captures unhandled exceptions for Error Tracking
    capture_exceptions: true,
    // Adds X-POSTHOG-DISTINCT-ID and X-POSTHOG-SESSION-ID to requests to this app's own server, so server-side errors
    // (src/instrumentation.ts) belong to the same person and session replay as the browser.
    tracing_headers: [window.location.hostname],
    debug: process.env.NODE_ENV === "development",
    // Owner, 12 Dec: Web vitals showed ~10 s first paint on students' phones. CEFRO runs no PostHog surveys, but the SDK
    // downloaded surveys.js (51 KB) on every page; on slow mobile data and old Android phones every unused byte counts.
    disable_surveys: true,
    // A browser that is signed in but still anonymous for PostHog becomes the account (features/growth/identify-on-load.ts).
    loaded: (ph) => {
      if (!/[?&]mock=1(&|$)/.test(window.location.search)) identifyOnLoad(ph);
    },
  }));
  whenPageIdle(loadPostHogNow);
  // Owner, 14 Dec: web vitals say WHEN the page showed, not WHY. One event per full page load splits the wait into the
  // network (DNS, connection) and the server (time to first byte), so the next speed fix is chosen from data.
  whenPageIdle(() => {
    const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (!nav || nav.responseStart <= 0) return;
    const ms = (n: number) => Math.max(0, Math.round(n));
    onPostHog((posthog) =>
      posthog.capture("page_timing", {
        dns_ms: ms(nav.domainLookupEnd - nav.domainLookupStart),
        connect_ms: ms(nav.connectEnd - nav.connectStart),
        ttfb_ms: ms(nav.responseStart - nav.startTime),
        server_ms: ms(nav.responseStart - nav.requestStart),
        download_ms: ms(nav.responseEnd - nav.responseStart),
        html_kb: Math.round((nav.transferSize || 0) / 1024),
        nav_type: nav.type,
        protocol: nav.nextHopProtocol,
      }),
    );
  });
} else if (process.env.NODE_ENV === "development") {
  console.warn(
    "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
  );
}
