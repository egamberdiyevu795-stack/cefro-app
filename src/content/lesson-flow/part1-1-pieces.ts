import { matchShare } from "@/domain/part2/speech-match";
import type { IntroExam, Item, LessonContext } from "./types";

/*
 * Part 1.1 lessons (questions 1–3, about the student): the content they share. Pure data and helpers, no React.
 * The Uzbek and English text is copied word for word from the approved spec ("CEFRO Part 1.1 lessons: all screens",
 * docs/lessons/part1-1-screens.html on the spec branch). Audio is the browser's voice until Umid sends recordings.
 * Everything a student does is checked for free in the browser (no AI calls) and kept as a short answer string next to
 * the existing lesson progress (no new tables). What the student says is never kept; the facts they type are kept with their progress.
 */

/** The Part 1.1 lesson steps progress is kept for, in course order (v2, 28 Dec: part-1-1-lesson-7, the free AI test, comes after the formula). */
export const PART11_STEPS: readonly string[] = [
  "part-1-1-lesson-0",
  "part-1-1-lesson-1",
  "part-1-1-lesson-2",
  "part-1-1-lesson-7",
  "part-1-1-lesson-3",
  "part-1-1-lesson-4a",
  "part-1-1-lesson-4b",
  "part-1-1-lesson-5",
  "part-1-1-lesson-6",
];

/** 1-SAVOL · 2-SAVOL · 3-SAVOL (30 s each). Grey = not reached, blue = done or in progress. */
export type Part11MapState = [MapState11, MapState11, MapState11];
export type MapState11 = "done" | "progress" | undefined;

export type StructureNo = 1 | 2 | 3 | 4 | 5;

export type Part11Piece =
  /** 2.1: the cold answer (5 s + 30 s), saved without judging. */
  | { type: "baseline"; question: string; watch: string[] }
  /** 2.2: the question with the example answer, each sentence tagged 1 / 2 / 3. */
  | { type: "tagged"; question: string; sentences: [string, string, string] }
  /** 2.3: which part of the formula is missing (3 answers, a second set if needed). */
  | { type: "quiz" }
  /** 2.4: tap the chips in formula order. */
  | { type: "build" }
  /** 2.4: say it (5 s + 30 s) with the free checks. */
  | { type: "say"; question: string; watch: string[]; sentences: string[] }
  /** 3.x: one structure, with its speaker buttons and when it fits. */
  | { type: "structure"; n: StructureNo }
  /** 3.x: the student's own sentence with their facts, said aloud. */
  | { type: "own"; n: StructureNo }
  /** 3.7: the five own sentences, full → first letters → hidden. */
  | { type: "recall"; rounds: Array<1 | 2 | 3>; stop?: boolean }
  /** 4.2: build the answer to one of the 10 questions from the sentence bank, with the student's facts. */
  | { type: "build4"; q: number }
  /** 4.2: say it (5 s + 30 s), round 1 with the text visible, round 2 with first letters only. */
  | { type: "take4"; q: number; round: 1 | 2 }
  /** 4.3: the five questions of a part in random order, the answer hidden. */
  | { type: "hidden"; part: 1 | 2 }
  /** 6.2: one set of three questions (1 · Oson, 2 · O’rtacha, 3 · Yakuniy sinov). */
  | { type: "set6"; set: 1 | 2 | 3; /** The free test (3-dars): checks Javob · Sabab · Misol, no structures. */ simple?: boolean }
  /** 6.3: the final test next to the lesson 2 answer. */
  | { type: "compare6" }
  /** 5.1: the rule cards of the exam day. */
  | { type: "rules11" };

export const piece = (p: Part11Piece, id = ""): Item => ({ kind: "p11", piece: p, id });

/** Is a Part 1.1 piece on this screen still waiting for the student (it holds the black button back)? */
export function part11Open(items: readonly Item[], ctx: LessonContext, revisit: boolean): boolean {
  return !revisit && items.some((item) => item.kind === "p11" && !!item.id && !ctx.answers[item.id]);
}

/**
 * Lesson 0 is shown once, and skipped for 1-day plans (the exam is today or tomorrow) and returning students (already
 * in the Part 1.1 lessons: a later lesson started or finished). Once lesson 0 is finished it opens again.
 */
