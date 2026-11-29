import type { ChunkKey, Sentence, StudentDetails, Tracker } from "./types";

/*
 * The model answer (Master answer v6, plan: "Part 2 lesson plan") as sentences with highlighted pieces. START and END
 * answer questions 1 and 2; the MIDDLE never changes. {curly} words in the plan are `slot` pieces, [square] details are
 * `detail` pieces. Reasons for the score lines are one line each (Uzbek).
 */

const detail = (t: string | undefined) => ({ t: t ?? "", k: "detail" as const });

const WHY = {
  perfect: "Present perfect + “but”: B2 grammar va qarama-qarshilik.",
  relative: "“the day when …”: B2 darajadagi bog’lovchi gap.",
  advised: "“advised me to learn”: advise + to-infinitiv, B2 fe’l.",
  indirect: "“how important this advice was”: bilvosita savol, B2 grammatika.",
  conditional: "“If … had not …, I would never have …”: 3-shart gap (third conditional), B2 grammatika.",
  although: "“Although …”: qarama-qarshilik bog’lovchisi, B2.",
  effort: "“put a lot of effort into”: tayyor ibora, B2 lug’at.",
  especially: "“especially when …”: sababni aniqlashtiruvchi ibora.",
  instead: "“instead of giving up”: instead of + -ing, B2 grammatika.",
  progress: "“made significant progress”: B2 lug’at va tayyor birikma.",
  believe: "“could not believe my eyes”: his-tuyg’uni ifodalovchi ibora, B2.",
  sothat: "“so … that …”: natija bog’lovchisi, B2 grammatika.",
  thanks: "“Thanks to / Because of”: sabab ko’rsatuvchi ibora, B2.",
} as const;

/** START (Q1): "I have had many (happy days), but this one is special for me. …". `plain` leaves the gaps unfilled. */
export function startSentences(d: StudentDetails, topic = "happy days"): Sentence[] {
  return [
    [
      { t: "I have had many ", k: "score", why: WHY.perfect },
      { t: topic, k: "slot" },
      { t: ", but this one is special for me.", k: "score", why: WHY.perfect },
    ],
    [
      { t: "It was the day when", k: "score", why: WHY.relative },
      { t: " I got my " },
      detail(d.exam),
      { t: " exam result." },
    ],
    [{ t: "This happened in " }, detail(d.year), { t: ", when I was " }, detail(d.age), { t: " years old." }],
    [{ t: "I was at " }, detail(d.where), { t: " with " }, detail(d.who), { t: " when I saw the result." }],
  ];
}

/** The same START, as the example student Aziz fills it in (screen 2.3): the filled gaps are highlighted. */
export const AZIZ: StudentDetails = { exam: "CEFR", year: "2024", age: "18", where: "home", who: "my family" };
export function exampleStart(): Sentence[] {
  const fill = (t: string) => ({ t, k: "fill" as const });
  return [
    [{ t: "I have had many " }, fill("happy days"), { t: ", but this one is special for me." }],
    [{ t: "It was the day when I got my " }, fill(AZIZ.exam!), { t: " exam result." }],
    [{ t: "This happened in " }, fill(AZIZ.year!), { t: ", when I was " }, fill(AZIZ.age!), { t: " years old." }],
    [{ t: "I was at " }, fill(AZIZ.where!), { t: " with " }, fill(AZIZ.who!), { t: " when I saw the result." }],
  ];
}

/** The START with every gap empty (screen 2.2). */
export function emptyStart(): Sentence[] {
  const box = { t: "", k: "detail" as const };
  return [
    [{ t: "I have had many " }, { t: "", k: "slot" }, { t: ", but this one is special for me." }],
    [{ t: "It was the day when I got my " }, box, { t: " exam result." }],
    [{ t: "This happened in " }, box, { t: ", when I was " }, box, { t: " years old." }],
    [{ t: "I was at " }, box, { t: " with " }, box, { t: " when I saw the result." }],
  ];
}

/** MIDDLE, part 1 (never changes except the two details). */
export function middle1Sentences(d: StudentDetails): Sentence[] {
  return [
    [
      { t: "Back in " },
      detail(d.grade),
      { t: " grade, my teacher " },
      { t: "advised me to learn", k: "score", why: WHY.advised },
      { t: " a foreign language." },
    ],
    [{ t: "At that time, I did not realise " }, { t: "how important this advice was", k: "score", why: WHY.indirect }, { t: "." }],
    [
      { t: "If my teacher had not given me this advice, I would never have started learning English", k: "score", why: WHY.conditional },
      { t: "." },
    ],
    [{ t: "Although it was not easy", k: "score", why: WHY.although }, { t: ", I studied for " }, detail(d.hours), { t: " hours every day." }],
  ];
}

