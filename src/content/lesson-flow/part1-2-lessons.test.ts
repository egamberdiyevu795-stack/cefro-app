import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LESSON_FLOWS, getLessonFlow, type Item, type LessonContext } from "./index";
import {
  BETTER_WORDS,
  MODEL_A,
  PAIRS,
  PATTERNS,
  PART12_STEPS,
  SAY_QUESTIONS,
  TYPE_SET_1,
  TYPE_SET_2,
  checkPicture,
  decodeFollowUp,
  decodePicture,
  decodeQuiz,
  encodeFollowUp,
  encodePicture,
  encodeQuiz,
  part12Open,
  plainText,
} from "./part1-2-pieces";
import { clearLessonRetryResults, isProgressStep, parseResume } from "@/domain/lessons/progress";

const ctx = (answers: Record<string, string> = {}): LessonContext => ({
  intro: { exam: { kind: "days", days: 7, minutesPerDay: 10 } },
  details: {},
  extras: {},
  roundPeeks: {},
  answers,
  mistakes: {},
});

const STEPS = ["part-1-2-lesson-0", "part-1-2-lesson-1", "part-1-2-lesson-2", "part-1-2-lesson-3"];
const flow = (step: string) => getLessonFlow(step)!;
const screen = (step: string, id: string) => flow(step).screens.find((s) => s.id === id)!;
/** Everything a screen shows, as text: messages, cards, options and piece data (`**bold**` marks removed). */
const shown = (step: string, id: string, c: LessonContext = ctx()) => JSON.stringify(screen(step, id).items(c)).replace(/\*\*/g, "");
const msgsOf = (items: Item[]) => items.flatMap((i) => (i.kind === "msg" ? [i] : []));

/*
 * The spec's Uzbek (and English) text, screen by screen, copied from "CEFRO Part 1.2 lessons: all screens"
 * (docs/lessons/part1-2-screens.html on the spec branch). Each line must appear exactly in its screen.
 */
