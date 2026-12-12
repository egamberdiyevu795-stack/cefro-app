/*
 * The welcome screen after sign-up (owner, 12 Dec): a new student was dropped straight into the intro lesson's chat with no
 * warning, so it felt sudden. One calm screen first says what comes next and lets the student choose to start.
 * Every Uzbek text here is a DRAFT until the owner approves it (‘ ’ apostrophes).
 */

export const WELCOME_PATH = "/welcome";

// Owner's wording 12 Dec (typos fixed: "qanday", ‘ apostrophes); the preview title and line are his too.
export const WELCOME = {
  /** "Xush kelibsiz, Aziza! ✅"; with no name (email sign-ups start with none) "Xush kelibsiz! ✅". */
  heading: (name: string | null) => (name ? `Xush kelibsiz, ${name}! ✅` : "Xush kelibsiz! ✅"),
  line: "Endi 3 daqiqalik tanishtiruv darsi. Unda siz qanday qilib kamroq shug‘ullanib katta natijaga erishishni va qaysi partdan boshlashni bilib olasiz.",
  previewTitle: "Darslar chat ko‘rinishida o‘tadi:",
  /** A line from the intro lesson itself (owner's own text, screen 1), shown as a sample bubble. */
  previewMessage: "Bilsangiz kerak, speakingda 3 ta part bor.",
  previewOptions: ["Part 1.1", "Part 2"],
  previewCaption: "Xabarlarni o‘qiysiz, savol bo‘lsa, javob tanlaysiz va keyingisiga o‘tasiz.",
  start: "Boshlash",
  later: "Keyinroq",
} as const;

/** The name to greet: the first word of the account's name (a Telegram first name), or none. */
export function greetingName(name: string | null | undefined): string | null {
  const first = (name ?? "").trim().split(/\s+/)[0];
  return first ? first.slice(0, 30) : null;
}
