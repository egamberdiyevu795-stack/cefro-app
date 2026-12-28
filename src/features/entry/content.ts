/**
 * The signed-out pages' words (home, sign in, Create account) and their links. Pure and browser-safe.
 * No claim about the app beyond what it does: no numbers (but the example result's scores, labelled "Namuna natija"), ratings, testimonials, "free", Passed/Failed or age claims.
 * The pages speak about the whole exam; which parts are open comes only from the release switches (`examStatus`).
 */
import { PART_LIVE } from "@/config/features";
import type { ExamPartId } from "@/domain/speaking/exam-part";
import { mockLink } from "@/features/demo/demo-mode";

export const HOME = {
  eyebrow: "UZBMB multilevel speaking",
  heading: "Speaking imtihonidan oldin nimani tuzatish kerakligini aniq biling",
  line: "Imtihondagidek savollarga ovoz chiqarib javob bering, o’z so’zlaringizni ko’ring, bitta narsani tuzatib, qayta urinib ko’ring.",
  // Umid, 28 Dec: two clear ways on, his words. The first lesson is no longer forced before the app (it waits on Home).
  start: "Bepul boshlash",
  demo: "Namuna natijani ko’rish",
  signIn: "Kirish",
  steps: [
    { icon: "mic", title: "Imtihondagidek gapiring", detail: "Imtihondagidek savollar, rasmlar va vaqt." },
    { icon: "quote", title: "O’z so’zlaringizni ko’ring", detail: "Nima yaxshi chiqdi va nimani yaxshilash kerak." },
    { icon: "retry", title: "Bitta narsani tuzating, keyin qayta urining", detail: "Natija berdimi, ko’ring." },
  ],
  /**
   * The last line of the page, small and grey, under the status list. No other claim.
   * Approved by Umid 9 Dec: matches /nega-bepul (the founder is a teacher with a C1 result).
   */
  builtBy: "Multileveldan C1 natija olgan ingliz tili o‘qituvchisi tomonidan UZBMB nomzodlari uchun yaratilgan.",
} as const;

/**
 * The home page's example result (24 Dec). Made up and labelled as an example. Its Uzbek words are ones the app already
 * uses on the result page; only the two English sentences are new (approved by Umid 24 Dec).
 */
export const HOME_SAMPLE = {
  label: "Namuna natija",
  topic: "A tradition",
  saidLabel: "Siz aytdingiz",
  said: ["I like Navruz because ", "it is good"],
  betterLabel: "Yaxshiroq javob",
  better: ["I look forward to Navruz because ", "it brings my whole family together"],
  scoreWord: "Ball",
  from: 3,
  to: 4,
  max: 5,
} as const;

export const SIGN_IN = { heading: "Xush kelibsiz", switchText: "Yangimisiz?", switchLink: "Hisob ochish", forgot: "Parolni unutdingizmi?" } as const;

/** "Parolni unutdingizmi?" (docs/password-reset.md): ask for the link, then choose a new password from it. */
export const FORGOT = {
  heading: "Parolingizni unutdingizmi?",
  line: "Ro’yxatdan o’tgan emailingizni yozing. Yangi parol tanlash uchun havola yuboramiz.",
  submit: "Havola yuborish",
  sent: "Bu email bilan hisob bo’lsa, unga havola yubordik. Havola 60 daqiqa ishlaydi. Spam papkasini ham tekshiring.",
  unavailable: "Parolni email orqali tiklash hali yoqilmagan. Ustozingizdan yordam so’rang.",
  switchText: "Esladingizmi?",
  switchLink: "Kirish",
} as const;

export const RESET = {
  heading: "Yangi parol tanlang",
  line: "Shundan keyin barcha qurilmalarda hisobdan chiqasiz. Yangi parol bilan qayta kiring.",
  submit: "Yangi parolni saqlash",
  done: "Parolingiz o’zgartirildi. Yangi parol bilan kiring.",
  signIn: "Kirish",
  expired: "Bu havolaning muddati tugagan yoki u allaqachon ishlatilgan. Yangisini so’rang.",
  askAgain: "Yangi havola yuborish",
} as const;

export const REGISTER = {
  heading: "Natijalaringizni saqlang",
  line: "Javoblaringiz, fikrlar va rivojingiz hisobingizda saqlanadi, shunda yaxshilanayotganingizni ko’rasiz.",
  /** Approved by Umid 26 Dec: what happens after the tap, said before it (one in four who tapped did not get back). */
  steps: ["Telegram ochiladi", "Botda «START» tugmasini bosing", "Shu sahifaga qayting"],
  reassure: "Bepul. Telefon raqamingiz so‘ralmaydi.",
  switchText: "Hisobingiz bormi?",
  switchLink: "Kirish",
  // DRAFT (Umid to approve), 12 Dec: the small link under the Telegram button that opens the email form.
  emailLink: "Email bilan ro‘yxatdan o‘tish",
  // DRAFT (Claude, 28 Dec), waiting for Umid: into the app as a guest, without an account.
  guestLink: "Hisob ochmasdan ko‘rib chiqish",
} as const;

/**
 * "Namuna natijani ko’rish": a real demo result page in mock mode (the demo student's first answer on "A tradition", scored
 * by the existing mock evaluator through the real `evaluateSpeaking`). Always mock: nothing is read or saved.
 */
export const DEMO_HREF = "/result?demo=demo-5&mock=1";

/* ── Which exam parts are open ───────────────────────────────────────────────────────────────────────────────── */

export const ALL_PARTS_OPEN = "Uchala qism ham ochiq.";
export const OPEN = "Ochiq";
export const COMING_SOON = "Tez kunda";

/** The exam's three parts as the home page names them, and the release switches each one needs. */
const STATUS_PARTS: readonly { label: string; needs: readonly ExamPartId[] }[] = [
  { label: "Part 1 · A1–B1", needs: ["1.1", "1.2"] },
  { label: "Part 2 · B2", needs: ["2"] },
  { label: "Part 3 · C1", needs: ["3"] },
];

export type ExamStatus =
  | { kind: "all-open"; text: typeof ALL_PARTS_OPEN }
  | { kind: "list"; rows: { label: string; open: boolean; status: typeof OPEN | typeof COMING_SOON }[] };

/**
 * The home page's status list, from the same switches as the dashboard's part tiles (`PART_LIVE`), so it can never
 * be wrong. Part 1 is open only when both halves (1.1 and 1.2) are live. When every part is open: one line, and no
 * "Tez kunda" anywhere.
 */
export function examStatus(live: Readonly<Record<ExamPartId, boolean>> = PART_LIVE): ExamStatus {
  const rows = STATUS_PARTS.map(({ label, needs }) => {
    const open = needs.every((part) => live[part]);
    return { label, open, status: open ? OPEN : COMING_SOON } as const;
  });
  if (rows.every((row) => row.open)) return { kind: "all-open", text: ALL_PARTS_OPEN };
  return { kind: "list", rows };
}

/**
 * `/login` or `/register`, keeping where to go after signing in (`?next=`, only when it is not the default `/`) and mock
 * mode (`?mock=1`).
 */
export function entryHref(path: "/login" | "/register" | "/forgot-password", { next = "/", mock = false }: { next?: string; mock?: boolean } = {}): string {
  const href = next === "/" ? path : `${path}?next=${encodeURIComponent(next)}`;
  return mockLink(href, mock);
}