const SPEC: Record<string, Record<string, string[]>> = {
  "part-1-2-lesson-0": {
    "p12-0-1": [
      "Part 1.2 nisbatan oson qism, ayniqsa darajangiz B1 bo’lsa. Lekin aynan shuning uchun ko’pchilik unga tayyorlanmaydi va ball yo’qotadi. Men sizga (har doimgidek) faqat ballingizni ko’tarish uchun kerakli narsalarni o’rgataman.",
      "Ekranda ikkita rasm chiqadi va sizga 3 ta savol beriladi. Har bir savoldan oldin bir necha soniya tayyorlanasiz.",
      "Bundan keyin ikki nomni ishlatamiz: rasm savoli (4-savol) va qo’shimcha savollar (5 va 6-savollar).",
    ],
    "p12-0-2": [
      "Bu yerda vaqt juda qisqa, shuning uchun hozir sizga 2 ta tayyor narsa beraman.",
      "1 · Rasm skeleti — rasm savoli (4-savol) uchun. Har qanday ikki rasmni 45 soniyada tasvirlab berishingizga yordam beradigan tayyor gaplar.",
      "2 · Uchta javob qolipi — qo’shimcha savollar (5 va 6) uchun. Savol turiga qarab, unga mos qolipni ishlatasiz.",
    ],
    "p12-0-3": [
      "Oldinda nima bor? Darslar shunday:",
      "1-dars (4 daqiqa) — Ikki sir. 4 ball bilan 5 ball orasidagi farqni shu yerda ko’rasiz.",
      "2-dars (14 daqiqa) — Rasm skeleti. Har qanday ikki rasmni 45 soniyada tasvirlashga ulgurasiz.",
      "3-dars (12 daqiqa) — Uchta savol turi. Qo’shimcha savollarga 30 soniyada javob berasiz.",
      "4-dars (5 daqiqa) — To’liq 1.2. Imtihondagidek, vaqt bilan mashq qilasiz.",
      "5-dars (2 daqiqa) — Imtihon kuni qoidalari. Har xil vaziyatga tayyor bo’lasiz: nima bo’lsa ham, nima qilishni bilasiz.",
      "6-dars (12 daqiqa, 3 mavzu) — Mashq va yakuniy sinov. Osondan qiyinga, oxirgisi xuddi imtihondagidek.",
      "Hammasi ~45 daqiqa. Bir kunda yoki bir necha kunga bo’lib qilsangiz ham bo’ladi.",
    ],
  },
  "part-1-2-lesson-1": {
    "p12-1-1": [
      "Part 1.2 ni ko’pchilik oson deb o’ylaydi va yaxshi tayyorlanmaydi. Natijada 5 ball o’rniga 3 yoki 4 ball oladi.",
      "Part 1.2 bahosi (5 dan)",
      "B1 darajadagi til + 2 ta savolga javob → 3",
      "B1 darajadagi til + 3 ta savolga javob → 4",
      "B1 dan yuqori grammatika va lug’at + 3 ta savolga javob → 5",
      "Bu darsda ikkita sirni o’rganamiz: birinchisi rasm savoli haqida, ikkinchisi qo’shimcha savollar haqida.",
    ],
    "p12-1-2": [
      "1-sir: 4 dan 5 ga chiqish uchun B1 dan yuqori grammatika va lug’at kerak. Oddiy gaplar bilan 4 dan yuqori ball olish qiyin.",
      "Lekin buning uchun murakkab gapirish shart emas: 2–3 ta to’g’ri ishlatilgan murakkab tuzilma va bir nechta yaxshiroq so’z yetarli. Ikki javobni solishtirib ko’ring:",
      "In the first picture, there are some people on a plane. They are sitting and reading. In the second picture, there is a train, and many people are travelling. The plane is faster than the train.",
      "In the first picture, I can see passengers on a plane, whereas the second one depicts people travelling by train. In the first one, the passengers appear to be quite relaxed. The most striking difference is that the plane is much faster, while the train is more spacious.",
      "Qaysi biri 5 ballga yaqinroq?",
    ],
    "p12-1-3": [
      "Shuning uchun skeletimizdagi ba’zi so’zlar ataylab biroz yuqoriroq darajada: depicts, appear to be, the most striking difference.",
      "Lekin hamma so’zni murakkab qilmaymiz. Noto’g’ri ishlatilgan “chiroyli” so’z ballni pasaytiradi, hamma so’zi kitobiy javob esa yodlanganga o’xshaydi. Shuning uchun har bir javobda 2–3 ta yaxshi so’z yetarli.",
    ],
    "p12-1-4": [
      "2-sir: qo’shimcha savollarga atigi 30 soniya beriladi. Shuning uchun birinchi gapingiz savolga javob bo’lishi kerak. Aks holda vaqt tugaydi, javob esa hali aytilmagan bo’ladi.",
      "Endi ikki o’quvchini eshiting. Ikkalasi ham 5-savolga javob berdi. Qaysi biri savolga javob berdi deb o’ylaysiz?",
      "What are the advantages of travelling by plane?",
      "Well, nowadays people travel a lot, especially in summer. My family also travels every year, usually to Samarkand. When we choose how to travel, we always compare the price and the time, and I think the biggest advantage of planes is…",
      "I believe the main advantage is that planes are very fast, which means that people save a lot of time. Another key advantage is that flights are quite comfortable.",
    ],
    "p12-1-5": [
      "Dilnozaning ingliz tili yaxshi, lekin bu savolga javob berilmagan bo’lib qoladi: 3 ta savoldan biriga javob bo’lmasa, maksimal 3 ball. Sherbek esa birinchi gapda javob berdi, keyin uni tushuntirdi.",
    ],
    "p12-1-6": [
      "Endi o’zingiz tanlang. 6-savolga eng yaxshi birinchi gap qaysi?",
      "Why do some people prefer travelling by train?",
      "Trains are interesting. I like trains very much.",
      "Bu savolga javob emas: odamlar nega poyezdni tanlashini aytmadi.",
      "I believe the main reason is that trains are cheaper, which means that families can save money.",
      "To’g’ri! Birinchi gapda javob + B1 dan yuqori tuzilma (“which means that”).",
      "Last year I travelled to Bukhara by train with my family.",
      "Bu o’z hikoyangiz. Savol esa odamlar nega poyezdni afzal ko’rishi haqida.",
      "Qayta urinib ko’ring",
    ],
    "p12-1-done": [
      "✓ Tabriklayman! 1-dars tugadi.",
      "Esda tuting",
      "Rasm savoli: 2–3 ta murakkab tuzilma va yaxshiroq so’z → 5 ball sari yo’l.",
      "Qo’shimcha savollar: birinchi gap = savolga javob.",
      "Keyingi darsda rasm savoli uchun tayyor skeletni o’rganamiz.",
    ],
  },
  "part-1-2-lesson-2": {
    "p12-2-1": [
      "Aslida rasmni tasvirlash uchun ko’p so’z kerak emas. Faqat to’g’ri so’zlarni ishlatish kerak: kim, nima qilyapti, qayerda va qanday ko’rinadi.",
      "Har bir javobda shulardan 2–3 tasini ishlatsangiz yetarli.",
    ],
    "p12-2-2": [
      "Mana rasm savoli (4-savol) uchun skelet. Avval birinchi rasmni to’liq tasvirlaysiz, keyin ikkinchisini, oxirida esa farqini aytasiz.",
      "kim + nima + qayerda",
      "qanday ko’rinadi",
      "farq",
      "Kalit iboralar ballni ko’taradi: “appear to be”, “In contrast” va “while” B1 dan yuqori tuzilmalar. Shuning uchun ularni yaxshilab yodlab oling.",
    ],
    "p12-2-3": ["Mana skelet ishda:", "What can you see in these pictures?", "Ko’rdingizmi? Faqat qavs ichidagilar rasmga qarab tanlandi. Qolgani o’sha skelet."],
    "p12-2-4-r1": ["Endi uni ovoz chiqarib o’qing. Diqqat: keyingi bosqichlarda skelet so’zlari asta-sekin yashiriladi."],
    "p12-2-4-r2": ["Zo’r, 1-bosqich tayyor! Endi skelet so’zlarining faqat bosh harflari qoldi. Xotiradan aytib ko’ring."],
    "p12-2-4-r3": ["✓ 2-bosqich tayyor! Oxirgi bosqich: skelet butunlay yashirin."],
    "p12-2-5": [
      "45 soniya juda tez o’tadi. Ko’pchilik birinchi rasm haqida gapirib qoladi, ikkinchi rasm va farqqa esa vaqt qolmaydi.",
      "Qoida: belgi kelganda gapingizni tugating va darhol keyingi qismga o’ting, birinchi rasm haqida hali aytadigan gapingiz qolgan bo’lsa ham. Faqat bitta rasmni tasvirlash — to’liq bo’lmagan javob.",
    ],
    "p12-2-6": ["Skelet yodingizda! Endi uni yangi rasmlarda sinab ko’ramiz: 10 soniya tayyorlanasiz, keyin 45 soniya gapirasiz, xuddi imtihondagidek."],
    "p12-2-done": [
      "Skeletni daftaringizga xotiradan yozing, qavs o’rnini bo’sh qoldiring. Ostiga “Oddiy → yaxshiroq” so’zlarini ham yozib qo’ying.",
      "Endi Part 1.2 ning qo’shimcha savollari qoldi. Keyingi darsda ular uchun uchta javob qolipini o’rganamiz.",
    ],
  },
  "part-1-2-lesson-3": {
    "p12-3-1": [
      "Qo’shimcha savollar (5 va 6) har xil bo’lsa ham, aslida faqat 3 turga bo’linadi. Turini tanisangiz, qaysi qolipni ishlatishni bilasiz.",
      "Sabab — “What are the advantages of…?”, “Why do some people…?”",
      "Tanlash — “Do you prefer…?”, “Which…?”",
      "O’zingiz haqingizda — “When did you last…?”, “How often do you…?”",
      "Namuna savollarda eng ko’p uchraydigani — sabab so’raydigan savollar: har 10 savoldan taxminan 6 tasi.",
    ],
    "p12-3-3-sabab": ["Har bir qolip birinchi gapdayoq savolga javob beradi. 1-darsdagi sirni eslang!", "Why do some people prefer doing sport indoors?"],
    "p12-3-3-tanlash": ["Do you prefer doing sport indoors or outdoors?"],
    "p12-3-3-ozim": ["When did you last do sport outdoors?"],
    "p12-3-5-1": ["Navbat sizda! Avval savol turini tanlang, keyin 5 soniya tayyorlanib, 30 soniya gapiring.", "What are the advantages of doing sport outdoors?"],
    "p12-3-5-2": ["Which do you prefer: running or swimming?"],
    "p12-3-5-3": ["How often do you do sport?"],
    "p12-3-done": ["Uchta qolipni daftaringizdagi rasm skeleti ostiga yozing.", "Keyingi darsda hammasini birlashtiramiz: imtihondagidek to’liq Part 1.2."],
  },
};

