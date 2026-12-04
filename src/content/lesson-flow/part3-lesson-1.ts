import type { Item, LessonContext, LessonFlow } from "./types";
import { card, msg, msgs, task, NEXT_SMALL } from "./part3-shared";

/** How many of lesson 1's three tasks were right the first time (picks are kept in `answers`, wrong fixes in `mistakes`). */
export const l1FirstTry = (ctx: Pick<LessonContext, "answers" | "mistakes">): number =>
  (ctx.answers["p3-1-sherbek"] === "against" ? 1 : 0) + (ctx.answers["p3-1-both"] === "sherbek" ? 1 : 0) + ((ctx.mistakes["p3-1-fix"] ?? 0) === 0 ? 1 : 0);

const SHERBEK_FOR_ONLY =
  "Many people think homework should be banned. First, students would have more free time for their hobbies, because after school they are very tired. Also, they would feel less stress, which is good for their health. And finally, they could spend more time with their families. So I agree that homework should be banned.";
const DILNOZA_READS = "Homework should be banned. More free time for hobbies. Less stress for students. Helps students remember lessons. Teaches independence.";
const SHERBEK_OWN =
  "Those who agree with this idea say that students would have more free time for their hobbies. This is important because hobbies help them relax after a long school day. On the other hand, homework helps students remember what they learned, which means they forget less before exams.";

const HW = "p3-card-2";
const pick = (id: string, a: string, b: string): Item => ({
  kind: "choice", id, advance: true, layout: "row",
  options: [
    { id: a.toLowerCase(), label: a, english: true },
    { id: b.toLowerCase(), label: b, english: true },
  ],
});

