import type { ExamPartId } from "@/domain/speaking/exam-part";

/** Where a part's own lessons are (the "all lessons of this part" link). */
export function partLessonsHref(part: ExamPartId): string {
  switch (part) {
    case "1.1":
      return "/learn?part=1.1";
    case "1.2":
      return "/learn?part=1.2";
    case "2":
      return "/learn";
    case "3":
      return "/learn/part-3";
  }
}
