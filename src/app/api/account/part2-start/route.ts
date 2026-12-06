import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { findCurrentUserId, getCurrentUserId } from "@/server/identity/current-user";
import { readPart2Start, savePart2Details, savePart2Extras, savePart2Review } from "@/server/lesson-flow/part2-start";

/**
 * `GET`: the caller's own saved START details and extras (grade, hours, university), nothing else, for the practice sheet
 * of a shortcut on the result page (the lesson page reads them on the server). A visitor with no identity gets none.
 */
export const GET = withErrorHandling(async () => {
  const userId = await findCurrentUserId();
  const saved = userId ? await readPart2Start(userId) : null;
  return Response.json({ details: saved?.details ?? null, extras: saved?.extras ?? {} }, { headers: { "Cache-Control": "no-store" } });
});

/**
 * The caller's lesson 2 data. `PUT { "details": { exam, year, age, place, people } }` saves their five details for every
 * later lesson; `PUT { "extras": { grade?, hours?, university? } }` saves the details of lessons 3 and 4;
 * `PUT { "review": true | false, "chunk"?: "start" | "middle" | "end" }` marks (or clears) a part for extra review. Always the caller's own
 * user (signed-in account or this browser's anonymous identity), never an id from the request.
 */
export const PUT = withErrorHandling(async (request: Request) => {
  const body = (await request.json().catch(() => null)) as { details?: unknown; extras?: unknown; review?: unknown; chunk?: unknown } | null;
  if (!body || typeof body !== "object") throw new HttpError(400, "invalid_body", "Saqlanadigan narsa yo’q.");
  const userId = await getCurrentUserId();
  if (body.details !== undefined) await savePart2Details(userId, body.details);
  else if (body.extras !== undefined) await savePart2Extras(userId, body.extras);
  else if (typeof body.review === "boolean") {
    const chunk = body.chunk === undefined ? "start" : body.chunk;
    if (chunk !== "start" && chunk !== "middle" && chunk !== "end") throw new HttpError(400, "invalid_body", "Noma’lum qism.");
    await savePart2Review(userId, body.review, chunk);
  }
  else throw new HttpError(400, "invalid_body", "Saqlanadigan narsa yo’q.");
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
