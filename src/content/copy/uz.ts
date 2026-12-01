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
  /** The one-time top block (shown only before the first purchase). */
  trialTitle: "Birinchi marta? Sinab ko’ring",
  trialOnce: "Faqat bir marta",
  /** The group below it. */
  packagesTitle: "Paketlar",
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
    { src: "/paywall/result-part2.webp", alt: "Namuna natija: Part 2, ball 2, uchala savolga javob berilgan" },
    { src: "/paywall/result-skills.webp", alt: "Namuna natija: ko’nikmalar bo’yicha daraja va javob matnidagi tuzatishlar" },
  ],
  resultCaption: "Namuna natija",
  /** Screen-reader label of each dot: "1-rasm" … */
  resultDot: (n: number) => `${n}-rasm`,

  compareTitle: "Offline mock bilan solishtiring",
  compareColumns: { label: "", cefro: "CEFRO", offline: "Offline mock" },
  /** {cefroPrice} = the cheapest price per mock in "Paketlar" now; {offlinePrice} = PRICING.offlineMockPrice. */
  compareRows: [
    // Same shape in both columns, each value short enough for one line on a phone.
    { label: "Bitta mock narxi", cefro: "{cefroPrice} so’mdan", offline: "{offlinePrice} so’m" },
    { label: "Natija qachon tayyor", cefro: "2–3 daqiqada", offline: "Bir necha kunda" },
    { label: "Nimani olasiz", cefro: "Ball, xatolar, keyingi dars", offline: "Asosan faqat ball" },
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

/** The admin panel's cost and credits sections (/admin, ADMIN_EMAILS only). */
export const ADMIN_COPY = {
  spendTitle: "AI xarajatlari",
  today: "Bugun",
  month: "Shu oy",
  limit: (usd: string) => `Kunlik chegara: ${usd}`,
  scoringsToday: "Bugungi baholashlar",
  topUsersTitle: "Eng ko’p xarajat (shu oy)",
  topUsersEmpty: "Bu oy hali xarajat yo’q.",
  deletedAccount: "o’chirilgan hisob",
  calls: (n: number) => `${n} ta so’rov`,
  spendNote: "Narxlar taxminiy: tokenlar soni × src/server/evaluation/pricing.ts dagi narx. Aniq hisob AI provayderlari kabinetida.",

  killTitle: "Favqulodda to’xtatish",
  killOn: "Baholash to’xtatilgan: yangi javob va yangi mock qabul qilinmaydi.",
  killOff: "Baholash ishlayapti.",
  killEnv: "Vercel’dagi AI_KILL_SWITCH yoqilgan: u o’chirilmaguncha baholash to’xtab turadi.",
  killTurnOn: "Baholashni to’xtatish",
  killTurnOff: "Baholashni qayta yoqish",
  killConfirm: "Hamma uchun baholash to’xtatilsinmi?",

  creditsTitle: "Mock qo’shish",
  creditsHelp: "O’quvchi Telegram’da yuborgan foydalanuvchi kodini yozing (8 ta belgi).",
  codeLabel: "Foydalanuvchi kodi",
  mocksLabel: "Mocklar soni",
  add: "Qo’shish",
  added: (n: number, email: string, left: string) => `${email}: +${n} mock qo’shildi. Endi ${left}.`,
  badCode: "Foydalanuvchi kodi 8 ta harf yoki raqamdan iborat bo’ladi.",
  badAmount: `Mocklar soni 1 dan 1000 gacha bo’lsin (ayirish uchun minus bilan).`,
  codeNotFound: "Bu kod bilan hisob topilmadi.",
  codeAmbiguous: "Bu kod bir nechta hisobga mos keldi. Telegram’da to’liq emailni so’rang.",
  ownerOnly: "Bu amal faqat ADMIN_EMAILS’dagi hisoblar uchun.",
  network: "Bo’lmadi. Internetni tekshirib, qayta urinib ko’ring.",
} as const;

/**
 * Feedback labels (domain/evaluation/mistake-titles.ts): the skill names and the FIXED list of mistake titles. The
 * evaluator is told to name every repeated mistake with one of these titles exactly; anything else it writes (and every
 * result stored before) is mapped onto this list by keywords, so the student only ever sees these titles.
 */
export const SKILL_NAMES = {
  grammar: "Grammatika",
  vocabulary: "So’z boyligi",
  pronunciation: "Talaffuz",
  fluency: "Ravonlik",
  cohesion: "Bog’lanish",
  /** Older results (schema 1–2). */
  fluency_coherence: "Ravonlik va izchillik",
  task_achievement: "Topshiriqni bajarish",
} as const;

/** The same, short, for the narrow skill chart on phones. */
export const SKILL_SHORT_NAMES = {
  grammar: "Gramm.",
  vocabulary: "So’z",
  pronunciation: "Talaff.",
  fluency: "Ravon.",
  cohesion: "Bog’l.",
} as const;

export const MISTAKE_TITLES = [
  { id: "verb_tense", type: "grammar", title: "Fe’l zamoni", keys: ["tense", "past", "present", "future", "perfect", "zamon"] },
  { id: "verb_form", type: "grammar", title: "Fe’l shakli", keys: ["verb form", "-ing", "infinitive", " to ", "gerund", "base form", "shakl"] },
  { id: "subject_verb", type: "grammar", title: "Ega va kesim moslashuvi", keys: ["-s", "he/she/it", "agreement", "third person", "subject", "moslash"] },
  { id: "articles", type: "grammar", title: "Artikllar (a, an, the)", keys: ["article", "a/an", " the", "artikl"] },
  { id: "prepositions", type: "grammar", title: "Predloglar", keys: ["preposition", "in/on/at", "predlog"] },
  { id: "plurals", type: "grammar", title: "Ko’plik shakli", keys: ["plural", "countable", "uncountable", "ko’plik"] },
  { id: "word_order", type: "grammar", title: "So’z tartibi", keys: ["word order", "order", "question form", "tartib"] },
  { id: "pronouns", type: "grammar", title: "Olmoshlar", keys: ["pronoun", "olmosh"] },
  { id: "comparatives", type: "grammar", title: "Qiyoslash shakllari", keys: ["comparative", "superlative", "more ", "-er", "qiyos"] },
  { id: "conditionals", type: "grammar", title: "Shart gaplar", keys: ["conditional", "if ", "shart"] },
  { id: "sentence_structure", type: "grammar", title: "Gap tuzilishi", keys: ["sentence", "clause", "missing verb", "fragment", "gap tuzil"] },
  { id: "word_choice", type: "vocabulary", title: "So’z tanlash", keys: ["word choice", "wrong word", "meaning", "so’z tanla", "collocation"] },
  { id: "word_form", type: "vocabulary", title: "So’z shakli", keys: ["word form", "adjective", "adverb", "noun form", "so’z shakl"] },
  { id: "repetition", type: "vocabulary", title: "Bir xil so’zni takrorlash", keys: ["repeat", "repetition", "same word", "takror"] },
  { id: "linking_words", type: "vocabulary", title: "Bog’lovchi so’zlar", keys: ["linking", "linker", "connector", "because", "however", "bog’lovchi"] },
] as const;

/** When no title matches: one per type. */
export const MISTAKE_FALLBACK = { grammar: "Grammatik xato", vocabulary: "So’z ishlatish xatosi" } as const;

/*
 * PLACEHOLDERS: everything Umid still has to confirm or fill (30 Nov).
 *
 *  Config (src/config/pricing.ts, not this file)
 *   1. Prices and later prices: trial 4 900; 1 ta mock 9 900 (no later price); 5 ta mock 39 900 (later 50 000);
 *      10 ta mock 69 900 (later 90 000). After offerEndsAt the 5-pack costs 10 000 a mock, MORE than 1 ta mock at 9 900:
 *      set a later price for 1 ta mock (or lower the 5-pack's) before 31 Dec so the per-mock price still goes down.
 *   2. offerEndsAt 2026-12-31 (Asia/Tashkent): the real end date.
 *   3. The Cefrobot bot must answer /start <packageId>-<userCode> (sinov, bitta, tezkor, jiddiy).
 *
 *  Copy in this file
 *   4. PRICING_COPY: every string; the claims "taxminan 15 daqiqa", "bir necha daqiqada", "Qaysi darsni takrorlash
 *      kerakligi ko’rsatiladi"; the comparison table (filled 1 Dec: offline 50 000 so’m from Umid; "Odatda bir necha kun" and "Ko’pincha faqat ball" to confirm).
 *   5. PRICING_COPY.resultImages: the three example result screens and their alt text (student's permission).
 *   6. COST_COPY: the paused, budget and account messages and the lock titles.
 *   7. CREDITS_COPY: no mocks / no retries messages, the retry notes ("N ta qayta urinish qoldi",
 *      "1 mock → 4 ta qayta urinish"), the lesson 8 note, the profile card wording.
 *   8. ADMIN_COPY: all admin panel wording (only admins see it).
 *   9. SKILL_NAMES and SKILL_SHORT_NAMES: Grammatika, So’z boyligi, Talaffuz, Ravonlik, Bog’lanish and the short forms.
 *  10. MISTAKE_TITLES and MISTAKE_FALLBACK: the fixed list of mistake titles (and the keywords that map old English names).
 *
 *  Numbers to confirm (environment, Vercel)
 *  11. DAILY_SPEND_LIMIT_USD (default 10), LIMIT_ATTEMPTS_GLOBAL_HOUR (now 60), ADMIN_EMAILS (who sees spend and the
 *      kill switch), AI_KILL_SWITCH (off).
 *  12. Model prices in src/server/evaluation/pricing.ts: gemini-3.8-flash and gpt-4o-transcribe are unverified;
 *      claude-opus-5-5 is the Anthropic list price.
 */
