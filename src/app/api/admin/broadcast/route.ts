import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { requireAdmin } from "@/server/access/admin";
import { broadcastAudienceSize, sendBroadcast, textProblem } from "@/server/telegram/broadcast";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const NO_STORE = { headers: { "Cache-Control": "no-store" } };

function checkedText(body: Record<string, unknown> | null): string {
  const problem = textProblem(body?.text);
  if (problem === "empty") throw new HttpError(400, "empty_text", "Write the message first.");
  if (problem === "too-long") throw new HttpError(400, "text_too_long", "The message is too long (1 500 characters at most).");
  return String(body!.text);
}

/**
 * Admin → Bot message (server/telegram/broadcast.ts). Owner only; 404 for anyone else.
 *   `POST { text, mode: "count" }`: how many students it would reach now.
 *   `POST { text, mode: "test" }`: to the owner's admin chat only.
 *   `POST { text, mode: "send" }`: one batch to the students; the page calls again while `remaining` > 0.
 */
export const POST = withErrorHandling(async (request: Request) => {
  await requireAdmin("owner");
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const text = checkedText(body);
  const mode = body?.mode;
  if (mode === "count") return Response.json({ mode, count: await broadcastAudienceSize(text) }, NO_STORE);
  if (mode === "test" || mode === "send") return Response.json(await sendBroadcast(text, mode), NO_STORE);
  throw new HttpError(400, "invalid_mode", "Unknown action.");
});
