import { matchShare } from "@/domain/part2/speech-match";
import type { IntroExam, Item, LessonContext } from "./types";

/*
 * Part 1.1 lessons (questions 1–3, about the student): the content they share. Pure data and helpers, no React.
 * The Uzbek and English text is copied word for word from the approved spec ("CEFRO Part 1.1 lessons: all screens",
 * docs/lessons/part1-1-screens.html on the spec branch). Audio is the browser's voice until Umid sends recordings.
 * Everything a student does is checked for free in the browser (no AI calls) and kept as a short answer string next to
 * the existing lesson progress (no new tables). What the student says is never kept; the facts they type live in this tab only.
 */

/** The Part 1.1 lesson steps progress is kept for (lesson 7 is the final test: AI-scored only where the owner switched it on). */
export const PART11_STEPS: readonly string[] = [
  "part-1-1-lesson-0",
  "part-1-1-lesson-1",
  "part-1-1-lesson-2",
  "part-1-1-lesson-3",
  "part-1-1-lesson-4",
  "part-1-1-lesson-5",
  "part-1-1-lesson-6",
  "part-1-1-lesson-7",
];

/** 1-SAVOL · 2-SAVOL · 3-SAVOL (30 s each). Grey = not reached, blue = done or in progress. */
export type Part11MapState = [MapState11, MapState11, MapState11];
export type MapState11 = "done" | "progress" | undefined;

export type StructureNo = 1 | 2 | 3;

export type Part11Piece =
  /** 2.1 / 2.1b: the cold answer (5 s + 30 s), saved without judging. */
  | { type: "baseline"; question: string; watch: string[] }
  /** 2.2: the question with the example answer, each sentence tagged 1 / 2 / 3. */
  | { type: "tagged"; question: string; sentences: [string, string, string] }
  /** 2.3: which part of the formula is missing (3 answers, a second set if needed). */
  | { type: "quiz" }
  /** 2.4: tap the chips in formula order. */
  | { type: "build" }
  /** 3.x: one structure, with its speaker buttons and when it fits. */
  | { type: "structure"; n: StructureNo }
  /** 3.x: the student's own sentence with their facts, said aloud. */
  | { type: "own"; n: StructureNo }
  /**
   * The 3-level memorising component (2.5–2.7, 3.r1–3.r3, 4.x): `answer` = lesson 2's built answer (full → some words hidden → first
   * letters), `own` = lesson 3's three own sentences (full → first letters of the structure words → structure words hidden),
   * `mine` = lesson 4's answer to question `q` (full → first letters; two levels). At most 3 tries per level.
   */
  | { type: "memo"; kind: "answer" | "own" | "mine"; stage: 1 | 2 | 3; q?: number; stop?: boolean }
  /** 2.8, 2.9, 3.a1–3.a3: a new question answered with the formula (and the three structures), 5 s + 30 s, free checks. */
  | { type: "apply"; apply: ApplyConfig }
  /** 4.2: build the answer to one of the 10 questions from the sentence bank, with the student's facts. */
  | { type: "build4"; q: number }
  /** 4.3: the five questions of a part in random order, the answer hidden. */
  | { type: "hidden"; part: 1 | 2 }
  /** 6.2: one set of three questions (1 · Oson, 2 · O’rtacha, 3 · Qiyin). */
  | { type: "set6"; set: 1 | 2 | 3 }
  /** 6.5: the result of one set. */
  | { type: "result6"; set: 1 | 2 | 3 }
  /** 5.1: the rule cards of the exam day. */
  | { type: "rules11" };

/** One question of an "apply" screen. */
export interface ApplyConfig {
  question: string;
  /** The words of the question the free check listens for in the first 5 seconds. */
  keys: string[];
  /** What helps under the question: the sentence starters (2.8), the formula only (2.9), the formula and the three structures (3.a). */
  help: "starters" | "formula" | "formula-structures";
  /** Rows of the result: the formula (Javob · Sabab · Misol) or the first sentence and a strong structure. */
  rows: "formula" | "structure";
  /** The model answer behind "Namuna javobni ko’rish" (opens after an attempt). */
  sample: string;
}

export const piece = (p: Part11Piece, id = "", advance = false): Item => ({ kind: "p11", piece: p, id, ...(advance && { advance: true }) });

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
export const Q_MORNING = "Do you prefer studying in the morning or in the evening?";
export const Q_HOME_OR_OUT = "Do you prefer spending time at home or outside?";

