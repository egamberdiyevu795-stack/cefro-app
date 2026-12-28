import { normaliseTelegram, parseAmount, perPart, MAX_AMOUNT } from "@/domain/access";
import { EXAM_PART_IDS } from "@/domain/speaking/exam-part";
import { parseInviteEvery, MAX_INVITE_EVERY } from "@/domain/growth/invites";
import { HttpError } from "@/server/errors";
import { withErrorHandling } from "@/server/http";
import { readAccessSettings, saveAccessSettings } from "@/server/access/access-store";
import { requireAdmin } from "@/server/access/admin";

/**
 * The defaults every account gets (domain/access.ts) and the invite rule: `GET`, and
 * `PUT { freeMocks, freePracticeByPart: { "1.1", "1.2", "2", "3" }, freeRetries, inviteEvery, supportTelegram, newStudentFreeMock, dayPlan }`. Owner only; 404 for anyone else.
 */
export const GET = withErrorHandling(async () => {
  await requireAdmin("owner");
  return Response.json({ settings: await readAccessSettings() }, { headers: { "Cache-Control": "no-store" } });
});

export const PUT = withErrorHandling(async (request: Request) => {
  const admin = await requireAdmin("owner");
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const freeMocks = parseAmount(body?.freeMocks);
  const byPart = body?.freePracticeByPart && typeof body.freePracticeByPart === "object" ? (body.freePracticeByPart as Record<string, unknown>) : {};
  const practice = perPart((part) => parseAmount(byPart[part]));
  const freeRetries = parseAmount(body?.freeRetries);
  const inviteEvery = parseInviteEvery(body?.inviteEvery);
  const supportTelegram = normaliseTelegram(body?.supportTelegram);
  if (freeMocks === null || freeRetries === null || EXAM_PART_IDS.some((part) => practice[part] === null)) throw new HttpError(400, "invalid_amount", `Use a whole number from 0 to ${MAX_AMOUNT}.`);
  if (inviteEvery === null) throw new HttpError(400, "invalid_invite_every", `Friends per full mock: a whole number from 1 to ${MAX_INVITE_EVERY}.`);
  if (!supportTelegram) throw new HttpError(400, "invalid_telegram", "Enter a Telegram username, for example @eu_o5.");
  const freePracticeByPart = perPart((part) => practice[part] as number);
  // The new-student free mock: switching it on stamps "from now"; keeping it on keeps the first stamp; off clears it.
  const current = await readAccessSettings();
  const wantsFreeMock = body?.newStudentFreeMock === true;
  const newStudentFreeMockFrom = wantsFreeMock ? (current.newStudentFreeMockFrom ?? new Date().toISOString()) : null;
  // Missing (an older form): keep what is stored.
  const dayPlan = typeof body?.dayPlan === "boolean" ? body.dayPlan : current.dayPlan;
  const settings = { freeMocks, freePracticeByPart, freeRetries, inviteEvery, supportTelegram, newStudentFreeMockFrom, dayPlan };
  await saveAccessSettings(admin.userId, settings);
  return Response.json({ settings }, { headers: { "Cache-Control": "no-store" } });
});
