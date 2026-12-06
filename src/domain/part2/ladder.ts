import { CARDS, MIDDLE_CUES, DETAILS, buildAnswer, cardById, slotsFor, type BuiltAnswer, type CardFit, type Sentence, type Tier } from "./answer";
import { answerDetails } from "./chunk-rounds";
import type { ExtraDetails, StartDetails } from "./start-details";

/*
 * Lesson 6, the practice ladder (plan: "Part 2, lesson 6 text"): the seven real cards from easy (a few words change) to
 * hard (the story needs two bridge lines, one at the start and one at the end; the MIDDLE never changes). Built on the
 * master answer (answer.ts); only the Team card's lines are the lesson's own (plan 6.6).
 */
export interface LadderCard {
  /** Short key used in screen and item ids. */
  key: string;
  /** The speaking task's id (the card the student sees pinned). */
  taskId: string;
  /** The name in the level list ("Happy day, Trying and failing …"). */
  short: string;
  tier: Tier;
  card: CardFit;
}

export const TIER_LABEL: Record<Tier, string> = { easy: "Oson", normal: "O’rtacha", hard: "Qiyin" };

/** Team (plan 6.6): the role goes into the START line, the names are Aziz and Sardor, and the MIDDLE has no bridge line. */
const TEAM: CardFit = (() => {
  const base = cardById("b2-part2-working-in-a-team") as CardFit;
  const { middleBridge: _unused, ...rest } = base;
  void _unused;
  return {
    ...rest,
    q1: "The task was to prepare for [exam] with my friends [friend1] and [friend2], and my role was [role].",
    endBridge: "All three of us got the score we needed.",
  };
})();

const SHORT: Record<string, { key: string; short: string }> = {
  "b2-part2-happy-day": { key: "happy", short: "Happy day" },
  "b2-part2-trying-and-failing": { key: "failing", short: "Trying and failing" },
  "b2-part2-advice-from-someone": { key: "advice", short: "Advice" },
  "b2-part2-goal-you-set": { key: "goal", short: "Goal" },
  "b2-part2-important-decision": { key: "decision", short: "Decision" },
  "b2-part2-working-in-a-team": { key: "team", short: "Team" },
  "b2-part2-a-tradition": { key: "tradition", short: "Tradition" },
};

export const LADDER: readonly LadderCard[] = CARDS.map((c) => {
  const card = c.taskId === TEAM.taskId ? TEAM : c;
  return { key: SHORT[c.taskId].key, taskId: c.taskId, short: SHORT[c.taskId].short, tier: c.tier, card };
});

export const ladderCard = (key: string): LadderCard => LADDER.find((c) => c.key === key) as LadderCard;

/** The 1-day plan practises one card per level; longer plans all seven. */
export const ONE_DAY_KEYS: readonly string[] = ["happy", "advice", "team"];
export const ladderIncludes = (key: string, oneDay: boolean): boolean => !oneDay || ONE_DAY_KEYS.includes(key);

/** The Team card's roles ("to check our speaking" first, as in the plan). */
export const ROLES = [DETAILS.role.example, "to plan our study", "to find practice tests"] as const;

/**
 * The student's details in the master answer's keys, with the lesson's own stand-ins (band 7, English, Aziz and Sardor,
 * the chosen role) and, for any detail not entered yet, the master answer's example. The text is read aloud, so it is
 * always complete.
 */
export function ladderDetails(details: StartDetails, extras: ExtraDetails, role?: string): Record<string, string> {
  const own = answerDetails(details, extras);
  const out: Record<string, string> = {};
  for (const [key, spec] of Object.entries(DETAILS)) out[key] = own[key] ?? spec.example;
  out.home = details.place?.trim() || out.home;
  if (role) out.role = role;
  return out;
}

/** The whole answer of a card as the student says it. `own` leaves a detail the student has not entered as a dashed box. */
export function ladderAnswer(key: string, details: StartDetails, extras: ExtraDetails, role?: string): BuiltAnswer {
  const c = ladderCard(key);
  return buildAnswer(c.card, c.card.set, ladderDetails(details, extras, role));
}

export const textOf = (sentences: readonly Sentence[]): string => sentences.map((s) => s.text).join(" ");

/** The sentences a hard card adds (its bridge lines): the START's Q1 line, the END's bridge and its changed closing. */
export const ADDED_IDS = ["start-q1-0", "end-bridge", "end-3"] as const;

/** The emergency exit at 1:30 for a card ("In the end, I got my result, and it was the happiest day of my life."). */
export function emergencyExit(key: string, details: StartDetails, extras: ExtraDetails): string {
  return ladderAnswer(key, details, extras).emergency.text;
}

/** The help card of an easy or normal card: what changes for this card (and, on a normal card, the Q1 sentence). Hard cards have none. */
export function helpLines(key: string, details: StartDetails, extras: ExtraDetails): string[] {
  const c = ladderCard(key);
  const slots = slotsFor(c.card, c.card.set);
  const lines = [`Boshida: many ${slots.intro}`];
  if (c.tier === "normal") lines.push(`1-savol: ${ladderAnswer(key, details, extras).start.slice(1).map((s) => s.text).join(" ")}`);
  lines.push(`Oxirida: ${[slots.result, slots.feel, slots.because, slots.was].join(" · ")}`, `Yopilish: the ${slots.closing} ${slots.tail}`);
  return lines;
}

/** What a hard card adds, for the help while speaking and the "Qo’shilgan gaplar" card. */
export function bridgeLines(key: string, details: StartDetails, extras: ExtraDetails, role?: string): { start: string; end: string } {
  const a = ladderAnswer(key, details, extras, role);
  const bridge = a.end.find((s) => s.id === "end-bridge");
  const closing = a.end.find((s) => s.id === "end-3");
  return { start: a.start[1]?.text ?? "", end: [bridge?.text, closing?.text].filter(Boolean).join(" ") };
}

/** The Q3 sample for the two hard cards' example answers (the student's own opinion fills it in real use). */
export const Q3_SAMPLE: Record<string, string> = {
  team: "I think people usually achieve more in a team, because they share ideas and help each other. For example, when I prepared for my exam with my friends, we corrected each other’s mistakes, and that made us faster.",
  tradition: "I think young people should keep old traditions, because traditions connect families and keep our culture alive. For example, our family dinner reminds me how important my relatives are.",
};

/**
 * The MIDDLE cue of "Yordam" (item 40), fading with the ladder: easy cards show the key phrases of the MIDDLE, normal cards
 * one cue word per sentence (as in the 3b join round), hard cards nothing by default (a counted "Ko’rish" shows the cue words).
 */
export function middleCue(key: string, details: StartDetails, extras: ExtraDetails): { tier: Tier; phrases: string; cues: string } {
  const a = ladderAnswer(key, details, extras);
  const phrases = [...a.middle1, ...a.middle2].flatMap((s) => s.segments.flatMap((g) => (g.kind === "score" ? [g.text] : []))).join(" · ");
  return { tier: ladderCard(key).tier, phrases, cues: MIDDLE_CUES.join(" · ") };
}
