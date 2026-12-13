/**
 * PostHog in the browser, loaded only after the page is on screen and the phone is idle (owner, 13 Dec: web vitals showed
 * first paint at 7-20 s on students' phones; the PostHog SDK was ~400 KB of JavaScript, 133 KB compressed, almost half of
 * every page's JavaScript, downloaded and run before the page could paint on a slow Android on mobile data).
 *
 * The rule, kept by scripts/ci/perf-budget.mjs (which fails CI otherwise): NO file in the browser bundle imports
 * "posthog-js" itself. Everything goes through `onPostHog`: the call runs at once when PostHog is ready, or waits in a short
 * queue until it is (the first tap, the sign-in event, an error), so nothing is lost by loading later. `import type` is fine.
 */
type PostHog = (typeof import("posthog-js"))["default"];

let instance: PostHog | null = null;
let started = false;
/** Calls made before PostHog loaded. Capped: with no project token PostHog never starts, and the queue must not grow forever. */
const queue: Array<(posthog: PostHog) => void> = [];
const QUEUE_LIMIT = 100;

/** Run `fn` with PostHog now if it is ready, otherwise as soon as it loads. Never throws. */
export function onPostHog(fn: (posthog: PostHog) => void): void {
  if (instance) {
    safely(fn, instance);
    return;
  }
  if (queue.length < QUEUE_LIMIT) queue.push(fn);
}

/** True when PostHog is loaded and set up (for the code that used to read `posthog.__loaded`). */
export function postHogReady(): boolean {
  return instance !== null;
}

let setup: ((posthog: PostHog) => void) | null = null;

/** Remember how to set PostHog up (src/instrumentation-client.ts: token, host, options). Nothing is downloaded yet. */
export function configurePostHog(init: (posthog: PostHog) => void): void {
  setup = init;
}

/**
 * Download the SDK now and set it up, then run the queued calls. Called when the page is idle, and earlier at a moment that
 * must not be lost (signing in, before the page leaves). Only the first call does anything; without `configurePostHog`
 * (no project token, or the demo) it does nothing.
 */
export function loadPostHogNow(): void {
  if (started || !setup || typeof window === "undefined") return;
  started = true;
  const init = setup;
  import("posthog-js")
    .then(({ default: posthog }) => {
      init(posthog);
      if (!(posthog as unknown as { __loaded?: boolean }).__loaded) {
        queue.length = 0;
        return;
      }
      instance = posthog;
      for (const fn of queue.splice(0)) safely(fn, posthog);
    })
    .catch(() => {
      queue.length = 0;
    });
}

/** PostHog, loading it now if needed; null after `timeoutMs` (or when it never starts). For calls just before the page leaves. */
export function postHogSoon(timeoutMs: number): Promise<PostHog | null> {
  if (instance) return Promise.resolve(instance);
  if (!setup || typeof window === "undefined") return Promise.resolve(null);
  loadPostHogNow();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), timeoutMs);
    onPostHog((posthog) => {
      window.clearTimeout(timer);
      resolve(posthog);
    });
  });
}

/**
 * Run `fn` once the page has fully loaded and the browser has a quiet moment (at the latest 4 s after load), so analytics
 * never competes with the page for the network or the phone's processor.
 */
export function whenPageIdle(fn: () => void): void {
  if (typeof window === "undefined") return;
  const idle = () => {
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (ric) ric(fn, { timeout: 4000 });
    else window.setTimeout(fn, 1500);
  };
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle, { once: true });
}

function safely(fn: (posthog: PostHog) => void, posthog: PostHog): void {
  try {
    fn(posthog);
  } catch {
    // Analytics must never break the page.
  }
}
