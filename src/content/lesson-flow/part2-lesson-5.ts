import { CUES, TRACK } from "./answer";
import { ADVICE, FAILURE, msgs } from "./shared";
import type { LessonFlow } from "./types";

const bold = (t: string) => ({ t, k: "bold" as const });
/** Part 2, lesson 5 text (Uzbek): 3-SAVOL, the three-step frame. Starts with the 20-second warm-up. */
export const PART2_LESSON_5: LessonFlow = {
  step: "part-2-lesson-5",
  title: "Part 2 · 5-dars",
  number: 5,
  tracker: TRACK.q3,
  // Lesson 6 (the practice ladder) is the next slice; until it exists the last button goes back to the dashboard.
  next: { href: "/dashboard", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l5-warmup",
      button: () => "Davom etish",
      items: () => [
        { kind: "msg", text: "20 soniya: butun hikoyangizni tayanch so’zlardan eslab ko’ring." },
        {
          kind: "warmup",
          seconds: 20,
          cues: [
            { chunk: "start", name: "BOSHI", words: CUES.start.slice(0, 3) },
            { chunk: "middle1", name: "O’RTASI", words: ["teacher", "if", "effort", "progress"] },
            { chunk: "end", name: "OXIRI", words: CUES.end.slice(0, 3) },
          ],
        },
      ],
    },
    {
      id: "l5-1",
      button: () => "Misolni ko’rish",
      items: () => [
        ...msgs("Endi oxirgi qism — 3-savol. Bu yerda javob yodlanmaydi: fikr sizniki, formula meniki.", "Formula atigi 3 qadam:"),
        {
          kind: "card",
          lines: [{ text: "1 · I think people…" }, { text: "2 · because…" }, { text: "3 · For example, …" }],
        },
        ...msgs(
          "Eng muhimi: “people” so’zi. U javobingizni umumiy fikrga aylantiradi, o’z hikoyangizga emas. 1-darsdagi tuzoqni eslang!",
          "Misolga esa o’z hikoyangizni ishlatsangiz bo’ladi, faqat fikrdan keyin.",
        ),
      ],
    },
    {
      id: "l5-2",
      pinned: { taskId: FAILURE, highlight: 3 },
      button: () => "Endi siz",
      items: () => [
        { kind: "msg", text: "Mana formula ishda:" },
        {
          kind: "audio",
          seconds: 20,
          q: 3,
          listen: true,
          text: "I think failure can be very useful for young people, because it shows them their weak points and teaches them to work harder. For example, when I failed my first mock exam, I understood what I needed to improve, and that helped me in the real exam.",
          sentences: [
            [
              { t: "I " },
              bold("think"),
              { t: " failure can be very useful for " },
              bold("young people"),
              { t: ", " },
              bold("because"),
              { t: " it shows them their weak points and teaches them to work harder." },
            ],
            [
              bold("For example"),
              { t: ", when I failed my first mock exam, I understood what I needed to improve, and that helped me in the real exam." },
            ],
          ],
        },
        ...msgs(
          "Ko’rdingizmi? Misol — sizning hikoyangizdagi o’sha mock imtihon. Yangi narsa o’ylab topish shart emas.",
          "Faqat ahamiyat berish kerak bo’lgan narsa — taxminan 30 soniya gapirish. Javobingiz uzunligini 30 soniyaga yetkazishga harakat qiling. Formuladan foydalaning!",
        ),
      ],
    },
    {
      id: "l5-3",
      pinned: { taskId: ADVICE, highlight: 3 },
      button: () => "Davom etish",
      ready: ({ done }) => !!done["q3-speak"],
      items: () => [
        { kind: "msg", text: "Navbat sizda! Formula bilan javob bering, taxminan 30 soniya." },
        {
          kind: "card",
          lines: [{ text: "1 · I think people…" }, { text: "2 · because…" }, { text: "3 · For example, …" }],
        },
        {
          kind: "speak",
          id: "q3-speak",
          seconds: 30,
          minSeconds: 20,
          steps: [
            { id: "people", label: "Umumiy fikr (“people”)", words: ["people"], hint: "Umumiy fikr yo’q: “people” so’zini ishlating" },
            { id: "because", label: "Sabab (“because”)", words: ["because"], hint: "Sabab yo’q: “because” bilan sababni ayting" },
            { id: "example", label: "Misol (“for example”)", words: ["for example", "for instance"], hint: "Misol yo’q: “for example” bilan misol keltiring" },
          ],
        },
      ],
    },
    {
      id: "l5-4",
      finish: true,
      tracker: TRACK.q3Done,
      button: () => "6-darsga o’tish",
      fullAnswer: ["start", "middle", "end", "q3"],
      shape: () => "correct",
      items: () => msgs("✓ Tabriklayman! Javobingiz to’liq: 2 daqiqa.", "Endi uni haqiqiy savollarda sinab ko’ramiz: osondan qiyinga."),
    },
  ],
};