/** Text drawn by the pieces themselves (Part12Pieces.tsx), from the spec. */
const PIECE_TEXT = [
  "MISOL",
  "4-savol · Rasm savoli",
  "10 soniya tayyorlanish, 45 soniya gapirish",
  "5 va 6-savollar · Qo’shimcha savollar",
  "rasmlar mavzusi haqida",
  "5 soniya tayyorlanish, 30 soniya gapirish",
  "Oddiy → yaxshiroq",
  "Joy so’zlari",
  "Vaqt belgilari",
  "0:00–0:15 — birinchi rasm: “The first picture depicts… They appear to be…”",
  "0:15 → ikkinchi rasm: “In contrast, the second picture shows…”",
  "0:30 → farq: “The most striking difference is that…”",
  "0:45 — tugadi.",
  "0:15 → Ikkinchi rasm",
  "0:30 → Farq",
  "0:20 → Tugating",
  "Mashq · Vaqtga qarab o’qing",
  "Vaqtni boshlash",
  "Tayyorlanishni boshlash",
  "Skeletni ko’rish",
  "So’zlar",
  "Ikkala rasm",
  "Skelet",
  "Yaxshiroq so’zlar",
  "Yozuvimni tinglash",
  "Qayta urinish",
  "Javob biroz qisqa",
  "Vaqt tugadi",
  "Ikkinchi rasmga kech o’tdingiz",
  "Ko’rishsiz yana bir marta",
  "Davom etish",
  "Aytish",
  "Ko’rish",
  "Keyinroq davom etaman",
  "Savol {index + 1}/6",
  "Hechqisi yo’q, savol turini tanish birinchi marta qiyin. Mana oson yo’li:",
  "Qanday taniymiz?",
  "why / advantages / benefits → Sabab",
  "prefer / which / … or …? → Tanlash",
  "you + last time / how often → O’zingiz haqingizda",
  "/ 6 to’g’ri",
  "To’g’ri qolip",
  "Birinchi gapda javob",
  "Birinchi gapda savolga javob bering, keyin tushuntiring. Vaqt kam bo’lsa, “For instance” gapini tashlab keting.",
];

