import { msgs } from "./shared";
import type { ChoiceOption, LessonContext, LessonFlow } from "./types";

/*
 * "Speakingga tanishtiruv" (spec 11 Dec 2026): the first lesson every new student sees. How many points each part gives,
 * which part is easiest to score in, what each part needs, and the student picks the part to start with.
 * Text approved by Umid word for word (screens 1–8 rewritten by him 11 Dec). Free, no AI, no API call.
 */

export const SPEAKING_INTRO_STEP = "speaking-intro";

/** The part the student picks on the last screen ("Bilmayman" = not sure). */
export type StartPart = "1.1" | "1.2" | "2" | "3" | "unknown";
export const START_PARTS: readonly StartPart[] = ["1.1", "1.2", "2", "3", "unknown"];
export const isStartPart = (v: unknown): v is StartPart => typeof v === "string" && (START_PARTS as readonly string[]).includes(v);

/** Lesson 0 of each part; "Bilmayman" opens Part 1.2 lesson 0, today's default start. */
export const START_HREF: Record<StartPart, string> = {
  "1.1": "/learn/part-1-1-lesson-0",
  "1.2": "/learn/part-1-2-lesson-0",
  "2": "/learn/part-2-lesson-0",
  "3": "/learn/part-3-lesson-0",
  unknown: "/learn/part-1-2-lesson-0",
};

/** The id of the last screen's pick (kept in the lesson's answers). */
export const START_CHOICE_ID = "si-9-part";

/** How long until the exam, asked on the last screen (Umid, 13 Dec). "gt3m" (more than 3 months) gets a note and, about 8 weeks later, one Telegram reminder. */
export type ExamWhen = "lt2w" | "lt1m" | "1to3m" | "gt3m" | "unknown";
export const EXAM_WHENS: readonly ExamWhen[] = ["lt2w", "lt1m", "1to3m", "gt3m", "unknown"];
export const isExamWhen = (v: unknown): v is ExamWhen => typeof v === "string" && (EXAM_WHENS as readonly string[]).includes(v);
export const EXAM_CHOICE_ID = "si-9-exam";
/** The speaking exam's exact date on the last screen ("YYYY-MM-DD"), or "unknown" when the student taps "Aniq sanani bilmayman". */
export const EXAM_DATE_ID = "si-9-exam-date";
export const EXAM_DATE_UNKNOWN = "unknown";

/** How far away a date is, in the range question's terms (so the note for "3 oydan ko‘p" and its reminder still work). */
export function examWhenFromDays(days: number): ExamWhen {
  if (days < 14) return "lt2w";
  if (days <= 31) return "lt1m";
  if (days <= 92) return "1to3m";
  return "gt3m";
}

// Approved by Umid 13 Dec: the exam question, its options, the lead line and the note for "3 oydan ko‘p".
const EXAM_LEAD = "Bu darslar imtihoniga oz qolgan va B1 dan B2 yoki C1 ga chiqmoqchi bo‘lganlar uchun eng tez yo‘l.";
const EXAM_QUESTION = "Imtihoningizga qancha qoldi?";
const EXAM_OPTIONS: ChoiceOption[] = [
  { id: "lt2w", label: "2 haftadan kam" },
  { id: "lt1m", label: "1 oygacha" },
  { id: "1to3m", label: "1–3 oy" },
  { id: "gt3m", label: "3 oydan ko‘p" },
  { id: "unknown", label: "Bilmayman" },
];
export const EXAM_FAR_NOTE =
  "Imtihoningizga hali vaqt bor, bu yaxshi. Hozircha umumiy ingliz tilingizni kuchaytirishga e’tibor bering: so‘z boyligi, grammatika, ko‘proq gapirish. Bu darslardagi strukturalar imtihonga oz qolganda eng ko‘p foyda beradi, ularni imtihondan 3–4 hafta oldin boshlang. Vaqti kelganda sizga eslatib qo‘yaman.";

// Approved by Umid 11 Dec: the small tag on the part the mock result recommends.
export const START_RECOMMENDED_TAG = "Mock natijangiz bo‘yicha tavsiya";

