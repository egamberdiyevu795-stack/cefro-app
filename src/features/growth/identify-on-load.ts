/** Only what this needs from the PostHog instance (the `loaded` callback hands over its interface type). */
type PostHogLike = { get_property(name: string): unknown; identify(id: string, props?: Record<string, unknown>): void };

/*
 * Counting people, not browsers (owner, 12 Dec). PostHog identifies a student at the moment they sign in on a browser
 * (AuthForm, Telegram sign-in). A browser that is already signed in some other way (the one-tap reminder link, a session
 * from before identify existed) stayed "anonymous" for PostHog, so one student counted as several visitors.
 *
 * Once per tab session, and only while PostHog sees this browser as anonymous: ask the server who is signed in here and
 * identify the browser as that account, with `internal` (admin / manager / test account) as a person property for
 * PostHog's "filter out internal and test users". Visitors without an account cost one small request per session.
 * Never throws: analytics must not touch what a student is doing.
 */
const ASKED = "cefro_ph_identify_asked";

export function identifyOnLoad(posthog: PostHogLike): void {
  try {
    if (typeof window === "undefined" || posthog.get_property("$user_state") === "identified") return;
    if (window.sessionStorage.getItem(ASKED)) return;
    window.sessionStorage.setItem(ASKED, "1");
  } catch {
    return; // no sessionStorage (private mode in some old browsers): skip rather than ask on every page
  }
  void fetch("/api/account/analytics-id", { credentials: "same-origin", cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((body: { userId?: unknown; internal?: unknown } | null) => {
      if (typeof body?.userId === "string" && body.userId) posthog.identify(body.userId, { internal: body.internal === true });
    })
    .catch(() => undefined);
}
