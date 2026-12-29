/*
 * THE Uzbek UI copy file for the paywall (/pricing), credits, cost control, the admin panel's spend section and the
 * feedback labels (Latin script). PLACEHOLDER wording so the screens work; Umid replaces any string here and nothing else
 * needs to change. Prices and package names are NOT here: they are only in src/config/pricing.ts. Strings in
 * [square brackets] are blanks he must fill with real facts. The full placeholder list is at the end of this file.
 */
import { LESSONS_FREE, MOCK_PRICE, PLAN } from "@/config/pricing";

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"] as const;

/** "5 000 so‘m": the price of one full mock, from the one price file. */
const MOCK_PRICE_TEXT = `${String(MOCK_PRICE).replace(/\B(?=(\d{3})+$)/g, " ")} so‘m`;
const PLAN_PRICE_TEXT = `${String(PLAN.price).replace(/\B(?=(\d{3})+$)/g, " ")} so‘m`;

/**
 * The plan screen (`/pricing`, owner decisions 11 Dec 2026). Numbers come from src/config/pricing.ts.
 * DRAFT (Claude, 11 Dec), waiting for Umid's approval: every string below except `resultImages`, `pricingLink`,
 * `anotherMock` and `back`, which were approved before.
 */
export const PRICING_COPY = {
  title: "CEFRO obunasi",
  subtitle: "Javoblaringizni AI tekshiradi. Istalgan partni o‘zingiz tanlaysiz.",
  /** "19 000 so’m" and "30 kun" next to it. */
  somAmount: (amount: string) => `${amount} so‘m`,
  forDays: (days: number) => `${days} kun`,
  includesTitle: "Obunada nima bor",
  includes: (plan: { days: number; mocks: number; checks: number }) => [
    `${plan.checks} ta AI tekshiruv: Part 1.1, 1.2, 2 yoki 3, o‘zingiz tanlaysiz`,
    ...(LESSONS_FREE ? [] : [`Barcha darslar ${plan.days} kun ochiq: Part 1.1, 1.2, 2 va 3`]),
    `${plan.mocks} ta to‘liq mock imtihon: imtihondagidek 4 qism, AI ball va xatolarni ko‘rsatadi`,
    "Har mockdan keyin qaysi darsni takrorlash kerakligi ko‘rsatiladi",
  ],
  /** Said before the buy button: what is not used ends with the 30 days, and nothing is charged again by itself. */
  planEnds: (days: number) => `Tekshiruvlarni ${days} kun ichida ishlating, keyin ular yonadi. Mocklar yonmaydi. Pul o‘zi qayta yechilmaydi.`,
  /** Why the student is here (`?sabab=`): the 10 free days ended, no mock left, or no single answer left. */
  reasons: {
    darslar: {
      title: "Bepul kirish tugadi",
      text: "Darslarni davom ettirish uchun obunani oling. Natijalaringiz va darsdagi joyingiz saqlanib qoladi.",
    },
    mock: {
      title: "Mock qolmadi",
      /** A student who never had a mock: nothing "ran out". approved by Umid 26 Dec. */
      firstTitle: "To’liq mock pullik",
      text: "Bitta mock oling yoki obunani tanlang: unda 2 ta mock va AI tekshiruvlar bor.",
    },
    balans: {
      title: "Bu partda AI tekshiruv pullik",
      text: "Obuna bilan istalgan partni AI tekshiradi.",
    },
  },
  /** The grey line under the title: where the student stands now. */
  trialLeft: (days: number) => `Bepul kirish: yana ${days} kun`,
  // Home, the free-trial pill and its sheet (owner approved the wording, 14 Dec).
  trialPill: (days: number) => `Bepul sinov: yana ${days} kun`,
  trialSheetTitle: (days: number) => `${days} kunlik bepul sinov`,
  trialSheetOpen: (until: string) => `Hamma darslar ${until}gacha bepul ochiq.`,
  trialSheetAfter: "Keyin darslar yopiladi, lekin progressingiz saqlanadi.",
  trialSheetPrice: (price: string, days: number, mocks: number) => `Davom ettirish: ${days} kun — ${price} (${mocks} ta mock bilan).`,
  trialSheetContinue: "Darsni davom ettirish",
  trialSheetPrices: "Narxlar",
  trialSheetClose: "Yopish",
  /** "10-yanvar". */
  dayMonth: (date: { day: number; month: number }) => `${date.day}-${MONTHS[date.month - 1] ?? ""}`,
  planActive: (date: { day: number; month: number }) => `Obunangiz ${date.day}-${MONTHS[date.month - 1] ?? ""}gacha faol`,
  /** The Darslar tab's line about the trial or the plan, and the free mock for finishing a part. */
  bannerLocked: "Bepul kirish tugadi. Darslarni davom ettirish uchun obuna kerak.",
  bannerSeePlan: "Obunani ko‘rish",
  freeMockTitle: "🎁 Bepul mock ochildi",
  freeMockText: "Bitta partning barcha darslarini tugatdingiz. Endi imtihondagidek to‘liq mockni bepul topshiring.",
  freeMockButton: "Mockni boshlash",
  stepsTitle: "Qanday sotib olinadi",
  steps: [
    "Sotib olish tugmasini bosing: Telegram’da CEFRO boti ochiladi.",
    // DRAFT (Claude, 14 Dec): the bot now shows the card at once (server/telegram/payment-card.ts).
    "Botda «Start» tugmasini bosing: bot karta raqamini darhol ko‘rsatadi.",
    "To‘lab, chek rasmini botga yuboring. Admin tasdiqlagach, obuna darhol ochiladi.",
  ],
  /** While only mocks are sold (LESSONS_FREE): the same steps without the word "obuna". */
  mockSteps: [
    "Sotib olish tugmasini bosing: Telegram’da CEFRO boti ochiladi.",
    "Botda «Start» tugmasini bosing: bot karta raqamini darhol ko‘rsatadi.",
    "To‘lab, chek rasmini botga yuboring.",
  ],
  buy: "Telegram orqali sotib olish",
  // DRAFT (Claude, 14 Dec, from Umid's points): one mock on its own.
  mockTitle: "Faqat mock kerakmi?",
  mockName: "To‘liq mock imtihon",
  mockBenefits: [
    "Imtihondagidek: 4 qism, xuddi imtihon formatida",
    "Har partda nega 5 emas, 4 olganingizni aniq ko‘rsatadi",
    "Xatongizni qaysi dars tuzatishini aytadi va o‘sha darsga yo‘naltiradi",
    "Imtihondagi baholash mezonlari asosida tekshiriladi",
  ],
  // Owner approved, 14 Dec: the founder's own result as a fact, not a promise (to be replaced by students' real results).
  mockFounderNote: "Asoschimizning tajribasi: mock — 62, imtihon — 65",
  mockBuy: (n: number) => `${n} ta mockni sotib olish`,
  mockNote: (n: number) => `${LESSONS_FREE ? "Hisobingizga" : "Darslar ochilmaydi, hisobingizga"} faqat ${n} ta mock qo‘shiladi.`,
  // 15 Dec (owner): how many mocks, with − and +.
  mockCount: "Nechta mock?",
  mockCountLess: "Bitta kamroq",
  mockCountMore: "Bitta ko‘proq",
  /** From 4 mocks the plan costs less (and opens the lessons): said, not hidden. */
  mockPlanHint: (n: number, price: string, planPrice: string, planMocks: number, planChecks: number) =>
    `${n} ta mock ${price} so‘m. Obuna ${planPrice} so‘m: ${planMocks} ta mock va ${planChecks} ta AI tekshiruv.`,
  /** Not signed in: the plan is given to an account, so sign-up comes first. */
  signUp: "Hisob ochish",
  signUpNote: "Obuna hisobingizga beriladi. Avval hisob oching, keyin shu sahifaga qaytasiz.",
  /** The grey note under the disabled button while the bot username is empty. */
  buyUnavailable: "Sotib olish hozircha ochilmagan. Tez orada.",

  resultTitle: "Mock natijasi qanday ko’rinadi",
  /** The app's own demo result, in swipe order. Files: public/paywall/, taken by scripts/paywall-shots.mjs (again after a redesign). */
  resultImages: [
    { src: "/paywall/natija-ball.webp", alt: "Namuna natija: speaking 49 / 75, B1, maqsad 54 va eng oson ball: Part 1.1 dan yana 1 ball" },
    { src: "/paywall/natija-qismlar.webp", alt: "Namuna natija: to’rtta qismning har birida nechta ball olingani va maqsadgacha nechta qolgani" },
    { src: "/paywall/natija-part2.webp", alt: "Namuna natija: Part 2, 3 / 5 ball, 3-savol tashlab ketilgan va yodlash uchun gap" },
  ],
  resultCaption: "Namuna natija",
  /** Screen-reader label of each dot: "1-rasm" … */
  resultDot: (n: number) => `${n}-rasm`,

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
  accountRequired: "Javobingizni baholash uchun hisobingizga kiring yoki ro’yxatdan o’ting. Hisob ochish bepul.",
  /** Titles of the locked screen before recording. */
  pausedTitle: "Baholash vaqtincha to’xtatilgan",
  budgetTitle: "Bugungi baholash tugadi",
  accountTitle: "Baholash uchun hisob kerak",
  /** DRAFT (Umid to approve): Telegram login on and the account has not signed in with Telegram (server/access/access-store.ts). */
  telegramTitle: "Telegram orqali kiring",
  telegramNeeded: "Bepul baholash Telegram orqali kirgan hisoblarga beriladi. Bir marta Telegram orqali kiring va davom eting.",
  telegramButton: "Telegram orqali kirish",
  /** The grey line under them. */
  // DRAFT (Claude, 11 Dec): lessons are free for 10 days, then with the plan (no longer "cheklovsiz").
  waitHint: "Kutayotganingizda darslarni o‘qishingiz mumkin: ular bepul.",
} as const;

