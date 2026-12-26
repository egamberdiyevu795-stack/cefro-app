/**
 * The Account page's own words (25 Dec). Texts approved by Umid.
 */
export const ACCOUNT_COPY = {
  telegram: "Telegram",
  /** A Telegram account whose Telegram has no @username. */
  telegramLinked: "Ulangan",
  lessonsDone: "Tugatilgan darslar",
  /** The card with the balances, the user code and the prices. */
  planTitle: "Darslar va mocklar",
  lessons: "Darslar",
  lessonsFree: "Bepul",
  settingsTitle: "Sozlamalar",
  classes: "Sinflaringiz",
  classesNone: "Yo’q",
  /** The line that turns a student account into a teacher account. */
  becomeTeacher: "Men ustozman",
  copyCode: "Kodni nusxalash",
  copied: "Nusxalandi",
  /** The browser refused the clipboard: the same words as on the teacher's class code. */
  copyByHand: "Qo’lda nusxalang: yuqoridagi kodni belgilang.",
} as const;

export const DELETE_COPY = {
  /** A Telegram account has no password: a new Telegram sign-in confirms that it is really the student. */
  signInAgain: "Xavfsizlik uchun avval Telegram orqali qayta kiring.",
} as const;
