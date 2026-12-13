/** Only what this needs from the PostHog instance (the `loaded` callback hands over its interface type). */
type PostHogLike = {
  get_property(name: string): unknown;
  identify(id: string, props?: Record<string, unknown>): void;
  opt_out_capturing(): void;
  has_opted_out_capturing(): boolean;
};

/*
 * Counting real students only (owner, 12–13 Dec).
 *
 * 1. People, not browsers. PostHog identifies a student when they sign in on a browser (AuthForm, Telegram sign-in). A
 *    browser already signed in some other way (the one-tap reminder link, a session from before identify existed) stayed
 *    "anonymous", so one student counted as several visitors. Now it is identified as the account.
 * 2. No staff or test traffic. The owner, managers and test accounts (@example.com) are switched off in PostHog on that
 *    browser (opt_out_capturing, kept until PostHog's cookie is cleared), so nobody has to set up or remember PostHog's
 *    "filter test accounts" toggle. Owner: "manual work yoqmaydi".
 *
 * Once per tab session: ask the server who is signed in here (/api/account/analytics-id). Visitors without an account cost
 * one small request per session. Never throws: analytics must not touch what a student is doing.
 */
const ASKED = "cefro_ph_identify_asked";

export function identifyOnLoad(posthog: PostHogLike): void {
  try {
    if (typeof window === "undefined" || posthog.has_opted_out_capturing()) return;
    if (window.sessionStorage.getItem(ASKED)) return;
    window.sessionStorage.setItem(ASKED, "1");
  } catch {
    return; // no sessionStorage (private mode in some old browsers): skip rather than ask on every page
  }
  void fetch("/api/account/analytics-id", { credentials: "same-origin", cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((body: { userId?: unknown; internal?: unknown } | null) => {
      if (typeof body?.userId !== "string" || !body.userId) return;
      if (body.internal === true) {
        posthog.opt_out_capturing();
        return;
      }
      if (posthog.get_property("$user_state") !== "identified") posthog.identify(body.userId, { internal: false });
    })
    .catch(() => undefined);
}

/** Right after a sign-in on this browser: check again on the next page, so a staff account is switched off at once. */
export function recheckIdentityNextPage(): void {
  try {
    window.sessionStorage.removeItem(ASKED);
  } catch {
    // no sessionStorage: nothing to reset
  }
}
