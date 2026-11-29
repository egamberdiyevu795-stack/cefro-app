import { CUES, END_SETS, TRACK, endSentences } from "./answer";
import { endDetailsReady } from "./details";
import { END_FIELDS, FAILURE, HAPPY_DAY, ROUND_1_MSG, msgs, notebookMessage } from "./shared";
import type { Item, LessonFlow } from "./types";

/** Part 2, lesson 4 text (Uzbek): OXIRI, the flip drill and the full answer. Starts with the 20-second warm-up. */
export const PART2_LESSON_4: LessonFlow = {
  step: "part-2-lesson-4",
  title: "Part 2 · 4-dars",
  number: 4,
  tracker: TRACK.end,
  next: { href: "/learn/part-2-lesson-5", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l4-warmup",
      button: () => "Davom etish",
      items: () => [
        { kind: "msg", text: "BOSHI va O’RTASI ni ayting. 20 soniya, tayanch so’zlardan:" },
        {
          kind: "warmup",
          seconds: 20,
          cues: [
            { chunk: "start", name: "BOSHI", words: CUES.start },
            { chunk: "middle1", name: "O’RTASI", words: [...CUES.middle1, ...CUES.middle2] },
          ],
        },
      ],
    },
    {
      id: "l4-1",
      button: () => "Boshladik",
      items: () =>
        msgs(
          "Endi oxirgi qism — OXIRI. U 2-savolga javob beradi va savolga qarab o’zgaradi.",
          "Lekin tashvishlanmang: butun gapni emas, faqat bir nechta so’zni almashtirasiz.",
          "Avval baxtli kun uchun oxirini o’rganamiz, keyin uni boshqa savolga moslashtiramiz.",
        ),
    },
    {
      id: "l4-2",
      pinned: { taskId: HAPPY_DAY, highlight: 2 },
      button: () => "Davom etish",
      ready: ({ done }) => !!done["end-rounds"],
      items: ({ details, done }) => {
        const out: Item[] = [
          { kind: "msg", text: "Qaysi universitetga kirgansiz yoki kirmoqchisiz? Inglizcha yozing." },
          { kind: "form", id: "end-details", fields: END_FIELDS },
        ];
        if (done["end-details"] && endDetailsReady(details)) {
          out.push(
            { kind: "text", sentences: endSentences(details, "happy"), q: 2, legend: ["score", "slot"] },
            { kind: "msg", text: ROUND_1_MSG },
            { kind: "rounds", id: "end-rounds", chunk: "end", sentences: endSentences(details, "happy"), q: 2 },
          );
        }
        return out;
      },
    },
    {
      id: "l4-3",
      pinned: { taskId: FAILURE, highlight: 2 },
      button: () => "Davom etish",
      ready: ({ done }) => !!done["end-flip"],
      items: ({ details, done }) => {
        const out: Item[] = [
          { kind: "msg", text: "Yangi savol! Endi xuddi shu oxirini muvaffaqiyatsizlik uchun ayting." },
          { kind: "msg", text: "Faqat ( ) dagi so’zlarni almashtiring. Yordam pastda." },
          {
            kind: "flip",
            id: "end-flip",
            gaps: endSentences(details, "gaps"),
            target: endSentences(details, "bad"),
            help: [
              { text: `${END_SETS.happy.score} → ${END_SETS.bad.score}` },
              { text: `${END_SETS.happy.feeling} → ${END_SETS.bad.feeling}` },
              { text: `${END_SETS.happy.thanks} → ${END_SETS.bad.thanks}` },
              { text: `${END_SETS.happy.was} → ${END_SETS.bad.was}` },
              { text: `${END_SETS.happy.day} → ${END_SETS.bad.day}` },
            ],
          },
        ];
        if (done["end-flip"]) {
          out.push(
            { kind: "msg", tone: "good", text: "✓ Zo’r! 5 ta so’z almashdi, va oxiri butunlay boshqa savolga javob berdi." },
            {
              kind: "card",
              title: "Biz qilgan ishlar",
              lines: [
                { mark: "check", text: "2-savolga javob berildi (maksimal baho 1 dan 3 ga ko’tarildi)." },
                { mark: "check", text: "Nima noto’g’ri ketdi, aytildi." },
                { mark: "check", text: "Qanday his qildingiz, aytildi." },
              ],
            },
          );
        }
        return out;
      },
    },
    {
      id: "l4-4",
      finish: true,
      tracker: TRACK.endDone,
      button: () => "5-darsga o’tish",
      fullAnswer: ["start", "middle", "end"],
      shape: () => "correct",
      items: ({ details }) => [
        { kind: "msg", text: "✓ Hikoyangiz to’liq tayyor! 1 daqiqa 30 soniya." },
        { kind: "msg", text: "Endi faqat bitta narsa qoldi: 3-savol, oxirgi 30 soniya. Shundan so’ng javobingiz to’liq 2 daqiqa bo’ladi." },
        notebookMessage("OXIRI ni"),
        { kind: "text", title: "Daftaringizga yozing: OXIRI", sentences: endSentences(details, "happy") },
      ],
    },
  ],
};
