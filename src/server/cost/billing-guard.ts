import "server-only";
import { killSwitchOn, saveKillSwitch } from "@/server/cost/ai-cost";
import { logger } from "@/server/logging/logger";
import { tellOwner } from "@/server/telegram/bot";

/*
 * The AI provider refusing for money (HTTP 402: prepaid balance used up, card declined). 14 Dec: Gemini's balance ran out
 * at 19:51 and every answer failed as "transcription failed" until morning, with nobody told. Now the first such refusal
 * turns on the existing "Pause scoring" switch (students see the polite paused message BEFORE recording, nothing is
 * charged) and tells the owner in Telegram. After topping up, the owner turns the switch off in Admin.
 */

/** Does this error (or anything it wraps) say "payment required"? */
export function isBillingRefusal(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current; depth++) {
    const e = current as { status?: unknown; statusCode?: unknown; code?: unknown; message?: unknown; cause?: unknown };
    if (e.status === 402 || e.statusCode === 402 || e.code === 402) return true;
    if (typeof e.message === "string" && /\b402\b|payment required|insufficient (?:balance|credit|funds)|prepay/i.test(e.message)) return true;
    current = e.cause;
  }
  return false;
}

/** DRAFT (Claude, 15 Dec): the owner's alert. */
export const BILLING_ALERT =
  "⚠️ CEFRO: AI baholash to‘xtadi — Gemini balansi tugagan (402). Baholash avtomatik pauzaga qo‘yildi, talabalar «vaqtincha to‘xtatilgan» xabarini ko‘radi. Balansni to‘ldirgach, Admin → Pause scoring’ni o‘chiring.";

/** On a billing refusal: pause scoring once and tell the owner. Never throws. */
export async function pauseOnBillingRefusal(error: unknown): Promise<boolean> {
  if (!isBillingRefusal(error)) return false;
  try {
    if (await killSwitchOn()) return true;
    await saveKillSwitch("system:billing", true);
    logger.warn("AI scoring paused: provider billing refusal (402)");
    await tellOwner(BILLING_ALERT).catch(() => false);
  } catch (guardError) {
    logger.error("Billing guard failed", { error: guardError });
  }
  return true;
}
