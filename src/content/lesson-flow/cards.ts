import { endSentences, middle1Sentences, middle2Sentences, plain, startSentences } from "./answer";
import type { CardLine, Sentence, StudentDetails } from "./types";

/*
 * The practice ladder (plan: "Card-by-card fit (v6)" and lesson 6): seven real Part 2 cards, from easy (only a few words
 * change) to hard (the story needs two bridge lines). The MIDDLE never changes. `topic` is the intro noun ("I have had
 * many {topic}"), `closing` the noun of the last sentence ("the {closing} of my life"), `set` which END words are used.
 */
export type LadderLevel = "easy" | "normal" | "hard";
export type EndSet = "happy" | "bad";

export interface LadderCard {
  /** The speaking task's id. */
  id: string;
  /** Short key used in screen ids. */
  key: string;
  /** The card's title as the student sees it on the card. */
  title: string;
  level: LadderLevel;
  topic: string;
  set: EndSet;
  closing: string;
}

export const LEVEL_LABEL: Record<LadderLevel, string> = { easy: "Oson", normal: "O’rtacha", hard: "Qiyin" };

export const LADDER: readonly LadderCard[] = [
  { id: "b2-part2-happy-day", key: "happy", title: "Happy day", level: "easy", topic: "happy days", set: "happy", closing: "happiest day" },
  { id: "b2-part2-trying-and-failing", key: "failing", title: "Trying and failing", level: "easy", topic: "failures", set: "bad", closing: "worst day" },
  { id: "b2-part2-advice-from-someone", key: "advice", title: "Advice", level: "normal", topic: "pieces of advice", set: "happy", closing: "best advice" },
  { id: "b2-part2-goal-you-set", key: "goal", title: "Goal", level: "normal", topic: "goals", set: "happy", closing: "most important goal" },
  { id: "b2-part2-important-decision", key: "decision", title: "Decision", level: "normal", topic: "important decisions", set: "happy", closing: "best decision" },
  { id: "b2-part2-working-in-a-team", key: "team", title: "Team", level: "hard", topic: "team projects", set: "happy", closing: "best team experience" },
  { id: "b2-part2-a-tradition", key: "tradition", title: "Tradition", level: "hard", topic: "family traditions", set: "happy", closing: "favourite family tradition" },
];

export const ladderCard = (key: string): LadderCard => LADDER.find((c) => c.key === key) as LadderCard;

/** The 1-day plan practises one card per level; longer plans all seven. */
export const ONE_DAY_KEYS: readonly string[] = ["happy", "advice", "team"];
export function ladderIncludes(key: string, daysToExam: number | null): boolean {
  return daysToExam !== 1 || ONE_DAY_KEYS.includes(key);
}

const detail = (t: string) => ({ t, k: "detail" as const });
const fill = (t: string) => ({ t, k: "fill" as const });
const slot = (t: string) => ({ t, k: "slot" as const });

/** The Q1 sentences of a card (the START after the intro line). For the hard cards, the added bridge line. */
export function q1Sentences(card: LadderCard, d: StudentDetails): Sentence[] {
  const exam = d.exam?.trim() || "IELTS";
  const university = d.university?.trim() || "the university of my dreams";
  const grade = d.grade?.trim() || "9th";
  switch (card.key) {
    case "happy":
      return startSentences(d).slice(1);
    case "failing":
      return [[{ t: "I was trying to get " }, detail("band 7"), { t: " in " }, detail(exam), { t: ", because I wanted to study at " }, detail(university), { t: "." }]];
    case "advice":
      return [
        [
          { t: "The advice came from my " },
          detail("English"),
          { t: " teacher, when I was in " },
          detail(grade),
          { t: " grade and had no plans for the future." },
        ],
      ];
    case "goal":
      return [[{ t: "My goal was to get " }, detail("band 7"), { t: " in " }, detail(exam), { t: ", because I wanted to study at " }, detail(university), { t: "." }]];
    case "decision":
      return [[{ t: "In " }, detail(grade), { t: " grade, I decided to learn English seriously." }]];
    case "team":
      return [
        [
          fill("The task was to prepare for IELTS with my friends Aziz and Sardor, and my role was "),
          fill(d.role?.trim() || ROLES[0]),
          fill("."),
        ],
      ];
    default:
      return [
        [
          fill("In my family, we have a tradition of celebrating every big achievement together, with a big dinner at "),
          fill(d.where?.trim() || "home"),
          fill("."),
        ],
      ];
  }
}

