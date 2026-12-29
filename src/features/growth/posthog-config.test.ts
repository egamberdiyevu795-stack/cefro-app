import { describe, expect, it } from "vitest";
import { buildSecurityHeaders } from "@/security-headers";
import { GROWTH_EVENTS } from "./posthog-config";

describe("growth analytics", () => {
  it("names exactly the events the owner asked for", () => {
    expect([...GROWTH_EVENTS].sort()).toEqual(["daily_goal_reached", "day_committed", "day_completed", "day_plan_order_changed", "day_plan_start_tapped", "day_plan_swiped", "exam_range_picked", "feedback_sent", "first_scored_answer", "invite_copied", "lesson_finished", "lesson_screen", "lesson_started", "mock_finished", "mock_started", "register_later", "sign_up", "welcome_later", "welcome_shown", "welcome_started"]);
  });

  it("sends PostHog through the same-origin proxy: no third-party host in the content security policy, a blob: worker for replay", () => {
    const csp = buildSecurityHeaders({ NODE_ENV: "production" }).find((h) => h.key === "Content-Security-Policy")!.value;
    expect(csp).not.toMatch(/posthog\.com/);
    expect(csp).toContain("worker-src 'self' blob:");
  });
});
