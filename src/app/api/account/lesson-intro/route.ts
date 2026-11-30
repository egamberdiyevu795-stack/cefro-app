import { withErrorHandling } from "@/server/http";
import { getCurrentUserId } from "@/server/identity/current-user";
import { markIntroSeen } from "@/server/lesson-flow/intro-seen";

/**
 * `PUT`: the caller finished the one-time CEFRO intro, so it is not shown before their lessons again (it stays
 * reachable at /learn/intro). Always the caller's own user (signed-in account or this browser's anonymous identity),
 * never an id from the request; there is no body.
 */
export const PUT = withErrorHandling(async () => {
  await markIntroSeen(await getCurrentUserId());
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
