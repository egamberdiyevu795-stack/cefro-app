import type { StudentDetails } from "./types";

/** The student's own details must be filled before the lesson goes on; these say when a field is good enough. */
export const validYear = (v: string | undefined) => !!v && /^(19|20)\d{2}$/.test(v.trim());
export const validAge = (v: string | undefined) => !!v && /^\d{1,2}$/.test(v.trim()) && Number(v) >= 8 && Number(v) <= 70;
const filled = (v: string | undefined) => !!v && v.trim().length > 0;

/** Lesson 2 details: exam, year, age, where, who. */
export function startDetailsReady(d: StudentDetails): boolean {
  return filled(d.exam) && validYear(d.year) && validAge(d.age) && filled(d.where) && filled(d.who);
}

/** Lesson 3 details: the grade and the hours a day. */
export function middleDetailsReady(d: StudentDetails): boolean {
  return filled(d.grade) && filled(d.hours);
}

/** Lesson 4: the university (free text, English). */
export function endDetailsReady(d: StudentDetails): boolean {
  return filled(d.university);
}

/** Keeps what the student typed to plain, short English-looking text (it is shown inside their answer). */
export function cleanDetail(value: string): string {
  return value.replace(/[<>{}[\]\\]/g, "").replace(/\s+/g, " ").slice(0, 60);
}