/** MIDDLE, part 2 (never changes). */
export function middle2Sentences(): Sentence[] {
  return [
    [
      { t: "I put a lot of effort into my studies", k: "score", why: WHY.effort },
      { t: ", but sometimes I wanted to give up, " },
      { t: "especially when I got a low score", k: "score", why: WHY.especially },
      { t: " in my first mock exam." },
    ],
    [
      { t: "However, " },
      { t: "instead of giving up", k: "score", why: WHY.instead },
      { t: ", I focused on my weak points." },
    ],
    [{ t: "Step by step, I " }, { t: "made significant progress", k: "score", why: WHY.progress }, { t: ", and I felt ready." }],
  ];
}

/** The two ways to finish the END: the happy set and the bad set (the five changing words). */
export const END_SETS = {
  happy: { score: "the score I had dreamed of", feeling: "happy", thanks: "Thanks to", was: "was", day: "happiest day" },
  bad: { score: "much lower than I had expected", feeling: "upset", thanks: "Because of", was: "was not", day: "worst day" },
} as const;

/** END (Q2). `set` fills the five changing words; `"gaps"` shows them as ( ? ). */
export function endSentences(d: StudentDetails, set: "happy" | "bad" | "gaps"): Sentence[] {
  const w = set === "gaps" ? null : END_SETS[set];
  const slot = (t: string | undefined) => ({ t: t ?? "?", k: "slot" as const });
  const university = d.university?.trim() ? d.university.trim() : "the university of my dreams";
  return [
    [
      { t: "When I saw my result, " },
      { t: "I could not believe my eyes", k: "score", why: WHY.believe },
      { t: ", because it was " },
      slot(w?.score),
      { t: "." },
    ],
    [
      { t: "I was " },
      { t: "so ", k: "score", why: WHY.sothat },
      slot(w?.feeling),
      { t: " that I could not sleep that night", k: "score", why: WHY.sothat },
      { t: "." },
    ],
    [
      slot(w?.thanks),
      { t: " this result, I " },
      slot(w?.was),
      { t: " accepted to " },
      { t: university },
      { t: "." },
    ],
    [{ t: "That is why this was the " }, slot(w?.day), { t: " of my life." }],
  ];
}

/** The Q3 frame: "I think people… because… For example, …" (the student's own opinion fills it). */
export function q3Sentences(): Sentence[] {
  return [
    [
      { t: "I think people", k: "bold" },
      { t: "… " },
      { t: "because", k: "bold" },
      { t: "… " },
      { t: "For example", k: "bold" },
      { t: ", …" },
    ],
  ];
}

/** Plain English of a sentence list (for speech matching and reading aloud). */
export function plain(sentences: Sentence[]): string {
  return sentences.map((s) => s.map((p) => p.t).join("").replace(/\s+/g, " ").trim()).join(" ");
}

export function sentenceText(sentence: Sentence): string {
  return sentence.map((p) => p.t).join("").replace(/\s+/g, " ").trim();
}

/** Cue words per chunk, said in order (the warm-up and the join round). */
export const CUES: Record<ChunkKey, string[]> = {
  start: ["many", "special", "result", "year", "age", "with"],
  middle1: ["teacher", "realise", "if", "although"],
  middle2: ["effort", "instead", "progress"],
  end: ["believe", "score", "so… that", "thanks to", "accepted", "life"],
};

/** The cue words of the whole MIDDLE (join round): teacher → realise → if → although → effort → instead → progress. */
export const MIDDLE_CUES = [...CUES.middle1, ...CUES.middle2];

/** Milestones of the answer tracker: how much of the 2 minutes is ready. */
export const TRACK = {
  /** Lesson 2 while learning the START. */
  start: { states: ["current", "todo", "todo", "todo"], seconds: 0 },
  startDone: { states: ["done", "todo", "todo", "todo"], seconds: 15 },
  middle: { states: ["done", "current", "todo", "todo"], seconds: 15 },
  middle1Done: { states: ["done", "current", "todo", "todo"], seconds: 40 },
  middleDone: { states: ["done", "done", "todo", "todo"], seconds: 70 },
  end: { states: ["done", "done", "current", "todo"], seconds: 70 },
  endDone: { states: ["done", "done", "done", "todo"], seconds: 90 },
  q3: { states: ["done", "done", "done", "current"], seconds: 90 },
  q3Done: { states: ["done", "done", "done", "done"], seconds: 120 },
} as const satisfies Record<string, Tracker>;
