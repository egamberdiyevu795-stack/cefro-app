/** The mock result against the score plan. DRAFT Uzbek lines: Umid to approve. */
export const MOCK_PLAN_COPY = {
  goal: "maqsad",
  recommended: "tavsiya",
  reached: "Maqsadingizga yetdingiz",
  toGoal: (n: number) => `Maqsadgacha ${n} ball`,
  toSpare: (n: number) => `Zaxira uchun yana ${n} ball`,
  easiest: "Eng oson ball",
  nextStep: "Keyingi qadam",
  reach: (n: number) => `Darajangiz bu partdan ${n} ball olishga yetadi.`,
  skipped: (questions: readonly number[]) => `Siz ${questions.map((n) => `${n}-`).join(" va ")}savollarni tashlab ketdingiz.`,
  adviceTitle: (part: string, n: number) => `${part} dan yana ${n} ball oling`,
  adviceResult: (score: number, level: string | null) => `Shunda speaking balingiz ${score} bo’ladi${level ? `, ya’ni ${level}` : ""}.`,
  learn: (n: number) => (n > 1 ? "Gaplarni o’rganish" : "Gapni o’rganish"),
  details: "Batafsil ko’rish",
  retry: (part: string) => `${part} ni qayta topshirish`,
  /** The same words as on the course page the link opens. */
  lesson: "Sizga shu dars kerak",
  parts: "Qismlar bo’yicha",
} as const;