/** Credits (domain/credits.ts): the mock balance and the retry balance. */
export const CREDITS_COPY = {
  /** A new mock with 0 mock credits. */
  // DRAFT (Claude, 11 Dec): the one plan replaces the packages.
  // While the lessons are free the plan is not sold (LESSONS_FREE), so these two do not mention it.
  noMocks: LESSONS_FREE ? "Mock imtihon uchun mock qolmadi." : "Mock imtihon uchun mock qolmadi. Obunada 2 ta to‘liq mock bor.",
  noMocksTitle: "Mock qolmadi",
  /** Approved by Umid 26 Dec: one honest message everywhere a free AI check is missing, instead of "balans", "paket" and "ruxsat". */
  practiceTitle: "Hozir bepul AI tekshiruvi yo’q",
  /** Umid, 27 Dec, his words: a paid part names itself. `practiceTitle` stays where today's free try is used up. */
  partPaid: (part: string) => `${part} uchun AI tekshiruv pullik`,
  /** The full mock recommended on a paid part's screen, in a card of its own. DRAFT (27 Dec), except the title. */
  adviceTag: "Tavsiya",
  adviceOwned: (left: string | null, part: string) => `Sizda ${left ? `${left} ` : ""}mock bor. Unda 4 qism ham AI bilan tekshiriladi, ${part} ham.`,
  adviceButton: "Mock haqida",
  practicePaid: `Obunada ${PLAN.checks} ta AI tekshiruv bor, istalgan partga. Narxi: ${PLAN_PRICE_TEXT}, ${PLAN.days} kun.`,
  mockPaid: `Narxi: ${MOCK_PRICE_TEXT}. AI ballingizni aytadi va xatolaringizni ko’rsatadi.`,
  /** The free mock, before it is used (owner, 27 Dec: a gift, one time only, the next one costs money). DRAFT wording. */
  freeMockOnce: `Sizga sovg’a: 1 ta to’liq mock bepul. Bu imkoniyat faqat bir marta beriladi, keyingi mock narxi: ${MOCK_PRICE_TEXT}.`,
  mockBuy: "Mock sotib olish",
  mockNeedsAccount: "Mock uchun hisob kerak. Hisob ochish bepul.",
  noRetriesTitle: "Qayta urinish qolmadi",
  /** The black button of the "no mocks" lock: opens /pricing. */
  // DRAFT (Claude, 11 Dec).
  seePrices: LESSONS_FREE ? "Narxlar" : "Obunani ko‘rish",
  /** A retry of a mock answer with 0 retries and 0 mock credits to turn into retries. */
  noRetries: "Qayta urinishlar tugadi. Yangi mock olsangiz, 1 mock o’rniga 4 ta qayta urinish olasiz.",
  /** Next to "Shu maqsad bilan qayta urinish": the retries left. */
  retriesLeft: (n: number) => `${n} ta qayta urinish qoldi`,
  /** Under the retry button of a practice answer (approved with the drawing, 27 Dec). */
  checksLeftToday: (n: number) => `Bugun ${n} ta bepul tekshiruv qoldi`,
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
  /** Account: the running subscription's checks. */
  checksLabel: "AI tekshiruvlar",
  planLabel: "Obuna tugaydi",
  mocksLabel: "Mocklar",
  retriesLabel: "Qayta urinishlar",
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
 *   9. SKILL_NAMES and SKILL_SHORT_NAMES: Grammatika, So’z boyligi, Talaffuz, Ravonlik, Bog’lanish and the short forms.
 *  10. MISTAKE_TITLES and MISTAKE_FALLBACK: the fixed list of mistake titles (and the keywords that map old English names).
 *
 *  Numbers to confirm (environment, Vercel)
 *  11. DAILY_SPEND_LIMIT_USD (default 5), LIMIT_ATTEMPTS_GLOBAL_HOUR (now 300), ADMIN_EMAILS (who sees spend and the
 *      kill switch), AI_KILL_SWITCH (off).
 *  12. Model prices in src/server/evaluation/pricing.ts: gemini-3.8-flash and gpt-4o-transcribe are unverified;
 *      claude-opus-5-5 is the Anthropic list price.
 */

/**
 * The Telegram gate before lessons (owner, 13 Dec; /telegram?sabab=darslar). DRAFT: Umid writes the final Uzbek.
 * `visitor`: no account yet; `email`: signed in with email, Telegram not linked.
 */
export const TELEGRAM_GATE_COPY = {
  visitor: {
    title: "Davom etish uchun Telegram orqali ro‘yxatdan o‘ting", // DRAFT v2: not "continue in Telegram" (sounds like a mini app)
    body: "Natijalaringiz saqlanadi, eslatmalar va javoblar Telegram’ingizga keladi.", // DRAFT
  },
  email: {
    title: "Hisobingizni Telegram’ga ulang", // DRAFT
    body: "Darslarni davom ettirish uchun bir marta Telegram’ni ulang. Hamma natijalaringiz shu hisobda qoladi.", // DRAFT
  },
} as const;
