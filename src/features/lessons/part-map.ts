import { examPartOf } from "@/domain/speaking/exam-part";

/**
 * Where a task's own lessons are: Part 1.1 and 1.2 their two maps, Part 2 its map, Part 3 its map. "Dars o’qish" on a
 * locked practice screen goes here instead of the Darslar tab. Falls back to the Darslar tab for anything else.
 */
export function lessonsMapHref(task: { part: number; level: string }): string {
  switch (examPartOf(task)) {
    case "1.1":
      return "/learn?part=1.1";
    case "1.2":
      return "/learn?part=1.2";
    case "2":
      return "/learn";
    case "3":
      return "/learn/part-3";
    default:
      return "/lessons";
  }
}
