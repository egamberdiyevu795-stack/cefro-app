import { MIDDLE_CUES, TRACK, middle1Sentences, middle2Sentences } from "./answer";
import { ROUND_1_MSG, msgs, notebookMessage } from "./shared";
import type { LessonFlow } from "./types";

/** Part 2, lesson 3b text (Uzbek): O’RTASI, part 2, the join round and the middle milestone. */
export const PART2_LESSON_3B: LessonFlow = {
  step: "part-2-lesson-3b",
  title: "Part 2 · 3-dars",
  number: 3,
  tracker: TRACK.middle1Done,
  next: { href: "/learn/part-2-lesson-4", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l3b-1",
      button: () => "O’qishni boshlash",
      items: () => [
        ...msgs(
          "Endi mashqning sal qiyinroq joyi keldi. Agar berilgan mashqlarni qilib, yodlab olsangiz, marra sizniki. Ozgina mehnat = katta natija. Harakat qilishga arziydi. To’xtab qolmang!",
          "Bu qism keyinchalik ko’p joylarda juda asqotadi.",
        ),
        { kind: "text", sentences: middle2Sentences(), legend: ["score"] },
      ],
    },
    {
      id: "l3b-2",
      button: () => "Davom etish",
      ready: ({ done }) => !!done["middle2-rounds"],
      items: () => [
        { kind: "msg", text: ROUND_1_MSG },
        { kind: "rounds", id: "middle2-rounds", chunk: "middle2", sentences: middle2Sentences() },
      ],
    },
    {
      id: "l3b-join",
      button: () => "Davom etish",
      ready: ({ done }) => !!done["middle-join"],
      items: ({ details }) => [
        {
          kind: "join",
          id: "middle-join",
          chunk: "middle2",
          intro: "Endi ikkala qismni birga, bir nafasda ayting.",
          cues: MIDDLE_CUES,
          sentences: [...middle1Sentences(details), ...middle2Sentences()],
        },
      ],
    },
    {
      id: "l3b-done",
      finish: true,
      tracker: TRACK.middleDone,
      button: () => "4-darsga o’tish",
      shape: () => "correct",
      items: ({ details }) => [
        { kind: "msg", text: "✓ Eng muhim qism tayyor! Ballni ko’taradigan barcha grammatika endi sizda." },
        notebookMessage("O’RTASI ni"),
        { kind: "text", title: "Daftaringizga yozing: O’RTASI", sentences: [...middle1Sentences(details), ...middle2Sentences()] },
        { kind: "msg", text: "Keyingi darsda — OXIRI. U savolga qarab o’zgaradi." },
      ],
    },
  ],
};