// Approved by Umid 11 Dec: screen 9's options.
const START_OPTIONS: ChoiceOption[] = [
  { id: "1.1", label: "Part 1.1: savollarga qisqa javob" },
  { id: "1.2", label: "Part 1.2: ikki rasmni solishtirish" },
  { id: "2", label: "Part 2: 2 daqiqalik hikoya" },
  { id: "3", label: "Part 3: fikrni himoya qilish" },
  { id: "unknown", label: "Bilmayman" },
];

// Umid's line (11 Dec); "To‘Ppa-To‘g‘ri" in his message read as a typo for "To‘ppa-to‘g‘ri".
const RIGHT = "To‘ppa-to‘g‘ri, Part 1.1 dan ball olish osonroq. Hamma partga deyarli bir xil ball beriladi, lekin darajalari har xil.";
// Approved by Umid 11 Dec: the reply to a wrong pick on screen 6.
const WRONG = "Aslida Part 1.1 dan ball olish osonroq. Hamma partga deyarli bir xil ball beriladi, lekin mashaqqati har xil.";

// Approved by Umid 11 Dec
export const FREE_CHECK_LINE = "🎁 Part 1.1 va 1.2 ning oxirgi darsida javobingizni sun’iy intellekt **bepul** baholaydi va birinchi natijangiz bilan solishtiradi.";

const startOptions = (ctx: LessonContext): ChoiceOption[] =>
  START_OPTIONS.map((o) => (o.id === ctx.startRecommended ? { ...o, tag: START_RECOMMENDED_TAG } : o));

