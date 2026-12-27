/**
 * The Uzbek text of three things, in ONE place for the owner to approve or rewrite (12 Dec):
 *  1. What is free today, said before a student taps a part: the "Sizga bepul" card on Mashq, and the small label on every
 *     part card and Home tile.
 *  2. The invite under a finished lesson (lessons 2, 4 and each part's last).
 *  3. The share button ("Do‘stga yuborish") that opens the phone's share menu (Telegram is in it), with copy as the fallback.
 *
 * DRAFT: every string here is Claude's first draft. When the owner approves or rewrites a string, delete its key from DRAFT_KEYS.
 */
import { examPartLabel, type ExamPartId } from "@/domain/speaking/exam-part";

/** "Part 2", "Part 1.1 va Part 2", "Part 1.1, Part 1.2 va Part 3". */
export function partsList(parts: readonly ExamPartId[]): string {
  const labels = parts.map((p) => examPartLabel(p));
  if (labels.length <= 1) return labels.join("");
  return `${labels.slice(0, -1).join(", ")} va ${labels[labels.length - 1]}`;
}

export const OFFER_COPY = {
  // 1. The "Sizga bepul" card on Mashq (above the mock card).
  freeTitle: (parts: readonly ExamPartId[]) => `Sizga bepul: ${partsList(parts)} mock`,
  freeBody: (left: number) => `Bugun ${left} ta urinishingiz bor. Javobingizni sun’iy intellekt baholaydi va darajangizni ko‘rsatadi. Eng asosiysi, ballingizni qanday qilib tezda ko‘tarishni ham o‘rgatadi.`,
  freeHow: (timing: string) => `${timing}. Boshlaganingizda telefon mikrofonga ruxsat so‘raydi: «Ruxsat berish»ni bosing.`,
  freeButton: (part: ExamPartId) => `Bepul ${examPartLabel(part)}ni boshlash`,
  usedTitle: (parts: readonly ExamPartId[]) => `Bugungi bepul ${partsList(parts)} mock ishlatildi`,
  usedBody: (perDay: number) => `Ertaga yana ${perDay} ta bepul urinish ochiladi. Shu orada darslarni davom ettiring: ular doim bepul.`,
  usedButton: "Darslarga o‘tish",
  telegramBody: "Ochish uchun Telegram orqali kiring. Bu bir daqiqa oladi.",
  telegramButton: (part: ExamPartId) => `${examPartLabel(part)}ni boshlash`,
  noneTitle: "Hozir bepul: barcha darslar",
  noneBody: "Javobingizni AI tekshirishi esa pullik.",
  paidLine: (parts: readonly ExamPartId[]) => `${partsList(parts)}: AI tekshiruvi pullik.`,
  pricingLink: "Narxlar",

  // 1. The small label on each part card (Mashq) and each part tile (Home).
  badgeFree: (left: number) => `Bepul · bugun ${left} ta`,
  badgeUsed: "Bugun ishlatildi",
  badgeTelegram: "Bepul · Telegram orqali",
  /** 27 Dec: checks the student has. Umid approved the shape ("Obuna · 7 ta qoldi"). */
  badgePlan: (left: number) => `Obuna · ${left} ta qoldi`,
  badgeOwn: (left: number) => `${left} ta tekshiruv`,
  badgePaid: "Pullik",
  tileFreeLine: (left: number) => `Bugun ${left} ta bepul urinish`,
  // 15 Dec (owner): students read "Pullik paketda ochiladi" as "the lessons are paid". It is the AI check that is paid.
  tilePlanLine: "Obuna bilan ochiq",
  tilePaidLine: "AI tekshiruv pullik",
  tileLessonsLink: "Bu qismning darslari →",

  // 2. The invite under a finished lesson. {every} = friends per free full mock (Admin → New users).
  lessonInviteTitle: "Darslar foydali bo‘lyaptimi? Do‘stingizga ham yuboring😉",
  lessonInviteRule: (every: number) => `Har ${every} ta do‘stingiz qo‘shilib, birinchi javobini yuborsa, sizga 1 ta to‘liq mock sovg‘a.`,

  // 3. The share button and the message it sends (the link is added after it).
  shareButton: "Do‘stga yuborish",
  shareSent: "Yuborildi",
  shareTitle: "CEFRO",
  shareText: "Men CEFRO’da Multilevel speaking’ga tayyorlanyapman. Juda foydali ekan:",
} as const;

/** Approved by the owner on 12 Dec (his words; "balingizni" written "ballingizni", apostrophes as ‘ and ’). */
const APPROVED: readonly (keyof typeof OFFER_COPY)[] = ["freeTitle", "freeBody", "freeHow", "lessonInviteTitle", "shareText"];

/** Every other key above is still Claude's draft, waiting for the owner. */
export const DRAFT_KEYS: readonly (keyof typeof OFFER_COPY)[] = (Object.keys(OFFER_COPY) as (keyof typeof OFFER_COPY)[]).filter((k) => !APPROVED.includes(k));
