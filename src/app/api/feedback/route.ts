import { parseFeedback } from "@/domain/growth/feedback";
import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { findCurrentUserId } from "@/server/identity/current-user";
import { saveFeedback } from "@/server/growth/feedback";
import { FixedWindowLimiter } from "@/server/limits/fixed-window";

const limiter = new FixedWindowLimiter(10, 60 * 60 * 1000);

/**
 * `POST { kind: "part2_lessons" | "full_mock", rating: 0–10, comment? }`: the caller's own feedback, once per kind (a second one
 * is kept out and answered with `saved: false`). Signed-in accounts only; the user id never comes from the body.
 */
export const POST = withErrorHandling(async (request: Request) => {
  const userId = await findCurrentUserId();
  if (!userId) throw new HttpError(401, "account_required", "Hisob kerak.");
  const verdict = limiter.hit(userId);
  if (!verdict.allowed) throw new HttpError(429, "rate_limited", "Juda ko’p so’rov.", verdict.retryAfterSeconds);
  const parsed = parseFeedback(await request.json().catch(() => null));
  if ("problem" in parsed) throw new HttpError(400, "invalid_feedback", parsed.problem);
  const saved = await saveFeedback(userId, parsed);
  return Response.json({ saved }, { headers: { "Cache-Control": "no-store" } });
});