/** Team: the three roles the student picks from. */
export const ROLES = ["to check our speaking", "to plan our study", "to find practice tests"] as const;

/** The intro line of the START with this card's topic. */
const intro = (card: LadderCard, d: StudentDetails): Sentence => startSentences(d, card.topic)[0];

/** The END of a card: the set's five words, the card's closing noun, and (hard cards) the added line. */
export function endForCard(card: LadderCard, d: StudentDetails): Sentence[] {
  const base = endSentences(d, card.set);
  const last = base[3].map((p) => (p.k === "slot" ? slot(card.closing) : p));
  const lines = base.slice(0, 3);
  if (card.key === "team") lines.push([fill("All three of us got the score we needed.")]);
  if (card.key === "tradition") lines.push([fill("That evening, my whole family celebrated my result together, and I enjoyed it a lot.")]);
  return [...lines, last];
}

/** The example answers are read aloud, so a detail the student has not entered yet gets a plain stand-in. */
const STAND_IN: StudentDetails = { exam: "IELTS", year: "2020", age: "17", where: "home", who: "my parents", grade: "9th", hours: "2" };
const withStandIns = (d: StudentDetails): StudentDetails => ({ ...STAND_IN, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v && String(v).trim())) });

/** The whole answer for a card: START, MIDDLE, END and a sample question-3 answer. */
export function answerForCard(card: LadderCard, details: StudentDetails) {
  const d = withStandIns(details);
  return {
    start: [intro(card, d), ...q1Sentences(card, d)],
    middle: [...middle1Sentences(d), ...middle2Sentences()],
    end: endForCard(card, d),
    q3: Q3_SAMPLE[card.key] ?? [],
  };
}

const bold = (t: string) => ({ t, k: "bold" as const });
const Q3_SAMPLE: Record<string, Sentence[]> = {
  team: [
    [
      { t: "I " },
      bold("think"),
      { t: " " },
      bold("people"),
      { t: " usually achieve more in a team, " },
      bold("because"),
      { t: " they share ideas and help each other. " },
      bold("For example"),
      { t: ", when I prepared for my exam with my friends, we corrected each other’s mistakes, and that made us faster." },
    ],
  ],
  tradition: [
    [
      { t: "I " },
      bold("think"),
      { t: " young " },
      bold("people"),
      { t: " should keep old traditions, " },
      bold("because"),
      { t: " traditions connect families and keep our culture alive. " },
      bold("For example"),
      { t: ", our family dinner reminds me how important my relatives are." },
    ],
  ],
};

export function answerPlain(card: LadderCard, d: StudentDetails): string {
  const a = answerForCard(card, d);
  return plain([...a.start, ...a.middle, ...a.end, ...a.q3]);
}

/** The emergency exit at 1:30 (plan: "In the end, I got my result, and it was the happiest day of my life."). */
export const exitSentence = (card: LadderCard) => `In the end, I got my result, and it was the ${card.closing} of my life.`;

/** The help card of an easy or normal card: the words that change (and, for a normal card, the Q1 sentence). */
export function helpLines(card: LadderCard, d: StudentDetails): CardLine[] {
  const set = endSentences(d, card.set)
    .flat()
    .filter((p) => p.k === "slot" && p.t !== "?")
    .map((p) => p.t);
  const words = [...new Set(set)].filter((w) => w !== endSentences(d, card.set)[3][1].t);
  const lines: CardLine[] = [
    { text: `Boshida: many ${card.topic}` },
    { text: `Oxirida: ${words.join(" · ")}` },
    { text: `Yopilish: the ${card.closing} of my life` },
  ];
  if (card.level === "normal") lines.splice(1, 0, { text: `1-savol: ${plain(q1Sentences(card, d))}` });
  return lines;
}