describe("Part 1.2 lessons 0–3 (E1)", () => {
  it("are registered before Part 2, in order, and lead into each other", () => {
    const steps = LESSON_FLOWS.map((f) => f.step);
    expect(steps.slice(0, 5)).toEqual(["intro", ...STEPS]);
    expect(STEPS.map((s) => flow(s).title)).toEqual(["Part 1.2 · 0-dars", "Part 1.2 · 1-dars", "Part 1.2 · 2-dars", "Part 1.2 · 3-dars"]);
    expect(STEPS.map((s) => flow(s).number)).toEqual([0, 1, 2, 3]);
    expect(STEPS.map((s) => flow(s).next.href)).toEqual(["/learn/part-1-2-lesson-1", "/learn/part-1-2-lesson-2", "/learn/part-1-2-lesson-3", "/learn/part-1-2-lesson-4"]);
    expect(PART12_STEPS.slice(0, 4)).toEqual(STEPS);
  });

  it("has the spec's screens in order, with the spec's buttons", () => {
    const ids = (s: string) => flow(s).screens.map((sc) => sc.id);
    expect(ids("part-1-2-lesson-0")).toEqual(["p12-0-1", "p12-0-2", "p12-0-3"]);
    expect(ids("part-1-2-lesson-1")).toEqual(["p12-1-1", "p12-1-2", "p12-1-3", "p12-1-4", "p12-1-5", "p12-1-6", "p12-1-done"]);
    expect(ids("part-1-2-lesson-2")).toEqual(["p12-2-1", "p12-2-2", "p12-2-3", "p12-2-4-r1", "p12-2-4-r2", "p12-2-4-r3", "p12-2-5", "p12-2-6", "p12-2-done"]);
    expect(ids("part-1-2-lesson-3")).toEqual([
      "p12-3-1", "p12-3-2",
      "p12-3-3-sabab", "p12-3-3-tanlash", "p12-3-3-ozim",
      "p12-3-4-sabab", "p12-3-4-tanlash", "p12-3-4-ozim",
      "p12-3-5-1", "p12-3-5-2", "p12-3-5-3",
      "p12-3-done",
    ]);
    const buttons = (s: string) => flow(s).screens.map((sc) => sc.button?.(ctx()) ?? null);
    expect(buttons("part-1-2-lesson-0")).toEqual(["Usul qanday?", "Davom etish", "Ketdik!"]);
    expect(buttons("part-1-2-lesson-1")).toEqual(["Boshladik!", null, "2-sir", null, "Keyingisi", "Davom etish", "2-darsga o’tish"]);
    expect(buttons("part-1-2-lesson-2")).toEqual(["Skeletni ko’rish", "Misolni ko’rish", "Yodlashni boshlash", "Davom etish", "Davom etish", "Davom etish", "Davom etish", "Davom etish", "3-darsga o’tish"]);
    expect(buttons("part-1-2-lesson-3")).toEqual([
      "Mashq qilish", "Qoliplarni ko’rish", "Keyingisi", "Keyingisi", "Yodlashni boshlash", "Davom etish", "Davom etish", "Davom etish", "Keyingi savol", "Keyingi savol", "Davom etish", "4-darsga o’tish",
    ]);
    expect(STEPS.slice(1).map((s) => flow(s).next.small?.label ?? null)).toEqual(["Keyinroq davom etaman", "Keyinroq davom etaman", "Keyinroq davom etaman"]);
    expect(flow("part-1-2-lesson-3").screens.filter((sc) => sc.title).map((sc) => sc.title)).toEqual(["Qolip 1/3", "Qolip 2/3", "Qolip 3/3"]);
  });

  it("copies every spec line exactly into its screen (with the ’ apostrophe)", () => {
    for (const [step, screens] of Object.entries(SPEC)) {
      for (const [id, lines] of Object.entries(screens)) {
        const text = shown(step, id);
        for (const line of lines) expect(text, `${step} ${id}`).toContain(JSON.stringify(line).slice(1, -1));
      }
    }
    const all = STEPS.flatMap((s) => flow(s).screens.map((sc) => JSON.stringify(sc.items(ctx())))).join(" ");
    // Uzbek uses ’ (never ' or ‘) for o’, g’ and the glottal stop.
    expect(all).not.toMatch(/[OoGg]['‘][a-z]/);
  });

  it("the pieces draw the spec's own words", () => {
    const source = readFileSync(join(process.cwd(), "src/features/lesson-flow/Part12Pieces.tsx"), "utf8");
    for (const text of PIECE_TEXT) expect(source, text).toContain(text);
  });

  it("the agreed wording for text the spec does not give: 3.2 feedback, the late-switch hint; “difference” by 0:35 (the spec's check), started at 0:30 (2.6 hint)", () => {
    const source = readFileSync(join(process.cwd(), "src/features/lesson-flow/Part12Pieces.tsx"), "utf8");
    for (const text of [
      "Bu sabab haqidagi savol.",
      "Bu tanlash haqidagi savol.",
      "Bu o’zingiz haqingizdagi savol.",
      "“difference” — 0:35 gacha",
      "Farq haqidagi gapni 0:30 da boshlang",
      "Birinchi rasm haqidagi gapni 0:15 gacha tugating, keyin ayting: “In contrast, the second picture shows…”",
    ])
      expect(source, text).toContain(text);
    expect(source).not.toMatch(/“difference” — 0:30|savoli\./);
    expect(source.match(/“difference” — 0:35 gacha/g)).toHaveLength(2);
    expect(source).toContain('(t.heard.at["difference"] ?? Infinity) <= 35');
  });

  it("feedback depends on the pick, in green or with the amber line (never red)", () => {
    const first = (id: string, answers: Record<string, string>) => msgsOf(screen("part-1-2-lesson-1", id).items(ctx(answers)))[0];
    expect(first("p12-1-3", { "p12-1-closer": "b" })).toMatchObject({
      tone: "good",
      text: "To’g’ri! B javobda “whereas”, “appear to be” va “while” bor: bular murakkab tuzilmalar. “Depicts”, “spacious” esa B1 dan yuqori so’zlar.",
    });
    expect(first("p12-1-3", { "p12-1-closer": "a" })).toMatchObject({
      tone: "mistake",
      text: "Afsuski, yo’q. A javob ham yaxshi: gaplar to’g’ri va ikkala rasm aytilgan. Lekin hammasi oddiy tuzilmalar: “there are… there is… faster than”. Bu B1 darajasi, ya’ni maksimal 4.",
    });
    expect(first("p12-1-5", { "p12-1-answered": "sherbek" })).toMatchObject({ tone: "good", text: "To’g’ri! Sherbek birinchi gapdayoq javob berdi: “the main advantage is that planes are very fast”." });
    expect(first("p12-1-5", { "p12-1-answered": "dilnoza" })).toMatchObject({
      tone: "mistake",
      text: "Afsuski, yo’q. Dilnoza javobga juda yaqin keldi, lekin aynan afzallikni aytadigan joyda vaqt tugadi.",
    });
    // 1.6 must be answered correctly (retry), and the pronunciation buttons follow 1.3.
    const fix = screen("part-1-2-lesson-1", "p12-1-6").items(ctx()).find((i) => i.kind === "choice");
    expect(fix).toMatchObject({ kind: "choice", retry: true });
    expect(shown("part-1-2-lesson-1", "p12-1-3")).toContain('"phrases":["whereas","depicts","appear to be","spacious","the most striking difference"]');
  });

  it("example students are Sherbek and Dilnoza; pictures are the app's Part 1.2 pairs", () => {
    const audio = screen("part-1-2-lesson-1", "p12-1-4").items(ctx()).filter((i) => i.kind === "audio");
    expect(audio.map((a) => a.kind === "audio" && [a.speaker, a.seconds])).toEqual([["Dilnoza", 30], ["Sherbek", 22]]);
    for (const p of PAIRS.A) expect(readFileSync(join(process.cwd(), "public", p.src), "utf8")).toContain("<svg");
    for (const p of PAIRS.B) expect(readFileSync(join(process.cwd(), "public", p.src)).subarray(8, 12).toString("ascii")).toBe("WEBP");
  });

  it("the English model answers are the spec's, word for word", () => {
    expect(plainText(MODEL_A)).toBe(
      "The first picture depicts a group of young people working out in a spacious gym. They appear to be concentrating on their exercises. In contrast, the second picture shows some people playing football in a park, and they seem to be enjoying themselves in the fresh air. The most striking difference is that the first sport is done indoors, while the second one is done outdoors.",
    );
    expect(PATTERNS.map((p) => plainText(p.model))).toEqual([
      "I believe the main reason is that the weather doesn't matter in a gym, which means that people can train all year round. Another key reason is that gyms have special equipment. For instance, my brother goes to the gym every winter.",
      "If I had to choose, I would definitely go for outdoor sports, mainly because fresh air is good for my health. Although gyms have their benefits, I feel much more relaxed in a park.",
      "The last time I did sport outdoors was last weekend, when I played football with my friends. To be honest, I found it quite enjoyable, because I hadn't seen them for weeks.",
    ]);
    expect(PATTERNS.map((p) => plainText(p.gaps))).toEqual([
      "I believe the main reason is that …, which means that …. Another key reason is that …. For instance, ….",
      "If I had to choose, I would definitely go for …, mainly because …. Although the other one has its benefits, ….",
      "The last time I … was when, when I …. To be honest, I found it quite enjoyable / rather tiring, because ….",
    ]);
    expect(TYPE_SET_1.map((q) => q.type)).toEqual(["sabab", "tanlash", "ozim", "sabab", "tanlash", "ozim"]);
    expect(TYPE_SET_2.map((q) => q.text.replace(/\*\*/g, ""))).toEqual([
      "What are the benefits of living in a village?",
      "Which do you prefer: summer or winter?",
      "How often do you go to the cinema?",
      "Why do many people learn English?",
      "Do you prefer reading or listening to music?",
      "When did you last travel by train?",
    ]);
    expect(SAY_QUESTIONS.map((q) => q.type)).toEqual(["sabab", "tanlash", "ozim"]);
    expect(BETTER_WORDS.map((w) => `${w.plain} → ${w.better}`)).toEqual([
      "busy → crowded", "big → spacious", "quiet → peaceful", "happy → cheerful", "doing sport → working out", "looking at → concentrating on", "having fun → enjoying themselves",
    ]);
  });

  it("answer map: none in lessons 0–1, 4-SAVOL in progress from 2.2, then 4 ✓ and 5 in progress in lesson 3 (one current part: P1.2-B1)", () => {
    for (const s of ["part-1-2-lesson-0", "part-1-2-lesson-1"]) expect(flow(s).screens.every((sc) => !sc.part12Map)).toBe(true);
    expect(flow("part-1-2-lesson-2").screens.map((sc) => sc.part12Map?.join(",") ?? null)).toEqual([null, ...Array(8).fill("progress,,")]);
    expect(flow("part-1-2-lesson-3").screens.every((sc) => sc.part12Map?.join(",") === "done,progress,")).toBe(true);
  });

  it("rounds get harder (full → first letters → hidden), and timed tasks start only on a tap", () => {
    const pieces = (s: string) => flow(s).screens.flatMap((sc) => sc.items(ctx())).flatMap((i) => (i.kind === "p12" ? [i] : []));
    expect(pieces("part-1-2-lesson-2").flatMap((i) => (i.piece.type === "rounds" ? [i.piece.rounds] : []))).toEqual([[1], [2], [3]]);
    expect(pieces("part-1-2-lesson-3").flatMap((i) => (i.piece.type === "rounds" ? [i.piece.rounds] : []))).toEqual([[1, 2, 3], [1, 2, 3], [1, 2, 3]]);
    // Every interactive piece holds the button back until it is done, and no lesson starts with a warm-up.
    for (const s of STEPS) {
      expect(flow(s).screens.some((sc) => sc.id.endsWith("-warmup"))).toBe(false);
      for (const p of pieces(s)) if (["rounds", "timed-read", "picture-task", "type-quiz", "follow-up"].includes(p.piece.type)) expect(p.id, p.piece.type).not.toBe("");
    }
    const items = screen("part-1-2-lesson-2", "p12-2-6").items(ctx());
    expect(part12Open(items, ctx(), false)).toBe(true);
    expect(part12Open(items, ctx({ "p12-2-say": "b1-k1-w3-t41-p0-c14" }), false)).toBe(false);
    expect(part12Open(items, ctx(), true)).toBe(false);
  });

  it("honest milestones: the 'you can now…' line only after the check passed, otherwise a retry", () => {
    const done2 = screen("part-1-2-lesson-2", "p12-2-done");
    const pass2 = ctx({ "p12-2-say": encodePicture({ both: true, skeleton: true, words: 3, seconds: 41, peeks: 0, contrastAt: 14 }) });
    const fail2 = ctx({ "p12-2-say": encodePicture({ both: true, skeleton: false, words: 1, seconds: 25, peeks: 1, contrastAt: null }) });
    expect(msgsOf(done2.items(pass2))[0]).toMatchObject({ tone: "good", text: "✓ Tabriklayman! Endi ikki rasmni 45 soniyada tasvirlay olasiz. Lekin shu yerda to’xtamang: esda qolishi uchun yana ozgina mashq kerak." });
    expect(msgsOf(done2.items(fail2))[0]).toEqual({ kind: "msg", text: "Skeletning asosini o’rgandingiz. Hali to’liq chiqmadi, bu normal holat: yana bir marta urinib ko’ring yoki keyingi darslarda mashq qilamiz." });
    expect(msgsOf(done2.items(ctx()))[0]).not.toHaveProperty("tone");
    expect(done2.retry).toMatchObject({ label: "Yana urinish", screenId: "p12-2-6" });
    expect(done2.retry!.when(fail2)).toBe(true);
    expect(done2.retry!.when(pass2)).toBe(false);

    const done3 = screen("part-1-2-lesson-3", "p12-3-done");
    const f = (pattern: boolean, first: boolean) => encodeFollowUp({ pattern, first, seconds: 27, peeks: 0 });
    const pass3 = ctx({ "p12-3-say-1": f(true, true), "p12-3-say-2": f(true, false), "p12-3-say-3": f(true, true) });
    const fail3 = ctx({ "p12-3-say-1": f(true, true), "p12-3-say-2": f(false, true), "p12-3-say-3": f(true, false) });
    expect(msgsOf(done3.items(pass3))[0]).toMatchObject({ tone: "good", text: "✓ Tabriklayman! Endi qo’shimcha savollarga 30 soniyada javob berishni bilasiz." });
    expect(msgsOf(done3.items(fail3))[0]).toEqual({
      kind: "msg",
      text: "Uchta qolipni o’rgandingiz, lekin hali to’liq chiqmadi, bu normal holat. Yana bir marta urinib ko’ring yoki keyingi darsda mashq qilamiz.",
    });
    expect(done3.retry).toMatchObject({ label: "Yana urinish", screenId: "p12-3-5-1" });
    expect(done3.retry!.when(fail3)).toBe(true);
    expect(done3.retry!.when(pass3)).toBe(false);
  });

  it("free checks: both pictures, the skeleton and the better words are heard in the words, not judged by AI", () => {
    expect(checkPicture(plainText(MODEL_A))).toEqual({ both: true, skeleton: true, words: 4 });
    expect(checkPicture("In the first picture there is a plane. The plane is fast.")).toEqual({ both: false, skeleton: false, words: 0 });
    expect(checkPicture("The first picture shows a crowded plane, in contrast the second one is peaceful. The difference is the speed.")).toEqual({ both: true, skeleton: false, words: 2 });
  });

  it("results are kept next to the lesson progress as short answers the server accepts (no new tables)", () => {
    const pic = { both: true, skeleton: false, words: 3, seconds: 41, peeks: 2, contrastAt: null };
    expect(decodePicture(encodePicture(pic))).toEqual(pic);
    const fu = { pattern: true, first: false, seconds: 30, peeks: 1 };
    expect(decodeFollowUp(encodeFollowUp(fu))).toEqual(fu);
    expect(decodeQuiz(encodeQuiz(3, 5))).toEqual({ set1: 3, set2: 5 });
    expect(decodeQuiz(encodeQuiz(5, null))).toEqual({ set1: 5, set2: null });
    for (const step of STEPS) expect(isProgressStep(step)).toBe(true);
    expect(isProgressStep("part-1-2-lesson-9")).toBe(false);
    const answers = { "p12-2-say": encodePicture(pic), "p12-3-say-1": encodeFollowUp(fu), "p12-3-quiz": encodeQuiz(3, 5), "p12-2-r1": "peek-0", "p12-2-timing": "c1-d0" };
    expect(parseResume({ index: 3, at: Date.now(), answers })?.answers).toEqual(answers);
  });

  it("a retry clears only the result its milestone checks", () => {
    const results = { answers: { "p12-2-say": "b1-k0-w1-t20-p0-cx", "p12-2-r3": "peek-0" }, roundPeeks: {}, practice: {} };
    expect(clearLessonRetryResults("part-1-2-lesson-2", "p12-2-6", results).answers).toEqual({ "p12-2-r3": "peek-0" });
    const three = { answers: { "p12-3-say-1": "q1-a1-t20-p0", "p12-3-say-2": "q0-a1-t20-p0", "p12-3-say-3": "q1-a0-t20-p0", "p12-3-quiz": "s5-x" }, roundPeeks: {}, practice: {} };
    expect(clearLessonRetryResults("part-1-2-lesson-3", "p12-3-5-1", three).answers).toEqual({ "p12-3-quiz": "s5-x" });
  });
});
