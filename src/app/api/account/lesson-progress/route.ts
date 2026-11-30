import { withErrorHandling } from "@/server/http";
import { getCurrentUserId } from "@/server/identity/current-user";
import { readLessonProgress, saveLessonProgress } from "@/server/lesson-flow/lesson-progress";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * The caller's lesson progress (the "Darslar" map and "continue where you left off"). `GET` → `{ done, resume }`.
 * `PUT { step, resume }` keeps where an unfinished lesson was left; `PUT { step, done: true }` marks it finished. Always
 * the caller's own user (signed-in account or this browser's anonymous identity), never an id from the request.
 */
export const GET = withErrorHandling(async () => Response.json(await readLessonProgress(await getCurrentUserId()), { headers: NO_STORE }));

export const PUT = withErrorHandling(async (request: Request) => {
  const body = await request.json().catch(() => null);
  await saveLessonProgress(await getCurrentUserId(), body);
  return new Response(null, { status: 204, headers: NO_STORE });
});
