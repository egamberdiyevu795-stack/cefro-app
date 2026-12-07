/*
 * Copy of the admin "Tekshiruv" page. Real Uzbek is only what Umid dictated ("Tekshiruv", "Baho to‘g‘rimi?", "Dars
 * to‘g‘rimi?", "Ha", "Yo‘q", "n/28 tasdiqlandi", "Claude uchun eksport"). Everything else is a PLACEHOLDER: an English
 * draft behind a [TODO(Umid) U-nn] tag, listed in the pull request.
 */
const todo = (n: number, text: string): string => `[TODO(Umid) U-${n}] ${text}`;

export const REVIEW_COPY = {
  title: "Tekshiruv",
  progress: (done: number, total: number) => `${done}/${total} tasdiqlandi`,
  export: "Claude uchun eksport",
  bandQuestion: "Baho to‘g‘rimi?",
  lessonQuestion: "Dars to‘g‘rimi?",
  yes: "Ha",
  no: "Yo‘q",
  intro: todo(80, "Every stored full mock, part by part. Student names are never shown here or exported; transcripts may still contain a name the student said."),
  empty: todo(81, "No full mock has been stored yet."),
  transcript: todo(82, "Transcript"),
  caps: todo(83, "Caps"),
  holds: todo(84, "holds the band"),
  appShows: todo(85, "What the app shows"),
  noReason: todo(86, "No reason: the part is not scored or on target."),
  ladder: todo(87, "Ladder line"),
  recommended: todo(88, "Recommended lesson"),
  flags: todo(89, "The student tapped \"Bu noto‘g‘ri\""),
  whichCap: todo(90, "Which cap is wrong?"),
  note: todo(91, "Note (optional)"),
  pickLesson: todo(92, "Pick the lesson that should be recommended"),
  save: todo(93, "Save"),
  saved: todo(94, "Saved"),
  saveFailed: todo(95, "Could not save. Try again."),
  notScored: todo(96, "Not scored, nothing to review."),
  mock: (n: number) => todo(97, `mock ${n}`),
  attempt: (n: number) => todo(98, `attempt ${n}`),
} as const;
