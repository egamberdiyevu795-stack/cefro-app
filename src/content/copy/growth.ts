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

  // The honesty card after the first scored result.
  honestyTitle: "Nega CEFRO hozir bepul?",
  honestyBody: "Biz hozir yangi o’quvchilar bilan tanishyapmiz va mahsulotni sizning fikrlaringiz bilan yaxshilayapmiz. Foydali bo’lsa, do’stlaringizga ham ayting.",
  honestyCopy: "Taklif havolasini nusxalash",
  honestyLink: "Nega bepul?",

  // The "Nega bepul?" page (/nega-bepul).
  whyTitle: "Nega bepul?",
  whyIntro: "Qisqa va ochiq javob.",
  whyParagraphs: [
    "Har bir baholangan javob bizga haqiqiy pul turadi: ovozni matnga aylantirish va AI baholash pullik xizmatlar.",
    "Hozir CEFRO yangi: biz uni birinchi o’quvchilar bilan sinab, nima ishlashini va nima ishlamasligini o’rganyapmiz.",
    "Shuning uchun boshlash uchun to’lov yo’q. Kelajakda to’liq mocklar pullik bo’lishi mumkin; bunda avval kelgan o’quvchilarga adolatli munosabatda bo’lamiz.",
    "Sizdan bitta narsa kerak: haqiqiy fikr. Nima yoqdi, nima tushunarsiz bo’ldi, nima xato baholandi: bizga yozing.",
  ],
  whyBack: "Bosh sahifaga qaytish",
  whyLinkDashboard: "Nega bepul?",

  // Feedback: 0–10 and an optional comment.
  feedbackPart2Question: "Part 2 darslari sizga qanchalik foydali bo’ldi?",
  feedbackMockQuestion: "Mock imtihon natijasi sizga qanchalik foydali bo’ldi?",
  feedbackScale: { low: "0 — umuman foydasiz", high: "10 — juda foydali" },
  feedbackScoreLabel: (n: number) => `${n} dan 10`,
  feedbackComment: "Xohlasangiz, izoh qoldiring",
  feedbackCommentHint: "Nima yoqdi yoki nimani yaxshilash kerak?",
  feedbackSend: "Yuborish",
  feedbackSending: "Yuborilmoqda…",
  feedbackThanks: "Rahmat! Fikringiz yuborildi.",
  feedbackError: "Yuborib bo’lmadi. Internetni tekshirib, qayta urinib ko’ring.",
  feedbackPickScore: "Avval 0 dan 10 gacha baho tanlang.",

  // "Fikr bildirish": the quiet link to the Telegram bot, after results and on the dashboard.
  feedbackLink: "Fikr bildirish",
} as const;

/** Keys of GROWTH_COPY that are still the first draft (to be replaced by the owner's Uzbek texts). */
export const PLACEHOLDER_KEYS = Object.keys(GROWTH_COPY) as (keyof typeof GROWTH_COPY)[];
