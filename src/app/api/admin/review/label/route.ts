import { z } from "zod";
import { LESSON_FLOWS } from "@/content/lesson-flow";
import { labelProperties, parseLabelInput } from "@/features/review/model";
import { requireAdmin } from "@/server/access/admin";
import { trackServerEvent } from "@/server/analytics/track";
import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { findReviewAttempt } from "@/server/review/attempt";

const STEPS = new Set(LESSON_FLOWS.map((f) => f.step));
const body = z.object({ attemptId: z.string().uuid(), label: z.unknown() });

/**
 * `POST { attemptId, label }`: the owner's verdict on one part of a stored mock, saved as a `review_label` analytics event
 * (no migration). The latest label of an attempt wins. Owner only; 404 for anyone else.
 */
export const POST = withErrorHandling(async (request: Request) => {
  const admin = await requireAdmin("owner");
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw new HttpError(400, "invalid_body", "Noto’g’ri qiymat.");
  const label = parseLabelInput(parsed.data.label, STEPS);
  if (!label) throw new HttpError(400, "invalid_label", "Noto’g’ri belgi.");
  const target = await findReviewAttempt(parsed.data.attemptId);
  if (!target) throw new HttpError(404, "not_found", "Topilmadi.");
  await trackServerEvent({ name: "review_label", userId: admin.userId, taskId: target.taskId, attemptId: target.attemptId, properties: labelProperties(target.part, label) });
  return Response.json({ saved: true, at: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
});
