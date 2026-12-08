import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, buildSecurityHeaders } from "@/security-headers";
import { GROWTH_EVENTS, posthogHost, posthogKey, posthogOptions } from "./posthog-config";

describe("PostHog is off until a key is set", () => {
  it("has no key by default, and ignores a blank one", () => {
    expect(posthogKey(undefined)).toBeNull();
    expect(posthogKey("  ")).toBeNull();
    expect(posthogKey(" phc_abc ")).toBe("phc_abc");
  });

  it("only accepts an https host, else the EU default", () => {
    expect(posthogHost(undefined)).toBe("https://eu.i.posthog.com");
    expect(posthogHost("http://evil.example")).toBe("https://eu.i.posthog.com");
    expect(posthogHost("https://us.i.posthog.com/")).toBe("https://us.i.posthog.com");
  });
});

describe("privacy options", () => {
  const options = posthogOptions("https://eu.i.posthog.com");
  it("masks every input in session replay", () => {
    expect(options.session_recording.maskAllInputs).toBe(true);
    expect(options.disable_session_recording).toBe(false);
  });
  it("captures nothing automatically and makes no profile for anonymous visitors", () => {
    expect(options.autocapture).toBe(false);
    expect(options.person_profiles).toBe("identified_only");
  });
  it("names exactly the events the owner asked for", () => {
    expect([...GROWTH_EVENTS].sort()).toEqual(["feedback_sent", "first_scored_answer", "invite_copied", "lesson_finished", "lesson_started", "mock_finished", "sign_up"]);
  });
});

describe("the content security policy", () => {
  it("allows PostHog only while it is on", () => {
    expect(buildContentSecurityPolicy(false)).not.toMatch(/posthog/);
    expect(buildSecurityHeaders({ NODE_ENV: "production" }).find((h) => h.key === "Content-Security-Policy")!.value).not.toMatch(/posthog/);
    const on = buildSecurityHeaders({ NODE_ENV: "production", NEXT_PUBLIC_POSTHOG_KEY: "phc_abc" }).find((h) => h.key === "Content-Security-Policy")!.value;
    expect(on).toContain("connect-src 'self' https://eu.i.posthog.com https://eu-assets.i.posthog.com");
    expect(on).toContain("script-src 'self' 'unsafe-inline' https://eu.i.posthog.com https://eu-assets.i.posthog.com");
    expect(on).toContain("worker-src 'self' blob:");
  });
});
