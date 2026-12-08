/**
 * ALL the Uzbek student-facing text of the growth work in ONE place: the invite card, the honesty card, the "Nega bepul?"
 * page, the feedback questions and the "Fikr bildirish" link.
 *
 * PLACEHOLDERS: every string in this file is a first draft written to make the screens work. The owner's own Uzbek drafts
 * replace them here, and nowhere else (the components import this object only). `PLACEHOLDER_KEYS` lists every key that is
 * still a draft, so nothing is forgotten: when a text is replaced, delete its key from that list.
 *
 * The admin pages are English (owner's choice) and keep their words in the page files, not here.
 */
import { telegramUrl } from "@/domain/access";
import { PRICING } from "@/config/pricing";

/** "Fikr bildirish": the CEFRO Telegram bot (the same bot the buy button opens). */
export const FEEDBACK_TELEGRAM_URL = telegramUrl(PRICING.botUsername);

export const GROWTH_COPY = {
  // The invite card (profile page and dashboard): a personal link, the "N/5 do’st" counter.
  inviteTitle: "Do’stlaringizni taklif qiling",
  /** "2/5 do’st". */
  inviteCounter: (n: number, every: number) => `${n}/${every} do’st`,
  inviteRule: (every: number) => `Ro’yxatdan o’tib, birinchi javobini yuborgan har ${every} ta do’stingiz uchun 1 ta to’liq mock sovg’a qilamiz.`,
  inviteSignedUp: (signedUp: number, scored: number) => `${signedUp} ta do’st ro’yxatdan o’tgan, ${scored} tasi birinchi javobini yuborgan.`,
  inviteEarned: (n: number) => `Siz ${n} ta to’liq mock oldingiz.`,
  inviteCopy: "Havolani nusxalash",
  inviteCopied: "Nusxalandi",
  inviteCopyByHand: "Havolani qo’lda nusxalang",
  inviteLinkLabel: "Sizning havolangiz",

  // The honesty pop-up after the first scored result (Umid's approved text, 8 Dec, word for word).
  honestyTitle: "Nega CEFRO bepul?",
  honestyBody: "CEFRO hozir bepul. Bitta iltimos: foydali bo‘lsa, do‘stingizga yuboring.",
  honestyCopy: "Havolani nusxalash",
  honestyLink: "Nega bepul?",

  // "Nega bepul?" (inside the pop-up, and the /nega-bepul page). Umid's approved text, 8 Dec, word for word. {n} = invites per mock.
  whyTitle: "Nega CEFRO bepul?",
  whyIntro: "",
  whyParagraphs: [
    "CEFRO hozir sinov bosqichida. Darslarni CEFRO asoschisi — Multileveldan C1 natija olgan ingliz tili o‘qituvchisi tayyorlagan.",
    "Hozircha darslar bepul, chunki men sizning fikringiz yordamida yaxshilanmoqchiman.",
    "Mock imtihonlar soni cheklangan: har bir javobni sun’iy intellekt baholaydi va bu pul turadi.",
  ],
  whyAsk: "Evaziga ikkita iltimosim bor:",
  whyRequests: (n: number) => [
    "Halol fikr bildiring: nima yoqdi, nima tushunarsiz bo‘ldi.",
    `Foydali bo‘lsa, do‘stlaringizga yuboring. Agar ${n} ta do‘stingiz qo‘shilsa, sizga 1 ta bepul mock beramiz.`,
  ],
  whyPrivacy: "Javoblaringiz faqat CEFRO’ni yaxshilash uchun ishlatiladi.",
  whyBack: "Bosh sahifaga qaytish",
  whyLinkDashboard: "Nega bepul?",

  // Feedback pop-up: 0–10 and an optional comment (Umid's approved text, 8 Dec). The same question after the Part 2 lessons and
  // after a full mock result.
  feedbackPart2Question: "CEFRO’ni do‘stingizga tavsiya qilasizmi?",
  feedbackMockQuestion: "CEFRO’ni do‘stingizga tavsiya qilasizmi?",
  feedbackScale: { low: "0", high: "10" },
  feedbackScoreLabel: (n: number) => `${n} dan 10`,
  feedbackComment: "Nimani yaxshilasak bo‘ladi? (ixtiyoriy)",
  feedbackCommentHint: "",
  feedbackSend: "Yuborish",
  feedbackSending: "Yuborilmoqda…",
  feedbackThanks: "Rahmat! Fikringiz yuborildi.",
  feedbackError: "Yuborib bo’lmadi. Internetni tekshirib, qayta urinib ko’ring.",
  feedbackPickScore: "Avval 0 dan 10 gacha baho tanlang.",

  // The 5-star rating at the end of every lesson (approved 8 Dec). One tap, optional.
  lessonRatingQuestion: "Bu dars qanchalik foydali bo‘ldi?",
  lessonRatingStar: (n: number) => `${n} yulduz`,
  lessonRatingThanks: "Rahmat!",

  // "Fikr bildirish": the quiet link to the Telegram bot, after results and on the dashboard.
  feedbackLink: "Fikr bildirish",
} as const;

/**
 * Keys of GROWTH_COPY that are still the first draft. The honesty pop-up, "Nega bepul?", the feedback question and the lesson
 * rating are Umid's approved text (8 Dec); the invite card, the button states and the messages are still drafts.
 */
const APPROVED = new Set<keyof typeof GROWTH_COPY>([
  "honestyTitle", "honestyBody", "honestyCopy", "honestyLink", "whyTitle", "whyIntro", "whyParagraphs", "whyAsk", "whyRequests", "whyPrivacy",
  "feedbackPart2Question", "feedbackMockQuestion", "feedbackScale", "feedbackComment", "feedbackCommentHint", "lessonRatingQuestion",
]);
export const PLACEHOLDER_KEYS = (Object.keys(GROWTH_COPY) as (keyof typeof GROWTH_COPY)[]).filter((k) => !APPROVED.has(k));
