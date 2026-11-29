import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { getCurrentUserId } from "@/server/identity/current-user";
import { savePart2Details, savePart2Review } from "@/server/lesson-flow/part2-start";

/**
 * The caller's lesson 2 data. `PUT { "details": { exam, year, age, place, people } }` saves their five details for every
 * later lesson; `PUT { "review": true | false }` marks (or clears) the START for extra review. Always the caller's own
 * user (signed-in account or this browser's anonymous identity), never an id from the request.
 */
export const PUT = withErrorHandling(async (request: Request) => {
  const body = (await request.json().catch(() => null)) as { details?: unknown; review?: unknown } | null;
  if (!body || typeof body !== "object") throw new HttpError(400, "invalid_body", "Nothing to save.");
  const userId = await getCurrentUserId();
  if (body.details !== undefined) await savePart2Details(userId, body.details);
  else if (typeof body.review === "boolean") await savePart2Review(userId, body.review);
  else throw new HttpError(400, "invalid_body", "Nothing to save.");
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
