import { productById } from "@/config/pricing";
import { normaliseUserCode } from "@/domain/credits";

/**
 * What a student sends the CEFRO bot. The app opens `https://t.me/<bot>?start=<payload>`:
 *  - `<productId>-<userCode>`  from the paywall ("oylik-ab12cd34", "mock1-ab12cd34"): a purchase (config/pricing.ts PRODUCTS),
 *  - `access-<userCode>`        from the support link (/support) when the support Telegram is this bot: a request for access.
 * Anything else (a plain /start, a typed message) is `none`: the bot asks the student to open it from the app.
 */
export type StartRequest =
  | { kind: "purchase"; packageId: string; userCode: string }
  | { kind: "access"; userCode: string }
  | { kind: "none" };

export const ACCESS_PAYLOAD = "access";

export function parseStartText(text: string): StartRequest {
  const match = /^\/start(?:@\w+)?(?:\s+(\S+))?\s*$/.exec(text.trim());
  const payload = match?.[1];
  if (!payload) return { kind: "none" };
  const dash = payload.indexOf("-");
  if (dash < 1) return { kind: "none" };
  const head = payload.slice(0, dash).toLowerCase();
  const userCode = normaliseUserCode(payload.slice(dash + 1));
  if (!userCode) return { kind: "none" };
  if (head === ACCESS_PAYLOAD) return { kind: "access", userCode };
  // The plan ("oylik") or one mock ("mock1"): config/pricing.ts PRODUCTS.
  if (productById(head)) return { kind: "purchase", packageId: head, userCode };
  return { kind: "none" };
}

/** `https://t.me/<bot>?start=access-<userCode>`. */
export function accessRequestUrl(bot: string, userCode: string): string {
  return `https://t.me/${bot}?start=${ACCESS_PAYLOAD}-${userCode}`;
}