export function skipsPart11Intro(exam: IntroExam, progress: { done: Record<string, unknown>; resume: Record<string, unknown> } | undefined): boolean {
  if (progress?.done["part-1-1-lesson-0"]) return false;
  if (exam.kind === "today" || exam.kind === "tomorrow") return true;
  return PART11_STEPS.slice(1).some((step) => !!progress?.done[step] || !!progress?.resume[step]);
}

/* ───────────────────────── the questions ───────────────────────── */

export const Q_FREE_TIME = "What do you do in your free time?";
export const Q_BREAKFAST = "What do you usually have for breakfast?";
export const Q_WEEKENDS = "What do you usually do at the weekends?";
export const Q_HOMETOWN = "Tell me about your hometown.";
export const Q_TEACHER = "Tell me about your first teacher.";

/** The question as a card: the words in quotes. */
export const question = (text: string): Item => ({ kind: "card", lines: [{ text: `“${text}”` }] });

/** Sherbek's example answer to the breakfast question (2.2), one string per formula part. */
export const BREAKFAST_ANSWER: [string, string, string] = [
  "I usually have eggs and bread for breakfast.",
  "I eat with my family at seven every morning.",
  "I think it gives me energy for the whole day.",
];

/** The three formula parts, in order. Umid, 29 Dec: his formula is answer → reason → example (it was Javob → Tafsilot →
 * Sabab yoki fikr, which he does not teach). */
export const FORMULA = ["Javob", "Sabab", "Misol"] as const;

/** 2.2: the model answer to the free-time question, one sentence per formula part (~25 seconds). */
export const MODEL_ANSWER: [string, string, string] = [
  "In my free time, I usually read books.",
  "I like it because reading helps me relax after a long day at school.",
  "For example, last week I finished a short novel, and I couldn’t stop reading it.",
];

/** 2.4 (not in lesson 2 since 29 Dec; kept for the Build piece): the chips in formula order, and the sentence that is not an answer. */
export const BUILD_SENTENCES: [string, string, string] = MODEL_ANSWER;
export const BUILD_EXTRA = "Free time is very important for everyone.";
export const BUILD_ORDER: readonly number[] = [1, 3, 2, 0]; // indexes into [s1, s2, s3, extra]

/* ───────────────────────── 2.3 · what's missing ───────────────────────── */

export type FormulaPart = (typeof FORMULA)[number];
export interface MissingItem {
  question: string;
  answer: string;
  missing: FormulaPart;
  /** One line: which part is missing and why (shown on a wrong pick, and after a right one). DRAFT (Umid to rewrite). */
  line: string;
}

export const MISSING_SET_1: readonly MissingItem[] = [
  {
    question: "What is your favourite season?",
    answer: "I like it because it is warm and I can swim. For example, last July I swam in the Charvak lake every day with my friends.",
    missing: "Javob",
    line: "Javob yo’q: qaysi fasl ekani aytilmadi.",
  },
  {
    question: "Tell me about your school.",
    answer: "My school is School number 5 in Chirchiq. For example, we have a big library and a new sports hall.",
    missing: "Sabab",
    line: "Sabab yo’q: nega yoqishi (because…) aytilmadi.",
  },
  {
    question: "How often do you use the internet?",
    answer: "I use the internet every day. I like it because I can study and chat with my friends.",
    missing: "Misol",
    line: "Misol yo’q: “for example…” bilan aniq misol keltirilmadi.",
  },
];
export const MISSING_SET_2: readonly MissingItem[] = [
  {
    question: "Do you have any pets?",
    answer: "I love it because it makes me happy. For example, it sleeps on my bed every night.",
    missing: "Javob",
    line: "Javob yo’q: uy hayvoni bor-yo’qligi aytilmadi.",
  },
  {
    question: "What time do you usually get up?",
    answer: "I usually get up at six o’clock. For example, today I got up early and went for a run.",
    missing: "Sabab",
    line: "Sabab yo’q: nega erta turishingiz aytilmadi.",
  },
  {
    question: "Tell me about your best friend.",
    answer: "My best friend is Aziz. I like him because he is kind and funny.",
    missing: "Misol",
    line: "Misol yo’q: “for example…” bilan aniq misol keltirilmadi.",
  },
];
/** "Qanday topaman?": how to find the missing part (shown when 1 or 0 of set 1 were right). DRAFT (Umid to rewrite). */
export const HOW_TO_FIND: readonly string[] = [
  "birinchi gap savolga to’g’ridan-to’g’ri javob bermasa → Javob yo’q",
  "“because” yo’q → Sabab yo’q",
  "“for example” yo’q → Misol yo’q",
];

