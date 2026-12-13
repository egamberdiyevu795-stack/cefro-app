import "server-only";
import { inArray } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { appSettings } from "@/server/db/schema";

/*
 * The card students pay to (owner, 14 Dec): kept in the database (app_settings), set by the owner on Admin → Payments,
 * never in the code (the repository is public). The bot shows it as soon as a student comes from the plan screen. Not set
 * yet: the bot says the admin will send the payment details, as before.
 */

const KEYS = { number: "payment_card_number", holder: "payment_card_holder" } as const;

export interface PaymentCard {
  /** Digits only (Telegram copies the text as it is; some bank apps refuse spaces). */
  number: string;
  holder: string;
}

/** 16 digits once spaces and dashes are taken out, or null. */
export function normaliseCardNumber(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const digits = value.replace(/[\s-]/g, "");
  return /^\d{16}$/.test(digits) ? digits : null;
}

export function normaliseHolder(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\s+/g, " ").trim();
  return name.length >= 2 && name.length <= 60 && !/[<>&]/.test(name) ? name : null;
}

export async function readPaymentCard(): Promise<PaymentCard | null> {
  const rows = await (await getDb()).select().from(appSettings).where(inArray(appSettings.key, [KEYS.number, KEYS.holder])).all();
  const get = (key: string) => rows.find((r) => r.key === key)?.value;
  const number = normaliseCardNumber(get(KEYS.number));
  const holder = normaliseHolder(get(KEYS.holder));
  return number && holder ? { number, holder } : null;
}

export async function savePaymentCard(byUserId: string, card: PaymentCard, now = new Date()): Promise<void> {
  const db = await getDb();
  const at = now.toISOString();
  for (const [key, value] of [[KEYS.number, card.number], [KEYS.holder, card.holder]] as const) {
    await db
      .insert(appSettings)
      .values({ key, value, updatedBy: byUserId, updatedAt: at })
      .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedBy: byUserId, updatedAt: at } })
      .run();
  }
}