/** The question as a card: the words in quotes. */
export const question = (text: string): Item => ({ kind: "card", lines: [{ text: `“${text}”` }] });

/** Sherbek's example answer to the breakfast question (2.2), one string per formula part. */
export const BREAKFAST_ANSWER: [string, string, string] = [
  "For breakfast, I usually have eggs, bread and green tea.",
  "I eat this because it keeps me full until lunch.",
  "For example, yesterday I had two eggs, and I didn't feel hungry at school at all.",
];

/** The three formula parts, in order: Javob → Sabab → Misol. */
export const FORMULA = ["Javob", "Sabab", "Misol"] as const;

/** 2.4: the chips (fixed shuffle: 2, extra, 3, 1) in formula order, and the sentence that is not an answer. */
export const BUILD_SENTENCES: [string, string, string] = [
  "In my free time, I usually read books.",
  "I love it because it helps me relax after a long day.",
  "For example, last week I finished a whole novel in just three evenings.",
];
export const BUILD_EXTRA = "Free time is very important for everyone in our busy lives.";
export const BUILD_ORDER: readonly number[] = [1, 3, 2, 0]; // indexes into [s1, s2, s3, extra]

/** The sample answers behind "Namuna javobni ko’rish" (2.8, 2.9) and the questions' key words. */
export const SAMPLE_HOMETOWN = "I'm from Bukhara, and I really love it. I like it because it is calm and the people are very friendly. For example, my neighbours always invite us for tea on holidays.";
export const SAMPLE_MORNING = "I prefer studying in the morning. I think my brain works better after a good sleep. For example, I usually learn new words before school, and I remember them all day.";

/* ───────────────────────── 2.3 · what's missing ───────────────────────── */

export type FormulaPart = (typeof FORMULA)[number];
export interface MissingItem {
  question: string;
  answer: string;
  missing: FormulaPart;
  /** One line: which part is missing and why (shown on a wrong pick, and after a right one). */
  line: string;
}

export const MISSING_SET_1: readonly MissingItem[] = [
  {
    question: "What is your favourite season?",
    answer: "The days are long and warm, so I can swim almost every day. For example, last July I went to the Charvak lake with my friends every weekend.",
    missing: "Javob",
    line: "Javob yo’q: qaysi fasl ekani aytilmadi.",
  },
  {
    question: "Do you like reading books?",
    answer: "Yes, I really enjoy reading, especially detective stories. For example, last month I finished three books by Agatha Christie.",
    missing: "Sabab",
    line: "Sabab yo’q: nega yoqishi aytilmadi.",
  },
  {
    question: "How often do you use the internet?",
    answer: "I use the internet every day, usually for about three hours. I think it's really useful, because I can find almost anything for my studies there.",
    missing: "Misol",
    line: "Misol yo’q: bitta aniq holat aytilmadi.",
  },
];
export const MISSING_SET_2: readonly MissingItem[] = [
  {
    question: "Do you have any pets?",
    answer: "It makes me really happy, because it always waits for me at the door. For example, yesterday it jumped on me as soon as I came home.",
    missing: "Javob",
    line: "Javob yo’q: uy hayvoni bor-yo’qligi aytilmadi.",
  },
  {
    question: "What time do you usually get up?",
    answer: "I usually get up at six o'clock on weekdays. For example, today I got up at six and went for a short run before school.",
    missing: "Sabab",
    line: "Sabab yo’q: nega erta turishingiz aytilmadi.",
  },
  {
    question: "Tell me about your best friend.",
    answer: "My best friend is Aziz, who lives in the same street as me. I like him because he is honest and always ready to help.",
    missing: "Misol",
    line: "Misol yo’q: bitta aniq holat aytilmadi.",
  },
];
/** "Qanday topaman?": how to find the missing part (shown when 1 or 0 of set 1 were right). */
export const HOW_TO_FIND: readonly string[] = [
  "birinchi gap savolga to’g’ridan-to’g’ri javob bermasa → Javob yo’q",
  "“because / so / I think” yo’q → Sabab yo’q",
  "“for example” yoki aniq holat (kecha, o’tgan oy) yo’q → Misol yo’q",
];

/** "q2" (set 1 only) or "q1-3" (set 1, then set 2): the right answers of each set. */
export const encodeQuiz = (set1: number, set2?: number): string => (set2 === undefined ? `q${set1}` : `q${set1}-${set2}`);
export function decodeQuiz(id: string | undefined): { set1: number; set2?: number } | null {
  const m = /^q([0-3])(?:-([0-3]))?$/.exec(id ?? "");
  return m ? { set1: Number(m[1]), ...(m[2] !== undefined && { set2: Number(m[2]) }) } : null;
}

