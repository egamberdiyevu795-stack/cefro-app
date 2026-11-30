/*
 * Part 2 lesson 7 (exam-day rules, approved 29 Nov): eight rules, each with what to do, the exact English words (where
 * there are any), and what it costs if skipped (an amber line). Also the cheat sheet.
 */
export type RuleIcon = "clock" | "layers" | "retry" | "mic" | "quote" | "info" | "book" | "plus";

export interface Rule {
  id: string;
  icon: RuleIcon;
  /** The rule's title on its card. */
  title: string;
  /** The fix, as a message. */
  fix: string;
  /** The exact English words, to read and say. Null when the rule has no fixed words. */
  words: string | null;
  /** The thin amber consequence line. Null when the rule has none. */
  consequence: string | null;
}

export const RULES: readonly Rule[] = [
  {
    id: "exit",
    icon: "clock",
    title: "1:30 va hali hikoyadasiz",
    fix: "Favqulodda chiqish: oxirgi gapni ayting, keyin 3-savolga o’ting. (“happiest day” savolga qarab o’zgaradi.)",
    words: "In the end, I got my result, and it was the happiest day of my life.",
    consequence: "3-savolga vaqt qolmaydi → maksimal baho 4 emas, 3 (umumiy balingizdan taxminan 2–3 ball)",
  },
  {
    id: "bridge",
    icon: "layers",
    title: "Mavzu mos kelmasa",
    fix: "2 ta ko’prik gap: boshiga va oxiriga. O’rtasi o’zgarmaydi.",
    words: "The task was to prepare for IELTS with my friends Aziz and Sardor, and my role was to check our speaking.",
    consequence: "Savolga javob chiqmasa → maksimal baho bittaga tushadi",
  },
  {
    id: "forgot",
    icon: "retry",
    title: "Gapni unutdingiz",
    fix: "Keyingi kalit so’zga o’ting, qaytadan boshlamang.",
    words: "teacher → realise → if → although → effort → instead → progress",
    consequence: "Vaqt ketadi, 3-savol xavf ostida",
  },
  {
    id: "blank",
    icon: "mic",
    title: "Hech narsa esga kelmasa",
    fix: "BOSHI dan boshlang, keyin keyingi kalit so’z.",
    words: "I have had many happy days, but this one is special for me.",
    consequence: "Uzoq jimlik → fluency pasayadi",
  },
  {
    id: "q3",
    icon: "quote",
    title: "3-savol",
    fix: "Formulani ishlating: fikr, sabab, misol.",
    words: "I think people… because… For example…",
    consequence: "Faqat hikoya aytilsa → 3-savol hisoblanmaydi, maksimal baho 3",
  },
  {
    id: "grammar",
    icon: "info",
    title: "Grammatik xato",
    fix: "Davom eting, qayta-qayta tuzatmang.",
    words: null,
    consequence: "Ko’p tuzatish → fluency pasayadi, vaqt ketadi",
  },
  {
    id: "prep",
    icon: "book",
    title: "Tayyorlanish daqiqasi",
    fix: "Qog’ozga yozish mumkin emas. Yodingizda tekshiring: qaysi so’z almashadi va 3-savolga fikringiz qanday.",
    words: null,
    consequence: null,
  },
  {
    id: "early",
    icon: "plus",
    title: "Erta tugatsangiz",
    fix: "3-savolga yana bitta misol qo’shing.",
    words: "For example, when I failed my first mock exam, I understood what I needed to improve.",
    consequence: null,
  },
];
