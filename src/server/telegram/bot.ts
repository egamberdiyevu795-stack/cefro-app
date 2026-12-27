import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { PLAN, productById, type PricingPlan } from "@/config/pricing";
import { PRICING_COPY } from "@/content/copy/uz";
import { formatSom, planEventProperties, tashkentDay } from "@/domain/pricing/offer";
import { parseStartText, type StartRequest } from "@/domain/telegram";
import { searchStudents } from "@/server/access/admin";
import { grantPlanByUserCode } from "@/server/access/plan";
import { closeOpenRequest, recordTelegramRequest } from "@/server/access/purchase-requests";
import { capturePostHogEvent } from "@/server/analytics/track";
import { getEnv } from "@/server/config/env";
import { getDb } from "@/server/db/client";
import { logger } from "@/server/logging/logger";
import { confirmLoginRequest, createLoginFinishToken, loginFinishUrl, loginRequestIdFromStart } from "./bot-login";
import { REMINDER_COPY, stopReminders } from "./reminders";
import { readPaymentCard, type PaymentCard } from "@/server/access/payment-card";

/*
 * The CEFRO bot (@Cefrobot). Students open it from the app with their account code (domain/telegram.ts); the bot answers
 * them and tells the admin chat who asked and for what, with a "✅ To‘lovni tasdiqlash" button (owner, 11 Dec). The bot
 * grants the plan only when the admin taps that button in the admin chat (server/access/plan.ts): access and payments stay
 * a person's decision. The admin can answer a student by replying to the bot's message about them (payment details).
 */

const API = "https://api.telegram.org";

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const TELEGRAM_COPY = {
  // DRAFT (Claude, 22 Dec), waiting for Umid's approval: a plain /start. The old text sent students to an "Admin bilan
  // bog’lanish" button the app no longer has; a typed message here already reaches the admin (see the end of the handler).
  askedFromApp: "Salom! 👋 Savolingiz yoki so‘rovingiz bo‘lsa, shu yerga yozing, admin javob beradi.\n\nDarsni davom ettirish uchun pastdagi tugmani bosing.",
  openAppButton: "CEFRO’ni ochish",
  accessReceived: "So’rovingiz qabul qilindi. Admin ko’rib chiqib, sizga shu yerda yozadi.",
  // DRAFT (Claude, 11 Dec), waiting for Umid's approval: the plan request and approval.
  // DRAFT (Claude, 14 Dec), waiting for Umid's approval: the card is shown at once (owner, 14 Dec: no waiting for the admin
  // to send payment details). HTML: the card number is <code>, so one tap copies it in Telegram.
  purchaseReceived: (name: string, price: number, card: PaymentCard | null) =>
    card
      ? `«${escapeHtml(name)}»: <b>${formatSom(price)} so‘m</b>.\n\n` +
        `To‘lov uchun karta:\n<code>${card.number}</code>\n${escapeHtml(card.holder)}\n\n` +
        `Karta raqamini bosing, u nusxalanadi. To‘lagach, chek rasmini (skrinshot) shu yerga yuboring. Tasdiqlangach darhol ochiladi.`
      : `«${escapeHtml(name)}» (${formatSom(price)} so‘m) uchun so‘rovingiz qabul qilindi. Admin to‘lov ma’lumotini shu yerda yuboradi. To‘lovdan keyin darhol ochiladi.`,
  // DRAFT (Claude, 14 Dec): a photo or file (the receipt) reached the bot.
  receiptReceived: "✅ Chek qabul qilindi. Tasdiqlangach, shu yerda xabar beramiz.",
  // DRAFT (Claude, 14 Dec): a mock bought on its own was approved.
  mockApproved: (mocks: number) => `✅ To‘lovingiz tasdiqlandi! Hisobingizga ${mocks} ta mock qo‘shildi. CEFRO sahifasiga qaytib, mockni boshlang.`,
  // DRAFT (Claude, 27 Dec): the plan gives AI checks now, not lessons.
  planApproved: (until: string, mocks: number, checks: number) =>
    `✅ To‘lovingiz tasdiqlandi! Hisobingizga ${checks} ta AI tekshiruv (${until}gacha) va ${mocks} ta mock qo‘shildi. CEFRO’da «Mashq»ni ochib, istalgan partni tanlang.`,
  messageForwarded: "Xabaringiz adminga yuborildi.",
  adminNobody: "Hisob kodi topilmadi. Ilovadagi tugma orqali qayta urinib ko’ring.",
  // DRAFT (Claude, 9 Dec), waiting for Umid's approval: the bot's answers to "Telegram orqali kirish".
  loginDone: "✅ Tayyor! CEFRO sahifasiga qayting, u o‘zi ochiladi. Ochilmasa, pastdagi tugmani bosing.",
  loginButton: "CEFRO’ga kirish",
  loginExpired: "Bu havola eskirgan. CEFRO’da «Telegram orqali kirish» tugmasini qayta bosing.",
} as const;