/** "q2" (set 1 only) or "q1-3" (set 1, then set 2): the right answers of each set. */
export const encodeQuiz = (set1: number, set2?: number): string => (set2 === undefined ? `q${set1}` : `q${set1}-${set2}`);
export function decodeQuiz(id: string | undefined): { set1: number; set2?: number } | null {
  const m = /^q([0-3])(?:-([0-3]))?$/.exec(id ?? "");
  return m ? { set1: Number(m[1]), ...(m[2] !== undefined && { set2: Number(m[2]) }) } : null;
}

/* ───────────────────────── one take (2.1, 2.4) ───────────────────────── */

export interface Take11 {
  seconds: number;
  /** The question's key words heard in the first 5 s. */
  first: boolean;
  /** How many of the five strong structures were heard (0 where nothing was heard and not ticked). */
  strong: number;
  /** All three sentences of the formula (2.4). */
  three: boolean;
  /** The browser listened (the free check), not the student's own ticks. */
  heard: boolean;
  /** Times the student looked at the built sentences during the take (the 3-second "Ko’rish"; P1.1-U12). Counted like every peek. */
  peeks?: number;
}

/** "t24-f1-s2-p1-h1": a take as a short id (the answers kept next to lesson progress hold nothing but this). */
export const encodeTake11 = (t: Take11): string => `t${Math.round(t.seconds)}-f${+t.first}-s${Math.min(5, t.strong)}-p${+t.three}-h${+t.heard}${t.peeks ? `-k${Math.min(99, t.peeks)}` : ""}`;
export function decodeTake11(id: string | undefined): Take11 | null {
  const m = /^t(\d+)-f([01])-s([0-5])-p([01])-h([01])(?:-k(\d+))?$/.exec(id ?? "");
  return m ? { seconds: Number(m[1]), first: m[2] === "1", strong: Number(m[3]), three: m[4] === "1", heard: m[5] === "1", ...(m[6] && { peeks: Number(m[6]) }) } : null;
}
/** Lesson 2's milestone: the first sentence answers and all three sentences were said. */
export const take11Passed = (t: Take11 | null): boolean => !!t && t.first && t.three;

/** How many sentences of the answer must be heard for "3 ta gap" (loose: the browser mishears). */
export const SENTENCE_SHARE = 0.5;
export const threeHeard = (heard: string, sentences: readonly string[]): boolean => sentences.every((s) => matchShare(s, heard) >= SENTENCE_SHARE);

