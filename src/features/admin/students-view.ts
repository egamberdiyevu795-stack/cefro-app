import { ADMIN_COPY } from "@/content/copy/admin";
import type { Left } from "@/domain/access";

/** Pure wording for the Students page, so every sentence is tested. */
const copy = ADMIN_COPY.students;

export function leftText(left: Left): string {
  return left === "unlimited" ? "unlimited" : String(left);
}

/** "Aziza Karimova (aziza@example.com)", or just the email when the student has no name. */
export function whoText(student: { name: string | null; email: string }): string {
  return student.name ? `${student.name} (${student.email})` : student.email;
}

/** The sentence shown after a click: what happened and what the student has now. */
export function balanceSentence(kind: "mock" | "retry", delta: 1 | -1, student: { name: string | null; email: string }, left: Left): string {
  const what = kind === "mock" ? "full mock" : "retry";
  const noun = kind === "mock" ? copy.mocksNoun(left) : copy.retriesNoun(left);
  return (delta === 1 ? copy.gave : copy.took)(what, whoText(student), leftText(left), noun);
}

/** After a +1 / −1 on a part: "Gave 1 Part 2 test to …. They now have 2 Part 2 tests left." */
export function partTestSentence(part: string, delta: 1 | -1, student: { name: string | null; email: string }, left: number): string {
  return (delta === 1 ? copy.gavePartTest : copy.tookPartTest)(part, whoText(student), left);
}

/** "5 Dec 2026" in Tashkent time. */
export function shortDate(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 5 * 60 * 60 * 1000);
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  return `${d.getUTCDate()} ${month} ${d.getUTCFullYear()}`;
}

export function dateTime(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 5 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${shortDate(iso)}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** What one logged change did, in English (the Uzbek describeChange is for students' eyes). */
export function describeChangeEnglish(change: {
  addMocks?: number;
  addRetries?: number;
  mocksUnlimited?: boolean;
  retriesUnlimited?: boolean;
  practiceUnlimited?: boolean;
  practicePerDay?: number | null;
  accessManager?: boolean;
  lesson7Ai?: boolean;
  addPartTests?: { part: string; n: number };
  reason?: string;
}): string {
  const parts: string[] = [];
  const signed = (n: number, one: string, many: string) => `${n > 0 ? "+" : "−"}${Math.abs(n)} ${Math.abs(n) === 1 ? one : many}`;
  if (change.addMocks) parts.push(signed(change.addMocks, "full mock", "full mocks"));
  if (change.addRetries) parts.push(signed(change.addRetries, "retry", "retries"));
  if (change.addPartTests) parts.push(signed(change.addPartTests.n, `Part ${change.addPartTests.part} test`, `Part ${change.addPartTests.part} tests`));
  if (change.practicePerDay !== undefined) parts.push(change.practicePerDay === null ? "single-part tests a day: default" : `single-part tests a day: ${change.practicePerDay}`);
  if (change.accessManager !== undefined) parts.push(change.accessManager ? "made access manager" : "removed as access manager");
  if (change.lesson7Ai !== undefined) parts.push(change.lesson7Ai ? "AI-scored lesson 7 on" : "AI-scored lesson 7 off");
  if (change.mocksUnlimited !== undefined || change.retriesUnlimited !== undefined || change.practiceUnlimited !== undefined) parts.push("unlimited setting changed");
  const text = parts.join(", ") || "change";
  return change.reason === "invite" ? `${text} (invite reward)` : text;
}
