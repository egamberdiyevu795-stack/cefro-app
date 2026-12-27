import type { ExamPartId } from "@/domain/speaking/exam-part";
import type { PartOffer } from "@/domain/part-offer";

export type TaskListRow = {
  id: string;
  title: string;
  href: string;
  /** Under the title: "Practised 04.11.26" once the student has answered it; nothing before. */
  detail?: string;
  /** SAMPLE only (mock mode, `?freq=1`): a made-up "how often asked" label. */
  frequency?: string;
};

/**
 * - "open": the part is live (`PART_LIVE`): its tasks, each a link to its brief.
 * - "demo": not live, mock mode: its tasks open their mock pages, under a "Tez kunda" line.
 * - "soon": not live, real page: the card says "Tez kunda" and lists no task (its pages are a 404).
 */
export type TaskListPartStatus = "open" | "demo" | "soon";

/**
 * The part's first row: a topic picked for the student, as in the exam. Parts 1.2, 2 and 3: "Tasodifiy mavzu" (never
 * practised first, then the least recent). Part 1.1: its only row, a new question set every time.
 */
export type TaskListRandom = {
  href: string;
  title: string;
  detail: string;
};

export type TaskListPart = {
  part: ExamPartId;
  name: string;
  level: string;
  note: string;
  /** The part's timing, once, in the card header: "1 min to prepare · 2 min to speak". */
  timing: string;
  status: TaskListPartStatus;
  /** The rows carry SAMPLE frequency labels: the card says they are made up. */
  sample?: boolean;
  random?: TaskListRandom;
  /** How many of the listed topics the student has practised (shown as "2 of 7 practised"). */
  practisedCount?: number;
  tasks: TaskListRow[];
  /** What this part offers today (free, used, Telegram first, paid), shown as a label before the student taps (domain/part-offer.ts). */
  offer?: PartOffer;
};

type Timed = { preparationSeconds: number; speakingSeconds: number; delivery?: { questions: readonly { speakingSeconds: number }[] } };

const time = (s: number) => (s % 60 === 0 ? `${s / 60} daqiqa` : `${s} soniya`);

/**
 * A part's timing, said once for the whole part (every task of a part has the same timing, checked by the content
 * tests). Part 2 and 3: "1 min to prepare · 2 min to speak". Part 1 (question by question): "3 questions · 30 s each",
 * "3 questions · 45 s for the first, 30 s for the others".
 */
export function timingText(task: Timed): string {
  const questions = task.delivery?.questions;
  if (questions?.length) {
    const [first, ...rest] = questions.map((q) => q.speakingSeconds);
    const count = `${questions.length} ta savol`;
    if (rest.every((s) => s === first)) return `${count} · har biriga ${time(first)}`;
    if (rest.every((s) => s === rest[0])) return `${count} · birinchisiga ${time(first)}, qolganlariga ${time(rest[0])}`;
    return `${count} · ${questions.map((q) => time(q.speakingSeconds)).join(", ")}`;
  }
  return task.preparationSeconds > 0 ? `${time(task.preparationSeconds)} tayyorlanish · ${time(task.speakingSeconds)} gapirish` : `${time(task.speakingSeconds)} gapirish`;
}