/* ───────────────────────── one take (2.1, 2.1b) ───────────────────────── */

/** The formula's own words in what was heard: Sabab = because / so / I think; Misol = for example / for instance. */
export const hasReason = (heard: string): boolean => /\b(because|so|i think)\b/.test(heard.toLowerCase().replace(/[^a-z' ]+/g, " "));
export const hasExample = (heard: string): boolean => /\bfor (example|instance)\b/.test(heard.toLowerCase().replace(/[^a-z' ]+/g, " "));

export interface Take11 {
  seconds: number;
  /** The question's key words heard in the first 5 s. */
  first: boolean;
  /** How many of the three strong structures were heard (0 where nothing was heard and not ticked). */
  strong: number;
  /** Kept for older results: all sentences said. */
  three: boolean;
  /** The browser listened (the free check), not the student's own ticks. */
  heard: boolean;
  /** Sabab (because / so / I think) and Misol (for example / for instance) were heard. */
  because?: boolean;
  example?: boolean;
  /** Times the student looked at the answer during the take. */
  peeks?: number;
}

/** "t24-f1-s2-p1-h1-b1-x1-k2": a take as a short id (the answers kept next to lesson progress hold nothing but this). */
export const encodeTake11 = (t: Take11): string =>
  `t${Math.round(t.seconds)}-f${+t.first}-s${Math.min(5, t.strong)}-p${+t.three}-h${+t.heard}${t.because !== undefined || t.example !== undefined ? `-b${+!!t.because}-x${+!!t.example}` : ""}${t.peeks ? `-k${Math.min(99, t.peeks)}` : ""}`;
export function decodeTake11(id: string | undefined): Take11 | null {
  const m = /^t(\d+)-f([01])-s([0-5])-p([01])-h([01])(?:-b([01])-x([01]))?(?:-k(\d+))?$/.exec(id ?? "");
  return m
    ? {
        seconds: Number(m[1]),
        first: m[2] === "1",
        strong: Number(m[3]),
        three: m[4] === "1",
        heard: m[5] === "1",
        ...(m[6] !== undefined && { because: m[6] === "1", example: m[7] === "1" }),
        ...(m[8] && { peeks: Number(m[8]) }),
      }
    : null;
}
/** The formula was heard in one answer: the first sentence answers, and a reason and an example follow (2.1 → 2.1b, 2.1b → lesson done). */
export const take11Passed = (t: Take11 | null): boolean => !!t && t.first && !!t.because && !!t.example;

/** How many sentences of the answer must be heard for a level of the memorising component (loose: the browser mishears). */
export const SENTENCE_SHARE = 0.5;
export const threeHeard = (heard: string, sentences: readonly string[]): boolean => sentences.every((s) => matchShare(s, heard) >= SENTENCE_SHARE);

/** The three strong structures of lesson 3, found in what was heard. */
const STRONG: ReadonlyArray<RegExp> = [/\b(which|who)\b/, /\balthough\b/, /\bused to\b/];
export function strongCount(heard: string): number {
  const text = heard.toLowerCase().replace(/[^a-z' ]+/g, " ");
  return STRONG.filter((re) => re.test(text)).length;
}

/* ───────────────────────── 3.8 / 2.x · apply results ───────────────────────── */

export interface ApplyResult {
  first: boolean;
  because: boolean;
  example: boolean;
  strong: number;
  peeks: number;
}
export const encodeApply = (r: ApplyResult): string => `f${+r.first}b${+r.because}e${+r.example}c${Math.min(5, r.strong)}k${Math.min(9, r.peeks)}`;
export function decodeApply(id: string | undefined): ApplyResult | null {
  const m = /^f([01])b([01])e([01])c([0-5])k(\d)$/.exec(id ?? "");
  return m ? { first: m[1] === "1", because: m[2] === "1", example: m[3] === "1", strong: Number(m[4]), peeks: Number(m[5]) } : null;
}
/** Javob, Sabab and Misol all heard. */
export const applyFormulaOk = (r: ApplyResult | null): boolean => !!r && r.first && r.because && r.example;

/* ───────────────────────── the 3-level memorising component: its result ───────────────────────── */

/** "ok1" = said without a peek on try 1; "sk3" = three tries used, the lesson went on. */
export const encodeMemo = (passed: boolean, tries: number): string => `${passed ? "ok" : "sk"}${Math.min(3, tries)}`;
export const memoPassed = (id: string | undefined): boolean => /^ok[1-3]$/.test(id ?? "");
export const MEMO_TRIES = 3;

/* ───────────────────────── lesson 3: the three structures ───────────────────────── */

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
  /** The second set (screen 3.x): a new item with the same mistake. */
  spot2: SpotOption[];
  fields: StructureField[];
  /** The student's sentence, `{{key}}` = the student's fact. */
  template: string;
  /** What the free check listens for ("used to", …): all of these. */
  watch: string[];
  /** Round 3's Uzbek hint. */
  hint: string;
}

export const STRUCTURES: readonly Structure[] = [
  {
    n: 1,
    title: "…, which / who…",
    examples: ["I'm from Samarkand, which is famous for the Registan.", "My first teacher, who was very kind, helped me a lot."],
    notes: [
      "Mavzu nomi: relative clauses.",
      "Ma’nosi: gapga qo’shimcha ma’lumot qo’shadi. Odam haqida → who, narsa yoki joy haqida → which.",
      "Mos savollar: shahar, uy, xona, do’st, o’qituvchi, ovqat — deyarli hammasi.",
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
    n: 2,
    title: "Although…, …",
    examples: ["Although my room is small, I really love it."],
    notes: ["Mavzu nomi: although (qarama-qarshilik).", "Ma’nosi: “garchi… bo’lsa ham”.", "Mos savollar: deyarli hammasi, ayniqsa Sabab qismida."],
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
    n: 3,
    title: "I used to…, but now…",
    examples: ["I used to play football, but now I go to the gym."],
    notes: [
      "Mavzu nomi: used to (o’tmishdagi odat).",
      "Ma’nosi: avval shunday qilardim, endi qilmayman. Ko’p Part 1.1 savollarida ishlaydi, ayniqsa Misol qismida.",
      "Mos savollar: bo’sh vaqt, kechqurun, nonushta, ovqat, uy, shahar.",
    ],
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

/** 3.r: the three own sentences as one marked text (the facts stay visible in the levels). */
export const recallText = (facts: Facts): string => ([1, 2, 3] as const).map((n) => ownSentence(n, facts)).join(" ");

/** How many structures were right on the first try (spot tasks answered without a wrong pick): the adaptive rule's count. */
export const firstTryRight = (ctx: Pick<LessonContext, "mistakes">): number => STRUCTURES.filter((s) => !ctx.mistakes?.[`p11-3-${s.n}-spot`]).length;
/** ≤ 1 of 3 right on the first try: one rule card, then a second set (never a third). */
export const needsSecondSet = (ctx: Pick<LessonContext, "mistakes">): boolean => firstTryRight(ctx) <= 1;

/** 3.8's honest milestone: the third level of the memorising was said without a peek. */
export const recallPassed = (ctx: Pick<LessonContext, "answers">): boolean => memoPassed(ctx.answers["p11-3-r3"]);

/** What the memorising component says after a try: the same pass and retry lines everywhere, the closing line of each lesson as the spec gives it. */
export interface MemoCopy {
  pass: string;
  retry: (n: number) => string;
  exhausted: string;
}
const memoRetry = (n: number) => `Yana bir marta urinib ko’ring (${n}/3).`;
export const MEMO_COPY: Record<"l2" | "l3" | "l4", MemoCopy> = {
  l2: { pass: "Zo’r! Keyingi bosqichga o’tamiz.", retry: memoRetry, exhausted: "Mayli, davom etamiz. Bu javobni 6-darsda yana takrorlaymiz." },
  l3: { pass: "Zo’r! Keyingi bosqichga o’tamiz.", retry: memoRetry, exhausted: "Mayli, davom etamiz. 4-darsda bu tuzilmalarni har javobda takrorlaymiz." },
  // The spec gives lesson 4 no lines for the tries: the same pass and retry lines, and a visible TODO for the closing line.
  l4: { pass: "Zo’r! Keyingi bosqichga o’tamiz.", retry: memoRetry, exhausted: "TODO: 4-dars, 3 urinishdan keyin matn spec’da yo’q." },
};

/** 2.9: the model answer of the second question has no text in the spec: a visible TODO until Umid sends it. */
export const SAMPLE_HOME_OR_OUT = "TODO: “Do you prefer spending time at home or outside?” uchun namuna javob spec’da yo’q.";