export const SPEAKING_INTRO: LessonFlow = {
  step: SPEAKING_INTRO_STEP,
  title: "Speakingga tanishtiruv",
  number: null,
  // Only used if the last screen's pick is somehow missing: today's default start.
  next: { href: START_HREF.unknown },
  // 14 Dec (session replays: students waited for each bubble, then tapped through and rated 1–2 stars): quicker bubbles,
  // the length in the top bar, and the four part screens shown two by two (no text changed).
  minutes: 3,
  fastReveal: true,
  screens: [
    {
      // Umid, 13 Dec: screen 1 was too long, so it is split in two (no text removed). This screen: who the lessons are for.
      id: "si-1",
      title: "Speakingga tanishtiruv",
      button: () => "Davom etish",
      items: () =>
        msgs(
          // DRAFT (Claude, 14 Dec): what happens now, before the lesson begins. Umid writes the final line.
          "Hozir birinchi dars boshlanadi: 3 daqiqada speaking imtihonining har bir partida nima baholanishini bilib olasiz.",
          "Aziz o’quvchi, bu dars havaskor o’qituvchi tomonidan, maqsadi katta o’quvchilar uchun qurildi. O’qituvchi hozirda sizga o’rgatadigan usullarni shaxsan yillar davomida kashf qilib, CEFR (Multilevel) imtihonidan C1 natijani qo’lga kiritgan. Darslarni hozircha hammasi bepul, sizga maroqli o’qish tilayman!",
          // Approved by Umid 13 Dec. "C1" is said once per screen: the founder line already says it, so this one says "shu o‘qituvchi".
          "Bu darslar ingliz tili kamida B1 darajada bo‘lgan o‘quvchilar uchun. Agar siz B1 dasiz va B2 yoki C1 olmoqchi bo‘lsangiz, to‘g‘ri joydasiz.",
          "Darslarni sun’iy intellekt emas, shu o‘qituvchi tuzgan. Usullar o‘quvchilar bilan sinalgan va rasmiy baholash mezonlariga asoslangan. Sun’iy intellekt faqat javobingizni baholashda yordam beradi.",
        ),
    },
    {
      id: "si-1b",
      title: "Speakingga tanishtiruv",
      button: () => "Davom etish",
      items: () => [
        ...msgs(
          "Bilsangiz kerak, speakingda 3 ta part bor.",
        ),
        {
          kind: "card",
          lines: [
            { text: "Lekin har bir partga necha ball berilishini bilasizmi?" },
            { text: "Qaysi partning ballarini olish osonroq ekanligini-chi?" },
            { text: "Yaxshi ball olish uchun har bir Part o’quvchidan nima talab qilishini-chi?" },
          ],
        },
        ...msgs(
          "Ko‘pchilik buni to‘liq tushunmasdan, speakingdan past natija oladi (hatto ingliz tili yaxshi bo’lganlar ham past ball olishlarining sababi shu).",
          "Keling, avval sizga yaxshilab partlar o‘zi qanday va sizdan nima so’rayotganini tushuntirib beraman. Shunda ortiqcha so’z va grammatikasiz ham bor ingliz tilingizdan foydalanib ballingizni ko’tarishingiz mumkin. Faqat siz chalg‘imasdan darsni oxirgacha tugatishingiz kifoya😉",
          // Approved by Umid 13 Dec: the structures come in the part lessons; then the lesson begins.
          "Bu dars faqat imtihon bilan tanishtiradi. Strukturalar, tayyor javob usullari va asosiy taktikalarni har bir partning o‘z darslarida to‘liq o‘rgataman.",
          "Demak, darsni boshlaymiz!",
        ),
      ],
    },
    {
      // 14 Dec: Part 1.1 and 1.2 on one screen (was si-2 and si-3; text unchanged).
      id: "si-2",
      title: "Part 1.1 va 1.2",
      button: () => "Davom etish",
      items: () => [
        ...msgs(
          "Part 1.1 da 3 ta savolga javob beramiz. Har biriga 5 soniya tayyorlanish va 30 soniya gapirish vaqti beriladi. (Buni ko’pchilik biladi)",
          "Bu partga **5 ball** beriladi. 5 dan 5 olish uchun A2 (elementary) darajadan balandroq gapirsak yetarli. O’ylashimcha siz bemalol buni qila olasiz!"),
        ...msgs(
          "Part 1.2 da ikkita rasm beriladi. Ular har doim bir-biriga qarama-qarshi bo‘ladi. 3 ta savolga javob beramiz: birinchisi ikkala rasm haqida, keyingi ikkitasi mavzuga doir qo‘shimcha savol (follow-up questions)",
          "Bu partga ham **5 ball** beriladi. Lekin endi 5 ball olish uchun B1 darajada, ya’ni kuchli B1 da gapirishimiz kerak. Buni ham eplasa bo’ladi. (1.2 darsda batafsil tushuntiriladi)"),
      ],
    },
    {
      // 14 Dec: Part 2 and Part 3 on one screen (was si-4 and si-5; text unchanged).
      id: "si-4",
      title: "Part 2 va 3",
      button: () => "Davom etish",
      items: () => [
        ...msgs(
          "Bilasiz, Part 2 da 1 daqiqa tayyorlanib, 2 daqiqa gapiramiz.",
          "Bunga ham **5 ball** beriladi. Lekin endi B2 darajada gapirishimiz kerak. Ko‘rdingizmi, borgan sari qiyinlashib boryapti. (Part 2 darsda to‘liq taktika tushuntiriladi)"),
        ...msgs(
          "Part 3 ni ham bilasiz, sharti oson: ideyalarni o‘zi berib qo‘yadi. 1 daqiqa tayyorlanib, 2 daqiqa gapiramiz.",
          "Bu partga **6 ball** beriladi. Lekin uni olish qiyinroq: C1 darajada gapirishimiz va ichida bog‘lovchilar ishlatishimiz kerak.",
          "Part qiyin demayapman, ball olish qiyinroq. (Part 3 darsida hamma qiladigan xatoni nimaligini va qanday oldini olishni o’rgatiladi.)",
          // Approved by Umid 13 Dec: tells the student the question screen comes next.
          "Endi sizga bitta savol beraman: qanchalik tushunganingizni tekshirib olamiz."),
      ],
    },
    {
      id: "si-6",
      title: "Savol",
      button: () => "Davom etish",
      items: () => [
        ...msgs("Qaysi biridan 5 ball olish osonroq deb o’ylaysiz?"),
        {
          kind: "choice",
          id: "si-6-easiest",
          reveal: true,
          ordered: true,
          layout: "stack",
          options: [
            { id: "p11", label: "Part 1.1: 3 ta savolga 30 soniyadan, A2 darajada gapirib", correct: true, right: [RIGHT] },
            { id: "p2", label: "Part 2: 2 daqiqa, B2 darajada gapirib", wrong: [WRONG] },
            { id: "p3", label: "Part 3: 2 daqiqa, C1 darajada, bog‘lovchilar bilan", wrong: [WRONG] },
          ],
        },
      ],
    },
    {
      id: "si-7",
      title: "Aqlli reja",
      button: () => "Davom etish",
      items: () =>
        msgs(
          "Writingda ham shunaqa-ku, to‘g‘rimi? Part 1.1 va 1.2 dan ball oson olinadi, part 2 dan zo‘rg‘a. (writing darslar yaqinda ilovaga qo’shiladi)",
          "Shuning uchun aqlli odam oson partlarni zo‘r qiladi: 1.1 va 1.2 ni, kerak bo‘lsa Part 2 ni ham. Chunki B2 darajada gapirish oson, C1 da gapirish qiyin. Part 3 dan 6 dan 4 ball olsak ham zo‘r.",
          "Biz ham shunday reja qilamiz.",
        ),
    },
    {
      id: "si-8",
      title: "Endi nima qilamiz",
      button: () => "Davom etish",
      items: () => [
        ...msgs(
          "Men o‘rgatadigan texnikalar bilan hammasi oson. Har bir partni bittalab oson yo’l bilan tushuntirib beraman. Siz faqat darslarni qilib, mashqlarni bajarib borishingiz kerak.",
          "**Maqsad: iloji boricha kamroq dars qilib, ko‘proq natija olish.** Tushunaman, sizni ham vaqtingiz tig’iz, imtihonga oz vaqt qolgan. Lekin darslarni barchasini ko’rib chiqqaningizda esa, butunlay boshqa odamga aylanasiz.",
        ),
        // Approved by Umid 11 Dec: the free check line. It names only the parts whose last lesson really has a free AI score
        // today (Part 1.1 and 1.2 lesson 7); Part 2's last lesson has free checks without AI, and Part 3 has no lesson 7 yet.
        { kind: "card", lines: [{ text: FREE_CHECK_LINE }] },
      ],
    },
    {
      id: "si-9",
      title: "Qaysi partdan boshlaymiz?",
      finish: true,
      startChoice: START_CHOICE_ID,
      button: () => "Birinchi darsni boshlash",
      // A date, or "Aniq sanani bilmayman" and then a range; and a part.
      ready: (ctx) => isExamWhen(ctx.answers[EXAM_CHOICE_ID]) && isStartPart(ctx.answers[START_CHOICE_ID]),
      items: (ctx) => [
        ...msgs(EXAM_LEAD),
        // Owner, 13 Dec: the exact speaking date first; no Skip. "Aniq sanani bilmayman" (small) opens the range question,
        // because many students only learn their speaking day about a week before, and a made-up date is worse than none.
        { kind: "exam-date", id: EXAM_DATE_ID, rangeId: EXAM_CHOICE_ID },
        ...(ctx.answers[EXAM_DATE_ID] === EXAM_DATE_UNKNOWN
          ? [...msgs(EXAM_QUESTION), { kind: "choice", id: EXAM_CHOICE_ID, free: true, ordered: true, layout: "stack", options: EXAM_OPTIONS } as const]
          : []),
        ...(ctx.answers[EXAM_CHOICE_ID] === "gt3m" ? msgs(EXAM_FAR_NOTE) : []),
        // Approved by Umid 11 Dec: screen 9's question.
        ...msgs("Qaysi partda ko‘proq qiynalasiz? Shu partdan boshlaymiz."),
        { kind: "choice", id: START_CHOICE_ID, free: true, ordered: true, layout: "stack", options: startOptions(ctx) },
      ],
    },
  ],
};
