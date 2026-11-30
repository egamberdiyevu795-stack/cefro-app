/*
 * THE Uzbek UI copy file for the paywall (/pricing), credits, cost control, the admin panel's spend section and the
 * feedback labels (Latin script). PLACEHOLDER wording so the screens work; Umid replaces any string here and nothing else
 * needs to change. Prices and package names are NOT here: they are only in src/config/pricing.ts. Strings in
 * [square brackets] are blanks he must fill with real facts. The full placeholder list is at the end of this file.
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
    { src: "/paywall/result-overview.webp", alt: "Namuna natija: umumiy daraja B2, speaking 61 / 75 va to’rtta qism bahosi" },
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

/** Cost control (server/cost/ai-cost.ts): why new scoring is refused. Polite, no blame, says when to come back. */
export const COST_COPY = {
  /** The owner's emergency stop (AI_KILL_SWITCH or the switch on /admin). */
  paused: "Baholash hozircha vaqtincha to’xtatilgan. Iltimos, birozdan keyin qayta urinib ko’ring. Yozuvingiz saqlanmadi va hech narsa hisobingizdan yechilmadi.",
  /** Today's AI budget (DAILY_SPEND_LIMIT_USD) is used up. */
  budgetReached: "Bugun baholash juda ko’p bo’ldi va kunlik chegaraga yetdik. Iltimos, ertaga qayta urinib ko’ring. Yozuvingiz saqlanmadi va hech narsa hisobingizdan yechilmadi.",
  /** Any AI scoring needs a signed-in account. */
  accountRequired: "Javobingizni baholash uchun hisobingizga kiring yoki ro’yxatdan o’ting. Bu bepul.",
  /** Titles of the locked screen before recording. */
  pausedTitle: "Baholash vaqtincha to’xtatilgan",
  budgetTitle: "Bugungi baholash tugadi",
  accountTitle: "Baholash uchun hisob kerak",
  /** The grey line under them. */
  waitHint: "Darslar bepul va cheklovsiz: kutayotganingizda ularni o’qishingiz mumkin.",
} as const;

/** Credits (domain/credits.ts): the mock balance and the retry balance. */
export const CREDITS_COPY = {
  /** A new mock with 0 mock credits. */
  noMocks: "Mock imtihon uchun mock qolmadi. Yangi mocklarni “Narxlar” sahifasida olishingiz mumkin.",
  noMocksTitle: "Mock qolmadi",
  noRetriesTitle: "Qayta urinish qolmadi",
  /** The black button of the "no mocks" lock: opens /pricing. */
  seePrices: "Narxlarni ko’rish",
  /** A retry of a mock answer with 0 retries and 0 mock credits to turn into retries. */
  noRetries: "Qayta urinishlar tugadi. Yangi mock olsangiz, 1 mock o’rniga 4 ta qayta urinish olasiz.",
  /** Next to "Shu maqsad bilan qayta urinish": the retries left. */
  retriesLeft: (n: number) => `${n} ta qayta urinish qoldi`,
  /** Next to the button when no retry is left but a mock credit will be turned into 4. */
  retryConverts: "1 mock → 4 ta qayta urinish",
  /** Next to the button when nothing is left. */
  retryNone: "Qayta urinish qolmadi",
  /** The lesson 8 retest: its one free scoring is used. */
  lesson8Used: "8-darsning bepul testi ishlatilgan. Bu javob kunlik mashqdan hisoblanadi.",
  /** Profile: the user code and the balances. */
  profileTitle: "Hisobingiz",
  userCodeLabel: "Foydalanuvchi kodingiz",
  userCodeHelp: "To’lov yoki yordam uchun Telegramda shu kodni yuboring.",
  mocksLabel: "Mocklar",
  retriesLabel: "Qayta urinishlar",
} as const;
