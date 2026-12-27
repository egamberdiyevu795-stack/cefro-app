import { ADVICE, FAILURE, milestoneMessage, msgs } from "./shared";
import type { Item, LessonFlow, Screen } from "./types";

/** Lesson 5: the story is done (1:30); 3-SAVOL in progress. */
const T = { boshi: "done", ortasi: "done", oxiri: "done", savol3: "progress", timer: 90 } as const satisfies Partial<Screen>;

const FORMULA = (): Item => ({
  kind: "card",
  lines: [{ text: "1 · I think people…" }, { text: "2 · because…" }, { text: "3 · For example, …" }],
});

/** Part 2, lesson 5 text (Uzbek): 3-SAVOL, the three-step formula. */
export const PART2_LESSON_5: LessonFlow = {
  step: "part-2-lesson-5",
  title: "Part 2 · 5-dars",
  number: 5,
  next: { href: "/learn/part-2-lesson-8", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "l5-1",
      ...T,
      button: () => "Misolni ko’rish",
      items: () => [
        ...msgs("Endi oxirgi qism — 3-savol. Bu yerda javob yodlanmaydi: fikr sizniki, formula meniki.", "Formula atigi 3 qadam:"),
        FORMULA(),
        ...msgs(
          "Eng muhimi: “people” so’zi. U javobingizni umumiy fikrga aylantiradi, o’z hikoyangizga emas. 1-darsdagi tuzoqni eslang!",
          "Misolga esa o’z hikoyangizni ishlatsangiz bo’ladi, faqat fikrdan keyin.",
          "Eslatma: kamdan-kam hollarda 3-savol sizning o’zingiz haqida bo’ladi (masalan, “Would you do it again?”). Unda o’zingiz haqida javob bering.",
        ),
      ],
    },
    {
      id: "l5-2",
      ...T,
      pinned: { taskId: FAILURE, highlight: 3 },
      button: () => "Endi siz",
      items: () => [
        { kind: "msg", text: "Mana formula ishda:" },
        {
          kind: "audio",
          seconds: 20,
          listen: true,
          text: "I **think** failure can be very useful for **young people**, **because** it shows them their weak points and teaches them to work harder. **For example**, when I failed my first mock exam, I understood what I needed to improve, and that helped me in the real exam.",
        },
        ...msgs(
          "Ko’rdingizmi? Misol — sizning hikoyangizdagi o’sha mock imtihon. Yangi narsa o’ylab topish shart emas.",
          "Faqat ahamiyat berish kerak bo’lgan narsa — taxminan 30 soniya gapirish. Javobingiz uzunligini 30 soniyaga yetkazishga harakat qiling. Formuladan foydalaning!",
        ),
      ],
    },
    {
      id: "l5-3",
      ...T,
      pinned: { taskId: ADVICE, highlight: 3 },
      button: () => "Davom etish",
      items: () => [
        { kind: "msg", text: "Navbat sizda! Formula bilan javob bering, taxminan 30 soniya." },
        { kind: "msg", text: "Murakkab gap shart emas. Bilgan so’zlaringiz bilan sodda gapiring, faqat xato qilmaslikka harakat qiling. Shuning o’zi yetadi." },
        FORMULA(),
        { kind: "speak", id: "q3-speak" },
      ],
    },
    {
      id: "l5-done",
      finish: true,
      boshi: "done",
      ortasi: "done",
      oxiri: "done",
      savol3: "done",
      timer: 120,
      fullAnswer: true,
      button: () => "6-darsga o’tish",
      retry: { label: "Yana urinish", screenId: "l5-3", when: ({ answers }) => answers["q3-speak"] !== "passed" },
      items: (ctx) => [
        milestoneMessage(ctx.answers["q3-speak"] === "passed", "Tabriklayman! Javobingiz to’liq: 2 daqiqa."),
        { kind: "msg", text: "Endi uni haqiqiy savolda sinab ko’ramiz: javobingizni AI baholaydi." }, // Approved by Umid, 27 Dec
      ],
    },
  ],
};
