/**
 * The growth events the app names. PostHog itself is started once in src/instrumentation-client.ts
 * (NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN, the same-origin /ingest proxy); src/features/growth/events.ts sends these on it.
 */
export const GROWTH_EVENTS = [
  "sign_up",
  "lesson_started",
  "lesson_finished",
  "first_scored_answer",
  "mock_started",
  "mock_finished",
  "invite_copied",
  "feedback_sent",
  // The welcome screen after sign-up (12 Dec): seen, "Boshlash" tapped, "Keyinroq" tapped.
  "welcome_shown",
  "welcome_started",
  "welcome_later",
  // 29 Dec. exam_range_picked: the start page's one question (range). register_later: "Keyinroq" on the sign-up page.
  "exam_range_picked",
  "register_later",
  // Each lesson screen a student reaches (13 Dec): which screen of a lesson students quit on (PostHog showed lesson 2 losing
  // half its students, with no way to see where). Properties: step, screen (its id), n (its place, from 0).
  "lesson_screen",
  // The day's goal of 3 finished lessons reached (DailyGoal.tsx, 13 Dec). Properties: lessons, step.
  "daily_goal_reached",
  // The daily plan (27 Dec). day_completed: a day's last lesson finished (DayEnd.tsx; part, day). day_plan_swiped: the part
  // cards on Darslar swiped, once a visit (to_part). day_plan_start_tapped: a day's start button (part, day, from: home |
  // darslar). day_plan_order_changed: "Tartib" saved another first part (from_part, to_part).
  "day_completed",
  "day_plan_swiped",
  "day_plan_start_tapped",
  "day_plan_order_changed",
  // The day's end, second step (29 Dec, Duolingo's "I'm committed"): the student tapped "Ertaga albatta qilaman" (part, day).
  "day_committed",
] as const;
export type GrowthEvent = (typeof GROWTH_EVENTS)[number];
