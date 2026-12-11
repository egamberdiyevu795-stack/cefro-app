import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { PRICING_PACKAGES } from "@/config/pricing";
import { parseStartText, type StartRequest } from "@/domain/telegram";
import { searchStudents } from "@/server/access/admin";
import { getEnv } from "@/server/config/env";
import { getDb } from "@/server/db/client";
import { logger } from "@/server/logging/logger";
import { confirmLoginRequest, loginRequestIdFromStart } from "./bot-login";
import { REMINDER_COPY, stopReminders } from "./reminders";

/*
 * The CEFRO bot (@Cefrobot). Students open it from the app with their account code (domain/telegram.ts); the bot answers
 * them and tells the admin chat who asked and for what. The admin then gives access on /admin (search by the code).
 * It never grants anything itself: access and payments stay a person's decision.
 */

const API = "https://api.telegram.org";

export const TELEGRAM_COPY = {
  askedFromApp: "Salom! Ruxsat so’rash uchun CEFRO ilovasidagi “Admin bilan bog’lanish” tugmasini bosing, shunda hisobingiz avtomatik yuboriladi.",
  accessReceived: "So’rovingiz qabul qilindi. Admin ko’rib chiqib, sizga shu yerda yozadi.",
  purchaseReceived: (name: string) => `“${name}” paketi uchun so’rovingiz qabul qilindi. Admin to’lov tafsilotlarini shu yerda yuboradi.`,
  messageForwarded: "Xabaringiz adminga yuborildi.",
  adminNobody: "Hisob kodi topilmadi. Ilovadagi tugma orqali qayta urinib ko’ring.",
  // DRAFT (Claude, 9 Dec), waiting for Umid's approval: the bot's answers to "Telegram orqali kirish".
  loginDone: "✅ Kirdingiz! CEFRO sahifasiga qayting, u o‘zi ochiladi.",
  loginExpired: "Bu havola eskirgan. CEFRO’da «Telegram orqali kirish» tugmasini qayta bosing.",
} as const;

interface TelegramUser {
  id: number;
  username?: string;
  first_name?: string;
}
export interface TelegramUpdate {
  message?: { message_id: number; chat: { id: number; type: string }; from?: TelegramUser; text?: string };
}

/** The header Telegram sends back on every webhook call: derived from the token, so nothing else has to be stored. */
export function webhookSecretFor(token: string): string {
  return createHash("sha256").update(`cefro-telegram-webhook:${token}`).digest("hex").slice(0, 48);
}

export function isAuthorisedWebhook(header: string | null, token: string | undefined): boolean {
  if (!token || !header) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(header), digest(webhookSecretFor(token)));
}

async function call(token: string, method: string, body: Record<string, unknown>): Promise<boolean> {
  try {
    const response = await fetch(`${API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) logger.warn("Telegram call failed", { method, status: response.status });
    return response.ok;
  } catch (error) {
    logger.warn("Telegram call error", { method, error: String(error) });
    return false;
  }
}

/** Connect Telegram to this site: every update goes to `${origin}/api/telegram/webhook` with the derived secret. */
export async function registerWebhook(token: string, origin: string): Promise<boolean> {
  return call(token, "setWebhook", {
    url: `${origin}/api/telegram/webhook`,
    secret_token: webhookSecretFor(token),
    allowed_updates: ["message"],
    drop_pending_updates: false,
  });
}

function who(from: TelegramUser | undefined): string {
  if (!from) return "noma’lum";
  return from.username ? `@${from.username}` : `${from.first_name ?? "Foydalanuvchi"} (id ${from.id})`;
}

function requestLine(request: StartRequest): string {
  if (request.kind === "purchase") {
    const pack = PRICING_PACKAGES.find((p) => p.id === request.packageId);
    return pack ? `Paket: ${pack.name} (${pack.mocks} ta mock, ${pack.price.toLocaleString("en-US").replace(/,/g, " ")} so’m)` : `Paket: ${request.packageId}`;
  }
  return "Ruxsat so’rayapti (mashq limiti tugagan)";
}

async function studentLine(userCode: string): Promise<string> {
  try {
    const rows = await searchStudents(userCode);
    const match = rows.filter((r) => r.userCode === userCode);
    if (match.length === 1) return `Hisob: ${match[0].email}${match[0].name ? ` (${match[0].name})` : ""}\nKod: ${userCode}`;
  } catch (error) {
    logger.warn("Telegram bot: student lookup failed", { error: String(error) });
  }
  return `Kod: ${userCode} (hisob topilmadi)`;
}

/** Handle one update. Never throws: Telegram retries a failing webhook, and a retry storm helps nobody. */
export async function handleUpdate(update: TelegramUpdate): Promise<void> {
  const env = getEnv();
  const token = env.TELEGRAM_BOT_TOKEN;
  const message = update.message;
  if (!token || !message || message.chat.type !== "private") return;
  const chatId = message.chat.id;
  const text = (message.text ?? "").trim();
  const adminChat = env.TELEGRAM_ADMIN_CHAT_ID;
  const reply = (body: string) => call(token, "sendMessage", { chat_id: chatId, text: body });
  const tellAdmin = (body: string) => (adminChat ? call(token, "sendMessage", { chat_id: adminChat, text: body }) : Promise.resolve(false));

  if (/^\/myid(@\w+)?$/i.test(text)) {
    await reply(`Chat id: ${chatId}`);
    return;
  }
  // "Telegram orqali kirish" (bot-login.ts): Start pressed on t.me/<bot>?start=login_<id>. Before the admin check, so the owner
  // can sign in from his own chat too.
  const loginId = loginRequestIdFromStart(text);
  if (loginId) {
    const from = message.from;
    const identity = from ? { id: String(from.id), username: from.username?.trim().slice(0, 64) || null, firstName: from.first_name?.trim().slice(0, 64) || null } : null;
    const done = identity ? await confirmLoginRequest(await getDb(), loginId, identity).catch(() => false) : false;
    await reply(done ? TELEGRAM_COPY.loginDone : TELEGRAM_COPY.loginExpired);
    return;
  }
  // "/stop": no more lesson reminders (reminders.ts). Answered even when no account matches, so it always looks done.
  if (/^\/stop(@\w+)?$/i.test(text)) {
    if (message.from) await stopReminders(await getDb(), String(message.from.id)).catch(() => false);
    await reply(REMINDER_COPY.stopped);
    return;
  }
  if (String(chatId) === adminChat) return; // the admin's own messages are not requests

  if (text.startsWith("/start")) {
    const request = parseStartText(text);
    if (request.kind === "none") {
      await reply(TELEGRAM_COPY.askedFromApp);
      return;
    }
    const pack = request.kind === "purchase" ? PRICING_PACKAGES.find((p) => p.id === request.packageId) : undefined;
    await reply(request.kind === "purchase" && pack ? TELEGRAM_COPY.purchaseReceived(pack.name) : TELEGRAM_COPY.accessReceived);
    await tellAdmin(`${requestLine(request)}\n${await studentLine(request.userCode)}\nTelegram: ${who(message.from)}`);
    return;
  }
  if (text) {
    await reply(TELEGRAM_COPY.messageForwarded);
    await tellAdmin(`Xabar — ${who(message.from)}:\n${text.slice(0, 1500)}`);
  }
}
