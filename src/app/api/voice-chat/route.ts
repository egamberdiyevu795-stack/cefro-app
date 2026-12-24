import { containerForMime, sniffAudioContainer } from "@/server/attempts/audio-format";
import { assertAiAvailable, recordAiCall } from "@/server/cost/ai-cost";
import { HttpError } from "@/server/errors";
import { isCrossSite, parseFormData, readBodyWithLimit, withErrorHandling } from "@/server/http";
import { findCurrentUserId } from "@/server/identity/current-user";
import { logger } from "@/server/logging/logger";
import { canTalkToCefro } from "@/server/voice-chat/access";
import { getVoiceModel } from "@/server/voice-chat/voice";
import { coachFor, COACH_TRIES, learnerFacts } from "@/server/voice-chat/coach";
import type { TalkContext } from "@/server/voice-chat/prompt";
import { parseTurns, triesIn, withoutTags, type VoiceEvent } from "@/domain/voice-chat";

export const maxDuration = 90;

/** Two minutes of speech at the phone's own setting is about 0.5 MB; some browsers ignore it. */
const MAX_BODY_BYTES = 4 * 1024 * 1024;

/**
 * One turn of "Cefro bilan suhbat" (multipart: audio, question?, turns?). With `mock` it is the
 * coach going over that mock of the caller's; `opening=1` instead of audio lets the coach speak first. Answers with lines of JSON (domain/voice-chat.ts):
 * his words first, then his voice as it is made. The recording is heard once and never stored. 404 for anyone who may not
 * use it yet.
 */
export const POST = withErrorHandling(async (request: Request) => {
  if (isCrossSite(request)) throw new HttpError(403, "forbidden_origin", "Not allowed.");
  const userId = await findCurrentUserId();
  if (!userId || !(await canTalkToCefro(userId))) throw new HttpError(404, "not_found", "Not found.");
  await assertAiAvailable();

  const form = await parseFormData(await readBodyWithLimit(request, MAX_BODY_BYTES), request.headers.get("content-type"));
  const mockId = form.get("mock");
  const coach = typeof mockId === "string" && mockId ? await coachFor(userId, mockId) : null;
  const opening = coach !== null && form.get("opening") === "1";
  let audio: { data: Buffer; mimeType: string } | null = null;
  if (!opening) {
    const file = form.get("audio");
    if (!(file instanceof Blob)) throw new HttpError(400, "missing_audio", "Yozuv kelmadi.");
    const data = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type.split(";")[0].trim().toLowerCase();
    const container = containerForMime(mimeType);
    if (!container || sniffAudioContainer(data) !== container) throw new HttpError(415, "unsupported_audio", "Bu audio turi mos emas.");
    audio = { data, mimeType };
  }
  const asked = form.get("question");
  const question = typeof asked === "string" && asked.trim() ? asked.trim().slice(0, 600) : null;
  const history = form.get("turns");
  const turns = parseTurns(typeof history === "string" ? history : null);

  const left = COACH_TRIES - triesIn(turns) - 1;
  const last = coach !== null && !opening && left <= 0;
  const context: TalkContext = {
    question,
    turns,
    facts: coach ? [] : await learnerFacts(userId),
    coach: coach && { brief: coach.brief, step: opening ? "opening" : last ? "last" : "try", left },
  };

  const model = getVoiceModel();
  const { signal } = request;
  const lines = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const tell = (event: VoiceEvent) => {
        if (!signal.aborted) controller.enqueue(lines.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        const reply = await model.reply({ ...context, audio, signal });
        await recordAiCall({ userId, attemptId: null, kind: "voice", ...reply.usage });
        if (reply.say === null) tell({ type: "silent" });
        else {
          tell({ type: "reply", heard: reply.heard, text: withoutTags(reply.say), ...(last ? { last } : {}) });
          let voice = false;
          try {
            const sound = model.speak(reply.say, signal);
            let next = await sound.next();
            while (!next.done) {
              voice = true;
              tell({ type: "sound", data: next.value.toString("base64") });
              next = await sound.next();
            }
            await recordAiCall({ userId, attemptId: null, kind: "voice", ...next.value });
          } catch (error) {
            if (!signal.aborted) logger.warn("Cefro's voice failed; his words were shown", { error });
          }
          tell({ type: "end", voice });
        }
      } catch (error) {
        if (!signal.aborted) logger.error("Cefro could not answer", { error });
        tell({ type: "failed" });
      } finally {
        try {
          controller.close();
        } catch {
          // The phone already left.
        }
      }
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } });
});