/** What only the admin chat sees (the owner's own words can be plain). */
export const ADMIN_COPY = {
  approveButton: "✅ To‘lovni tasdiqlash",
  replyHint: "Talabaga yozish uchun shu xabarga javob (Reply) qiling.",
  approved: (until: string, mocks: number, checks: number) => `✅ Tasdiqlandi: obuna ${until}gacha, +${checks} tekshiruv, +${mocks} mock.`,
  approvedMock: (mocks: number) => `✅ Tasdiqlandi: +${mocks} mock.`,
  alreadyDone: "Bu so‘rov allaqachon tasdiqlangan.",
  noAccount: "Hisob topilmadi (ro‘yxatdan o‘tmagan bo‘lishi mumkin). Talabadan emailini so‘rang va /admin da bering.",
  manyAccounts: "Bu kod bilan bir nechta hisob bor. /admin da email bo‘yicha bering.",
  sent: "Yuborildi ✅",
  notSent: "Yuborilmadi: talaba botni to‘xtatgan bo‘lishi mumkin.",
  replyNoChat: "Bu xabarda talaba chati yo‘q. Bot yuborgan so‘rovga javob (Reply) qiling.",
  fromAdmin: "Admin",
} as const;

interface TelegramUser {
  id: number;
  username?: string;
  first_name?: string;
  last_name?: string;
}
interface TelegramMessage {
  message_id: number;
  chat: { id: number; type: string };
  from?: TelegramUser;
  text?: string;
  /** A photo or file the student sent (a payment receipt): only its presence matters, the bot copies the message itself. */
  photo?: unknown[];
  document?: unknown;
  caption?: string;
  reply_to_message?: { message_id: number; text?: string };
}
export interface TelegramUpdate {
  message?: TelegramMessage;
  callback_query?: { id: string; from: TelegramUser; message?: TelegramMessage; data?: string };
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

async function callJson(token: string, method: string, body: Record<string, unknown>): Promise<{ ok: boolean; result?: unknown }> {
  try {
    const response = await fetch(`${API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) logger.warn("Telegram call failed", { method, status: response.status });
    const json = (await response.json().catch(() => null)) as { ok?: boolean; result?: unknown } | null;
    return { ok: response.ok && json?.ok !== false, result: json?.result };
  } catch (error) {
    logger.warn("Telegram call error", { method, error: String(error) });
    return { ok: false };
  }
}

async function call(token: string, method: string, body: Record<string, unknown>): Promise<boolean> {
  return (await callJson(token, method, body)).ok;
}

/** A plain message from the bot (the owner's morning report, server/growth/morning-report.ts). */
export function sendTelegramMessage(token: string, chatId: string, text: string): Promise<boolean> {
  return call(token, "sendMessage", { chat_id: chatId, text });
}

/** The updates the bot needs: messages, and the admin's taps on "✅ To‘lovni tasdiqlash". */
export const ALLOWED_UPDATES = ["message", "callback_query"] as const;

/** Connect Telegram to this site: every update goes to `${origin}/api/telegram/webhook` with the derived secret. */
export async function registerWebhook(token: string, origin: string): Promise<boolean> {
  return call(token, "setWebhook", {
    url: `${origin}/api/telegram/webhook`,
    secret_token: webhookSecretFor(token),
    allowed_updates: ALLOWED_UPDATES,
    drop_pending_updates: false,
  });
}

let updatesChecked = false;

/**
 * A webhook registered before 11 Dec gets messages only, so the approve button would never arrive. Once per server
 * instance, the first update re-registers the same address with button taps added. No manual step for the owner.
 */
async function ensureAllowedUpdates(token: string): Promise<void> {
  if (updatesChecked) return;
  updatesChecked = true;
  const info = await callJson(token, "getWebhookInfo", {});
  const result = info.result as { url?: string; allowed_updates?: string[] } | undefined;
  if (!info.ok || !result?.url) return;
  if (ALLOWED_UPDATES.every((u) => result.allowed_updates?.includes(u))) return;
  await call(token, "setWebhook", { url: result.url, secret_token: webhookSecretFor(token), allowed_updates: ALLOWED_UPDATES, drop_pending_updates: false });
}

/**
 * "Chat: 12345" in the bot's own admin messages: where the admin's reply goes. The LAST such line counts: the bot writes it
 * after the student's own text, so a student cannot point the admin's reply at someone else by typing one.
 */
const CHAT_LINE = /^Chat: (-?\d{1,20})$/gm;

export function studentChatFrom(text: string | undefined): string | null {
  const all = text ? [...text.matchAll(CHAT_LINE)] : [];
  return all.length ? all[all.length - 1][1] : null;
}

/** The approve button's data: `plan:<userCode>:<studentChatId>` (under Telegram's 64-byte limit). */
/** The approve button's data: "plan:<code>:<chat>" for the plan (as before), "buy:<productId>:<code>:<chat>" for any other product. */
export function approveData(userCode: string, chatId: number | string, productId: string = PLAN.id): string {
  return productId === PLAN.id ? `plan:${userCode}:${chatId}` : `buy:${productId}:${userCode}:${chatId}`;
}

export function parseApproveData(data: string | undefined): { userCode: string; chatId: string; product: PricingPlan } | null {
  const plan = /^plan:([a-z0-9]{8}):(-?\d{1,20})$/.exec(data ?? "");
  if (plan) return { userCode: plan[1], chatId: plan[2], product: PLAN };
  const buy = /^buy:([a-z0-9]{1,12}):([a-z0-9]{8}):(-?\d{1,20})$/.exec(data ?? "");
  const product = buy ? productById(buy[1]) : undefined;
  return buy && product ? { userCode: buy[2], chatId: buy[3], product } : null;
}

function who(from: TelegramUser | undefined): string {
  if (!from) return "noma’lum";
  return from.username ? `@${from.username}` : `${from.first_name ?? "Foydalanuvchi"} (id ${from.id})`;
}

function requestLine(request: StartRequest): string {
  if (request.kind === "purchase") {
    const p = productById(request.packageId) ?? PLAN;
    return p.days > 0 ? `Obuna: ${p.name} (${p.price} so‘m, ${p.days} kun, ${p.mocks} ta mock)` : `Mock: ${p.name} (${p.price} so‘m, ${p.mocks} ta mock)`;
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

/** The admin tapped "✅ To‘lovni tasdiqlash": open the plan, mark the message, tell the student. */
async function handleApprove(token: string, adminChat: string | undefined, query: NonNullable<TelegramUpdate["callback_query"]>): Promise<void> {
  const answer = (text: string) => call(token, "answerCallbackQuery", { callback_query_id: query.id, text, show_alert: true });
  const message = query.message;
  const request = parseApproveData(query.data);
  // Only a tap inside the admin chat counts: the button is never shown anywhere else, and a forged one is refused.
  if (!adminChat || !message || String(message.chat.id) !== adminChat || !request) {
    await answer("Ruxsat yo‘q.");
    return;
  }
  const result = await grantPlanByUserCode(request.userCode, `${message.chat.id}:${message.message_id}`, new Date(), request.product).catch((error) => {
    logger.warn("Telegram bot: plan grant failed", { error: String(error) });
    return null;
  });
  if (!result) {
    await answer("Xatolik. Qayta urinib ko‘ring.");
    return;
  }
  if (!result.ok) {
    await answer(result.reason === "already_done" ? ADMIN_COPY.alreadyDone : result.reason === "many_accounts" ? ADMIN_COPY.manyAccounts : ADMIN_COPY.noAccount);
    return;
  }
  // The payment is real only here (the owner's tap), so the purchase is recorded on the server, on the student's own
  // PostHog person (their account id, which the browser also identifies as), next to their "package_purchase_clicked".
  const opensLessons = result.product.days > 0 && result.until;
  await capturePostHogEvent(result.userId, "purchase_completed", {
    ...planEventProperties(result.product),
    ...(opensLessons && result.until ? { plan_until: result.until.toISOString() } : {}),
    approved_via: "telegram_bot",
  });
  await closeOpenRequest(result.userId, "telegram-bot").catch(() => undefined);
  const until = opensLessons && result.until ? PRICING_COPY.dayMonth(tashkentDay(result.until)) : null;
  const done = until ? ADMIN_COPY.approved(until, result.mocks, result.product.checks) : ADMIN_COPY.approvedMock(result.mocks);
  await answer(done);
  await call(token, "editMessageText", {
    chat_id: message.chat.id,
    message_id: message.message_id,
    text: `${message.text ?? ""}\n\n${done}`.slice(0, 4000),
  });
  await call(token, "sendMessage", { chat_id: request.chatId, text: until ? TELEGRAM_COPY.planApproved(until, result.mocks, result.product.checks) : TELEGRAM_COPY.mockApproved(result.mocks) });
}

/** The admin replied to the bot's message about a student: send the reply to that student. */
async function handleAdminReply(token: string, message: TelegramMessage): Promise<void> {
  const text = (message.text ?? "").trim();
  if (!message.reply_to_message || !text) return;
  const chat = studentChatFrom(message.reply_to_message.text);
  const reply = (body: string) => call(token, "sendMessage", { chat_id: message.chat.id, text: body, reply_to_message_id: message.message_id });
  if (!chat) {
    await reply(ADMIN_COPY.replyNoChat);
    return;
  }
  const sent = await call(token, "sendMessage", { chat_id: chat, text: `${ADMIN_COPY.fromAdmin}: ${text.slice(0, 3500)}` });
  await reply(sent ? ADMIN_COPY.sent : ADMIN_COPY.notSent);
}

/** Handle one update. Never throws: Telegram retries a failing webhook, and a retry storm helps nobody. */
export async function handleUpdate(update: TelegramUpdate): Promise<void> {
  const env = getEnv();
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  // Once per server instance, and never before the student's answer: a getWebhookInfo round trip used to delay the
  // first reply of every cold instance (13 Dec, "the bot is slow").
  const checkUpdates = () => ensureAllowedUpdates(token).catch(() => undefined);
  try {
    await handleUpdateFor(token, env, update);
  } finally {
    await checkUpdates();
  }
}

async function handleUpdateFor(token: string, env: ReturnType<typeof getEnv>, update: TelegramUpdate): Promise<void> {
  const adminChat = env.TELEGRAM_ADMIN_CHAT_ID;
  if (update.callback_query) {
    await handleApprove(token, adminChat, update.callback_query);
    return;
  }
  const message = update.message;
  if (!message) return;
  const chatId = message.chat.id;
  const text = (message.text ?? "").trim();
  // The admin chat (a private chat with the owner, or a group): its replies go to the student, nothing else is a request.
  if (adminChat && String(chatId) === adminChat && !/^\/myid(@\w+)?$/i.test(text) && !loginRequestIdFromStart(text)) {
    await handleAdminReply(token, message);
    return;
  }
  if (message.chat.type !== "private") return;
  const reply = (body: string) => call(token, "sendMessage", { chat_id: chatId, text: body });
  const tellAdmin = (body: string, approve?: string) =>
    adminChat
      ? call(token, "sendMessage", {
          chat_id: adminChat,
          text: body,
          ...(approve ? { reply_markup: { inline_keyboard: [[{ text: ADMIN_COPY.approveButton, callback_data: approve }]] } } : {}),
        })
      : Promise.resolve(false);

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
    const db = await getDb();
    const done = identity ? await confirmLoginRequest(db, loginId, identity).catch(() => false) : false;
    // Sign-in funnel (14 Dec): page tap (telegram_login_opened) → Start reached the bot (this) → signed in. Keyed by the
    // request id, so a missing step shows whether Telegram did not open, Start was not pressed, or the page did not finish.
    void capturePostHogEvent(`telegram-login:${loginId}`, "telegram_start_received", { request_id: loginId, confirmed: done }).catch(() => undefined);
    if (!done) {
      await reply(TELEGRAM_COPY.loginExpired);
      return;
    }
    // The page that asked usually finishes by itself; the button finishes in any browser when it does not (bot-login.ts).
    const origin = env.APP_URL;
    const finishToken = origin ? await createLoginFinishToken(db, loginId).catch(() => null) : null;
    await call(token, "sendMessage", {
      chat_id: chatId,
      text: TELEGRAM_COPY.loginDone,
      ...(origin && finishToken ? { reply_markup: { inline_keyboard: [[{ text: TELEGRAM_COPY.loginButton, url: loginFinishUrl(origin, finishToken) }]] } } : {}),
    });
    return;
  }
  // "/stop": no more lesson reminders (reminders.ts). Answered even when no account matches, so it always looks done.
  if (/^\/stop(@\w+)?$/i.test(text)) {
    await reply(REMINDER_COPY.stopped);
    if (message.from) await stopReminders(await getDb(), String(message.from.id)).catch(() => false);
    return;
  }

  if (text.startsWith("/start")) {
    const request = parseStartText(text);
    if (request.kind === "none") {
      await call(token, "sendMessage", {
        chat_id: chatId,
        text: TELEGRAM_COPY.askedFromApp,
        ...(env.APP_URL ? { reply_markup: { inline_keyboard: [[{ text: TELEGRAM_COPY.openAppButton, url: env.APP_URL }]] } } : {}),
      });
      return;
    }
    // The student's answer first; then the request is kept (/admin/payments) and the owner is told, side by side.
    if (request.kind === "purchase") await call(token, "sendMessage", { chat_id: chatId, text: TELEGRAM_COPY.purchaseReceived((productById(request.packageId) ?? PLAN).name, (productById(request.packageId) ?? PLAN).price, await readPaymentCard().catch(() => null)), parse_mode: "HTML" });
    else await reply(TELEGRAM_COPY.accessReceived);
    const from = message.from;
    await Promise.all([
      recordTelegramRequest(request.userCode, request.kind, {
        chatId: String(chatId),
        username: from?.username ?? null,
        name: [from?.first_name, from?.last_name].filter(Boolean).join(" ") || null,
      }, new Date(), request.kind === "purchase" ? request.packageId : null).catch((error) => logger.warn("Telegram bot: request not stored", { error: String(error) })),
      // Both kinds can be paid for with the plan, so both carry the approve button.
      studentLine(request.userCode).then((line) =>
        tellAdmin(`${requestLine(request)}\n${line}\nTelegram: ${who(message.from)}\nChat: ${chatId}\n\n${ADMIN_COPY.replyHint}`, approveData(request.userCode, chatId, request.kind === "purchase" ? request.packageId : PLAN.id)),
      ),
    ]);
    return;
  }
  // A receipt (photo or file): copied to the owner's chat with who sent it, and the student is told it arrived. Before this,
  // photos were silently dropped (only text was forwarded).
  if (message.photo || message.document) {
    await reply(TELEGRAM_COPY.receiptReceived);
    if (adminChat) {
      await call(token, "copyMessage", { chat_id: adminChat, from_chat_id: chatId, message_id: message.message_id });
      await tellAdmin(`🧾 Chek — ${who(message.from)}\nChat: ${chatId}${message.caption ? `\n${message.caption.slice(0, 500)}` : ""}\n\n${ADMIN_COPY.replyHint}`);
    }
    return;
  }
  if (text) {
    await reply(TELEGRAM_COPY.messageForwarded);
    await tellAdmin(`Xabar — ${who(message.from)}:\n${text.slice(0, 1500)}\nChat: ${chatId}`);
  }
}

/** /admin/payments approved a request: tell the student in Telegram (the same text as the bot's own Approve), when we know their chat. */
export async function tellStudentPlanApproved(chatId: string, until: Date | null, mocks: number): Promise<boolean> {
  const token = getEnv().TELEGRAM_BOT_TOKEN;
  if (!token) return false;
  const text = until ? TELEGRAM_COPY.planApproved(PRICING_COPY.dayMonth(tashkentDay(until)), mocks, PLAN.checks) : TELEGRAM_COPY.mockApproved(mocks);
  return call(token, "sendMessage", { chat_id: chatId, text });
}

/** For /admin/payments: is the owner's chat set, so bot requests reach him in Telegram too? */
export function adminChatConfigured(): boolean {
  return Boolean(getEnv().TELEGRAM_ADMIN_CHAT_ID);
}

/** A short alert to the owner's Telegram (TELEGRAM_ADMIN_CHAT_ID), e.g. the AI provider refusing for billing. */
export async function tellOwner(text: string): Promise<boolean> {
  const env = getEnv();
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_ADMIN_CHAT_ID) return false;
  return call(env.TELEGRAM_BOT_TOKEN, "sendMessage", { chat_id: env.TELEGRAM_ADMIN_CHAT_ID, text });
}
