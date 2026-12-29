import { containerForMime, sniffAudioContainer } from "@/server/attempts/audio-format";
import { assertAiAvailable, recordAiCall } from "@/server/cost/ai-cost";
import { HttpError } from "@/server/errors";
import { isCrossSite, parseFormData, readBodyWithLimit, withErrorHandling } from "@/server/http";
import { findCurrentUserId } from "@/server/identity/current-user";
import { logger } from "@/server/logging/logger";
import { canTalkToCefro, noPersonalLimit } from "@/server/voice-chat/access";
import { getVoiceModel, type VoiceUsage } from "@/server/voice-chat/voice";
import { assertMayTalk } from "@/server/voice-chat/limits";
import { coachFor, COACH_TRIES, learnerFacts } from "@/server/voice-chat/coach";
import type { TalkContext } from "@/server/voice-chat/prompt";
import { forVoice, isHappy, parseTurns, triesIn, withoutTags, type VoiceEvent } from "@/domain/voice-chat";

export const maxDuration = 90;

/** Two minutes of speech at the phone's own setting is about 0.5 MB; some browsers ignore it. */
const MAX_BODY_BYTES = 4 * 1024 * 1024;

async function talker(): Promise<string> {
  const userId = await findCurrentUserId();
  if (!userId || !(await canTalkToCefro(userId))) throw new HttpError(404, "not_found", "Not found.");
  return userId;
}

/** Every check before the AI is asked, side by side: the student is waiting for a voice. */
async function ready(userId: string, mockId: unknown) {
  const mock = typeof mockId === "string" && mockId ? mockId : null;
  const [coach, facts] = await Promise.all([mock ? coachFor(userId, mock) : null, mock ? [] : learnerFacts(userId), assertAiAvailable()]);
  await assertMayTalk({ userId, attemptId: coach?.attemptId ?? null, exempt: await noPersonalLimit(userId) });
  return { coach, facts };
}

/**
 * `GET ?mock=`: asked when the page opens and whenever the student starts to speak. It says whether they may talk (the same
 * errors as POST, so nobody speaks for a minute to hear "no"), and it wakes the server and reads what Cefro must know, so the
 * answer itself does not wait for that.
 */
export const GET = withErrorHandling(async (request: Request) => {
  const userId = await talker();
  await ready(userId, new URL(request.url).searchParams.get("mock"));
  const cost = await getVoiceModel().prepare();
  if (cost) await recordAiCall({ userId, attemptId: null, kind: "voice", ...cost });
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
});

/**
 * One turn of "Cefro bilan suhbat" (multipart: audio, question?, turns?). With `mock` it is the
 * coach going over that mock of the caller's; `opening=1` instead of audio lets the coach speak first. Answers with lines of JSON (domain/voice-chat.ts):
 * his words first, then his voice as it is made. The recording is heard once and never stored. 404 for anyone who may not
 * use it yet.
 */
export const POST = withErrorHandling(async (request: Request) => {
  if (isCrossSite(request)) throw new HttpError(403, "forbidden_origin", "Not allowed.");
  const [userId, received] = await Promise.all([talker(), readBodyWithLimit(request, MAX_BODY_BYTES)]);
  const form = await parseFormData(received, request.headers.get("content-type"));
  const { coach, facts } = await ready(userId, form.get("mock"));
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
    facts,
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
      // What each call cost is written while he already speaks; the answer is not over before it is written.
      const costs: Promise<void>[] = [];
      const record = (usage: VoiceUsage) => void costs.push(recordAiCall({ userId, attemptId: coach?.attemptId ?? null, kind: "voice", ...usage }));
      try {
        const reply = await model.reply({ ...context, audio, signal });
        record(reply.usage);
        if (reply.say === null) tell({ type: "silent" });
        else {
          tell({ type: "reply", heard: reply.heard, text: withoutTags(reply.say), ...(last ? { last } : {}), ...(isHappy(reply.say) ? { happy: true } : {}) });
          let voice = false;
          try {
            const sound = model.speak(forVoice(reply.say), signal);
            let next = await sound.next();
            while (!next.done) {
              voice = true;
              tell({ type: "sound", data: next.value.toString("base64") });
              next = await sound.next();
            }
            record(next.value);
          } catch (error) {
            if (!signal.aborted) logger.warn("Cefro's voice failed; his words were shown", { error });
          }
          tell({ type: "end", voice });
        }
      } catch (error) {
        if (!signal.aborted) logger.error("Cefro could not answer", { error });
        tell({ type: "failed" });
      } finally {
        await Promise.all(costs);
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