/** Part 3, lesson 1 (Uzbek, from docs/lessons/part3-screens.md): Ikki sir. Spotting only, no speaking. Practice card 2 on 1.2–1.6. */
export const PART3_LESSON_1: LessonFlow = {
  step: "part-3-lesson-1",
  title: "Part 3 · 1-dars",
  number: 1,
  next: { href: "/learn/part-3-lesson-2a", small: NEXT_SMALL },
  screens: [
    {
      id: "p3-1-1",
      button: () => "Misolda ko’rsat",
      items: () => [
        ...msgs(
          "Ko’pchilik Part 3 ni qiyin deb o’ylaydi. Aslida to’g’ri usul bilan u ancha oson.",
          "Bu darsda Part 3 dagi ikkita sirni o’rganamiz. Ikkalasi ham hozirgi ingliz tilingiz bilan, yangi narsa o’rganmasdan ball qo’shadi. Ya’ni haqiqiy shortcut!",
          "1-sir: ikkala tomon haqida ham gapiring. Faqat FOR yoki faqat AGAINST haqida gapirsangiz, ingliz tilingiz qanchalik yaxshi bo’lmasin, maksimal 3 ball olasiz.",
        ),
        card("Part 3 bahosi (6 dan)", "Faqat bir tomon → maksimal 3", "Ikkala tomon → maksimal 4", "Ikkala tomondan 2 tadan fikr, har biri sabab bilan + C1 darajadagi til → 5–6"),
      ],
    },
    {
      id: "p3-1-2",
      items: () => [
        msg("Sherbekning javobini eshiting. U qaysi tomonni unutdi?"),
        task(HW),
        { kind: "p3-audio", audio: "l1-sherbek-for-only", speaker: "Sherbek", seconds: 30, text: SHERBEK_FOR_ONLY },
        pick("p3-1-sherbek", "FOR", "AGAINST"),
      ],
    },
    {
      id: "p3-1-3",
      button: () => "Keyingisi",
      items: (ctx) => [
        ctx.answers["p3-1-sherbek"] === "against"
          ? msg("To’g’ri! Sherbek faqat FOR haqida gapirdi. Ingliz tili yaxshi, lekin maksimal 3 ball.", "good")
          : msg("Afsuski, unday emas. Sherbek 3 ta FOR (tarafdor) fikrni aytdi, lekin AGAINST (qarshi) dan bittasi ham yo’q. Shuning uchun maksimal 3 ball.", "mistake"),
        msg("Mana nega ingliz tili yaxshi bo’lganlar ham Speakingda ba’zida past ball olishadi: ular shu sirni bilmaydi."),
        msg("Sherbekka bitta gap qo’shish yetardi, shunda maksimal ball 4 ga chiqardi: \"On the other hand, homework helps students remember their lessons.\""),
      ],
    },
    {
      id: "p3-1-4",
      items: () => [
        ...msgs(
          "2-sirni ko’pchilik biladi, lekin amal qilmaydi, ba’zilar esa umuman bilmaydi: ekrandagi fikrlarni o’qib bermang. **O’qib bersangiz, ingliz tilingiz qanday bo’lishidan qat’i nazar, 1 ball olasiz.**",
          "Ekrandagi gaplar sizning javobingiz emas, faqat yordam. Ularni o’z so’zlaringiz bilan ayting. Fikr qiyin bo’lsa, hech bo’lmasa undagi bir-ikki so’zni o’zingiz bilgan so’z bilan almashtiring. Va har doim sabab qo’shing.",
          "Endi ikki o’quvchini eshiting. Qaysi biri ko’proq ball oladi?",
        ),
        task(HW),
        { kind: "p3-audio", audio: "l1-dilnoza-reads", speaker: "Dilnoza", text: DILNOZA_READS },
        { kind: "p3-audio", audio: "l1-sherbek-own-words", speaker: "Sherbek", text: SHERBEK_OWN },
        pick("p3-1-both", "Dilnoza", "Sherbek"),
      ],
    },
    {
      id: "p3-1-5",
      button: () => "Keyingisi",
      items: (ctx) => [
        task(HW),
        ctx.answers["p3-1-both"] === "sherbek"
          ? msg("To’g’ri! Dilnoza ekrandagi gaplarni o’qib berdi, shuning uchun unga 1 ball. Sherbek esa har bir fikrni o’z gapiga aylantirib, sabab qo’shdi, shuning uchun u 4 ballgacha olishi mumkin.", "good")
          : msg("Afsuski, yo’q. Dilnoza ko’proq fikr aytdi, lekin hammasini ekrandan o’qidi, shuning uchun unga 1 ball. Sherbek esa kamroq fikr aytdi, lekin har birini tushuntirdi, shuning uchun u 4 ballgacha olishi mumkin.", "mistake"),
        {
          kind: "card",
          lines: [
            { text: "\"Less stress for students.\" → ekrandan o’qish", mark: "cross" },
            { text: "\"Students would feel less stress, because they would have more time to rest.\" → o’z gapingiz + sabab", mark: "check" },
          ],
        },
      ],
    },
    {
      id: "p3-1-6",
      button: () => "Keyingisi",
      items: () => [
        msg("Endi o’zingiz tuzating. AGAINST tomonidagi “teaches independence” (mustaqillikni o’rgatadi) fikri uchun qaysi gap ballni saqlab qoladi?"),
        task(HW, "teaches independence"),
        {
          kind: "choice", id: "p3-1-fix", retry: true, layout: "stack",
          options: [
            { id: "a", label: "A · \"Teaches independence.\"", english: true, wrong: ["Bu ekrandagi gapning o’zi, ya’ni o’qib berish.", "Qayta urinib ko’ring"] },
            {
              id: "b", label: "B · \"Homework teaches students to work on their own, which means they don't need help from their parents all the time.\"", english: true, correct: true,
              right: ["To’g’ri! O’z so’zlaringiz + sabab."],
            },
            { id: "c", label: "C · \"Homework is very boring for me.\"", english: true, wrong: ["Bu ekrandagi fikr emas, faqat o’zingiz haqingizda.", "Qayta urinib ko’ring"] },
          ],
        },
      ],
    },
    {
      id: "p3-1-7",
      finish: true,
      button: () => "2-darsga o’tish",
      items: (ctx) => {
        const first = l1FirstTry(ctx);
        return [
          msg("✓ Tabriklayman! 1-dars tugadi. Endi Part 3 dagi eng katta ikki xatoni bilasiz.", "good"),
          card("Esda tuting", "✓ Ikkala tomon: FOR va AGAINST.", "✓ O’qimang: o’z gapingiz + sabab."),
          card(undefined, first === 3 ? "Natijangiz: 3 / 3 topshiriq birinchi urinishda ✓" : `Natijangiz: ${first} / 3 birinchi urinishda, 3 / 3 bajarildi`),
          msg("Keyingi darsda bu ikki sirni bitta tayyor skeletga joylaymiz."),
        ];
      },
    },
  ],
};