/** The five strong structures of lesson 3, found in what was heard. */
const STRONG: ReadonlyArray<RegExp> = [
  /\b(have|has) been \w+ing\b/,
  /\bused to\b/,
  /\b(which|who)\b/,
  /\balthough\b/,
  /\bmuch \w+ than\b|\bmore \w+ than\b|\bthe best\b.*\bever\b/,
];
export function strongCount(heard: string): number {
  const text = heard.toLowerCase().replace(/[^a-z' ]+/g, " ");
  return STRONG.filter((re) => re.test(text)).length;
}

/* ───────────────────────── lesson 3: the five structures ───────────────────────── */

export interface StructureField {
  key: string;
  /** The Uzbek label of the input. */
  label: string;
  /** Sherbek's words (the placeholder, and what "Misolni ishlatish" fills). */
  example: string;
  /** Chips under the input (where the spec offers some). */
  chips?: string[];
}
export interface SpotOption {
  text: string;
  correct?: boolean;
  /** Amber line when wrong, green line when right. */
  note: string;
}
export interface Structure {
  n: StructureNo;
  /** 3.1's list and the header of the card. */
  title: string;
  /** English examples (a speaker button each). */
  examples: string[];
  /** Uzbek lines of the card. */
  notes: string[];
  spot: SpotOption[];
  /** The second set: a new item with the same mistake, written for lesson 3's adaptive rule. */
  spot2: SpotOption[];
  fields: StructureField[];
  /** The student's sentence, `{{key}}` = the student's fact. */
  template: string;
  /** What the free check listens for ("have been living", "used to", …): any one of these. */
  watch: string[];
  /** Round 3's Uzbek hint. */
  hint: string;
}

export const STRUCTURES: readonly Structure[] = [
  {
    n: 1,
    title: "I have been living… for…",
    examples: ["I have been living in Tashkent for ten years."],
    notes: [
      "Ma’nosi: “10 yildan beri yashayman”, hali ham yashayapman.",
      "for + muddat (for ten years) · since + boshlangan vaqt (since 2015).",
      "Mos savollar: uy, shahar, maktab. Do’st uchun: “I have known him for five years.”",
    ],
    spot: [
      { text: "I have been studying English since three years.", note: "“since” dan keyin muddat emas, boshlangan vaqt keladi: since 2022." },
      { text: "I am studying English for three years.", note: "“am studying” “3 yildan beri” ma’nosini bermaydi." },
      { text: "I have been studying English for three years.", correct: true, note: "To’g’ri!" },
    ],
    spot2: [
      { text: "I have been living with my grandparents since ten years.", note: "“since” dan keyin muddat emas, boshlangan vaqt keladi: since 2015." },
      { text: "I am living with my grandparents for ten years.", note: "“am living” “10 yildan beri” ma’nosini bermaydi." },
      { text: "I have been living with my grandparents for ten years.", correct: true, note: "To’g’ri!" },
    ],
    fields: [
      { key: "city1", label: "Shahringiz", example: "Tashkent" },
      { key: "years", label: "Necha yil", example: "ten" },
    ],
    template: "I have been living in {{city1}} for {{years}} years.",
    watch: ["have been living"],
    hint: "10 yildan beri…",
  },
  {
    n: 2,
    title: "I used to…, but now…",
    examples: ["I used to play football, but now I go to the gym."],
    notes: ["Ma’nosi: avval shunday qilardim, endi qilmayman.", "Mos savollar: bo’sh vaqt, kechqurun, nonushta, ovqat, maktab."],
    spot: [
      { text: "I use to walk to school, but now I take the bus.", note: "o’tgan zamon: “used”, oxirida “d” bilan." },
      { text: "I was used to walk to school, but now I take the bus.", note: "“was used to” boshqa ma’no: “ko’nikkan edim”." },
      { text: "I used to walk to school, but now I take the bus.", correct: true, note: "To’g’ri!" },
    ],
    spot2: [
      { text: "I use to eat late, but now I have dinner early.", note: "o’tgan zamon: “used”, oxirida “d” bilan." },
      { text: "I was used to eat late, but now I have dinner early.", note: "“was used to” boshqa ma’no: “ko’nikkan edim”." },
      { text: "I used to eat late, but now I have dinner early.", correct: true, note: "To’g’ri!" },
    ],
    fields: [
      { key: "before", label: "Avval nima qilardingiz?", example: "play computer games a lot" },
      { key: "now", label: "Endi nima qilasiz?", example: "read books" },
    ],
    template: "I used to {{before}}, but now I {{now}}.",
    watch: ["used to"],
    hint: "avval… endi…",
  },
  {
    n: 3,
    title: "…, which… / …, who…",
    examples: ["My room, which is small, is my favourite place.", "My first teacher, who was very kind, helped me a lot."],
    notes: [
      "Ma’nosi: gapga qo’shimcha ma’lumot qo’shadi. Odam → who, narsa yoki joy → which.",
      "Mos savollar: xona, shahar, do’st, o’qituvchi, ovqat.",
    ],
    spot: [
      { text: "My best friend, which is very funny, lives near me.", note: "odam uchun “who”." },
      { text: "My best friend, he is very funny, lives near me.", note: "“he” emas, “who” kerak." },
      { text: "My best friend, who is very funny, lives near me.", correct: true, note: "To’g’ri!" },
    ],
    spot2: [
      { text: "My aunt, which is a nurse, lives in Samarkand.", note: "odam uchun “who”." },
      { text: "My aunt, she is a nurse, lives in Samarkand.", note: "“she” emas, “who” kerak." },
      { text: "My aunt, who is a nurse, lives in Samarkand.", correct: true, note: "To’g’ri!" },
    ],
    fields: [
      { key: "city3", label: "Shahringiz", example: "Samarkand" },
      { key: "famous", label: "U nima bilan mashhur?", example: "the Registan" },
    ],
    template: "I'm from {{city3}}, which is famous for {{famous}}.",
    watch: ["which"],
    hint: "qaysiki…",
  },
  {
    n: 4,
    title: "Although…, …",
    examples: ["Although my room is small, I really love it."],
    notes: ["Ma’nosi: “garchi… bo’lsa ham”.", "Mos savollar: deyarli hammasi, ayniqsa fikr aytganda."],
    spot: [
      {
        text: "Although it is cold, but I like winter.",
        note: "o’zbekchada “garchi… lekin” deymiz, inglizchada “although” va “but” bitta gapda birga kelmaydi.",
      },
      { text: "Although it is cold, so I like winter.", note: "“so” ham kerak emas." },
      { text: "Although it is cold, I like winter.", correct: true, note: "To’g’ri!" },
    ],
    spot2: [
      { text: "Although the film was long, but I enjoyed it.", note: "o’zbekchada “garchi… lekin” deymiz, inglizchada “although” va “but” bitta gapda birga kelmaydi." },
      { text: "Although the film was long, so I enjoyed it.", note: "“so” ham kerak emas." },
      { text: "Although the film was long, I enjoyed it.", correct: true, note: "To’g’ri!" },
    ],
    fields: [{ key: "flaw", label: "Uyingizning bitta kamchiligi", example: "not very big", chips: ["not very big", "quite old", "a bit noisy"] }],
    template: "Although my home is {{flaw}}, it is really comfortable.",
    watch: ["although"],
    hint: "garchi…",
  },
  {
    n: 5,
    title: "much more… than… / the best… I have ever…",
    examples: ["It's much tastier than fast food.", "It's the best dish I have ever eaten."],
    notes: ["Ma’nosi: “dan ancha…” va “hayotimda… eng yaxshi…”", "Mos savollar: sevimli ovqat, fasl, do’st, dam olish kunlari."],
    spot: [
      { text: "Plov is more tastier than pasta.", note: "“tastier” o’zi qiyosiy, “more” kerak emas." },
      { text: "Plov is much more tastier than pasta.", note: "yana “more” ortiqcha: “much tastier”." },
      { text: "Plov is much tastier than pasta.", correct: true, note: "To’g’ri!" },
    ],
    spot2: [
      { text: "My new phone is more better than my old one.", note: "“better” o’zi qiyosiy, “more” kerak emas." },
      { text: "My new phone is much more better than my old one.", note: "yana “more” ortiqcha: “much better”." },
      { text: "My new phone is much better than my old one.", correct: true, note: "To’g’ri!" },
    ],
    fields: [
      { key: "food", label: "Sevimli ovqatingiz", example: "Plov" },
      { key: "other", label: "Nimadan yaxshiroq?", example: "fast food" },
    ],
    template: "{{food}} is much tastier than {{other}}. It's the best dish I have ever eaten.",
    watch: ["much", "than"],
    hint: "dan ancha…",
  },
];

export const structureOf = (n: StructureNo): Structure => STRUCTURES[n - 1];

/** The student's own facts by field key (typed in lesson 3). */
export type Facts = Record<string, string>;

/** The sentence with the student's facts (Sherbek's words where one is missing); `{{…}}` marks the facts. */
export function ownSentence(n: StructureNo, facts: Facts): string {
  const s = structureOf(n);
  return s.template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => `{{${facts[key]?.trim() || s.fields.find((f) => f.key === key)?.example || ""}}}`);
}
export const plainOwn = (n: StructureNo, facts: Facts): string => ownSentence(n, facts).replace(/\{\{([^}]*)\}\}/g, "$1");

/** 3.7: the five sentences as one marked text (the facts stay visible in the rounds). */
export const recallText = (facts: Facts): string => ([1, 2, 3, 4, 5] as const).map((n) => ownSentence(n, facts)).join(" ");

/** How many structures were right on the first try (spot tasks answered without a wrong pick): the adaptive rule's count. */
export const firstTryRight = (ctx: Pick<LessonContext, "mistakes">): number => STRUCTURES.filter((s) => !ctx.mistakes?.[`p11-3-${s.n}-spot`]).length;
/** ≤ 2 of 5 right on the first try: one rule card, then a second set (never a third). */
export const needsSecondSet = (ctx: Pick<LessonContext, "mistakes">): boolean => firstTryRight(ctx) <= 2;

/** 3.8's honest milestone: round 3 of the recall was done with no peek in the whole recall. */
export const recallPassed = (ctx: Pick<LessonContext, "answers">): boolean => ctx.answers["p11-3-r3"] === "peek-0";
