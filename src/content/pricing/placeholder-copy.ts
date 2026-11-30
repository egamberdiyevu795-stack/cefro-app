/*
 * PLACEHOLDER COPY for the paywall (/pricing). Draft Uzbek wording so the screen works; Umid replaces every string in
 * this file with his own. Nothing else needs to change when he does. Prices and package names are NOT here: they are only
 * in src/config/pricing.ts. Strings in [square brackets] are blanks he must fill with real facts.
 */
const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"] as const;

export const PRICING_COPY = {
  /** The page's small grey first line. */
  eyebrow: "Part 2 darslari — bepul.",
  title: "Mock imtihon paketlari",
  subtitle: "Imtihondagidek to’liq mock. Natijani bir necha daqiqada olasiz.",
  /** The grey pill: "<offer> · <date>gacha". The date is written from offerEndsAt in src/config/pricing.ts. */
  offerPill: (date: { day: number; month: number }) => `Ilk foydalanuvchilar narxi · ${date.day} ${MONTHS[date.month - 1] ?? ""}gacha`,
  listLabel: "Paketni tanlang",
  recommended: "Tavsiya",
  mocksCount: (n: number) => `${n} ta mock`,
  somAmount: (amount: string) => `${amount} so’m`,
  perMock: (amount: string) => `Har bir mock ${amount} so’m`,
  /** Screen-reader text after the crossed-out later price (a screen reader skips strikethrough). */
  laterPriceSr: (amount: string) => `keyinchalik ${amount} so’m`,

  eachMockTitle: "Har bir mockda",
  eachMockItems: [
    "Imtihondagidek 4 qism, taxminan 15 daqiqa",
    "Javobingizning ovozi va matni tekshiriladi",
    "Qaysi darsni takrorlash kerakligi ko’rsatiladi",
    "Natija bir necha daqiqada tayyor",
  ],

  resultTitle: "Natija qanday ko’rinadi",
  /** Real example result screens (anonymised, with the student's permission), in swipe order. Files: public/paywall/. */
  resultImages: [
    { src: "/paywall/result-overview.webp", alt: "Namuna natija: umumiy daraja B1, speaking 49 / 75 va to’rtta qism bahosi" },
    { src: "/paywall/result-part2.webp", alt: "Namuna natija: Part 2, ball 4, uchala savolga javob berilgan" },
    { src: "/paywall/result-skills.webp", alt: "Namuna natija: ko’nikmalar bo’yicha daraja va javob matnidagi tuzatishlar" },
  ],
  resultCaption: "Namuna natija",
  /** Screen-reader label of each dot: "1-rasm" … */
  resultDot: (n: number) => `${n}-rasm`,

  compareTitle: "Offline mock bilan solishtiring",
  compareColumns: { label: "", cefro: "CEFRO", offline: "Offline mock" },
  compareRows: [
    { label: "Narxi", cefro: "[to’ldiriladi]", offline: "[to’ldiriladi]" },
    { label: "Natijani kutish", cefro: "[to’ldiriladi]", offline: "[to’ldiriladi]" },
    { label: "Fikr-mulohaza", cefro: "[to’ldiriladi]", offline: "[to’ldiriladi]" },
  ],

  buy: "Telegram orqali sotib olish",
  /** The grey note under the disabled button while the bot username is empty. */
  buyUnavailable: "Sotib olish hozircha ochilmagan. Tez orada.",

  /** Footer link ("Narxlar") and the result page's link ("Yana mock"). */
  pricingLink: "Narxlar",
  anotherMock: "Yana mock",
  back: "Orqaga",
} as const;
