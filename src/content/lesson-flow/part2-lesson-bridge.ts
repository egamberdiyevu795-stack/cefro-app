import type { Item, LessonFlow, LessonContext } from "./types";
import { ladderAnswer, textOf } from "@/domain/part2/ladder";

const card = (lines: string[]): Item => ({ kind: "card", lines: lines.map((text) => ({ text })) });

const choice = (id: string, options: { id: string; label: string; english?: boolean; correct?: boolean; right?: string[]; wrong?: string[] }[]): Item => ({
  kind: "choice", id, options, retry: true, layout: "stack",
});

const qSecret = ["Describe a time when you shared a secret with someone.", "Who did you share it with?", "Why did you decide to tell them?", "How did you feel after sharing it?", "And explain whether you think it’s important to keep secrets."];
const qDisagreement = ["Describe a time you had a disagreement / conflict with someone.", "Who was it with?", "What happened?", "How was it resolved?", "And explain what you learned."];
const qForgive = ["Describe a time when you forgave someone.", "Who was the person?", "What happened?", "How did you forgive them?", "And explain how it changed your relationship."];

export const PART2_LESSON_BRIDGE: LessonFlow = {
  step: "part-2-lesson-bridge",
  title: "Part 2 · 6-dars",
  number: 6,
  next: { href: "/learn/part-2-lesson-6", small: { label: "Keyinroq davom etaman", href: "/dashboard" } },
  screens: [
    {
      id: "bridge-6-1", button: () => "Ko’prikni qanday topaman?",
      items: () => [
        { kind: "msg", text: "Hozirgacha hikoyangiz ko’p mavzularga mos keldi. Lekin ba’zi mavzular boshqacha: masalan, “sir”, “kelishmovchilik” yoki “kechirish”." },
        card(qSecret),
        { kind: "msg", text: "Bunday mavzularda ham hikoyangiz qoladi, O’RTASI umuman o’zgarmaydi. Faqat 2 ta gap qo’shasiz: bittasini BOSHIga, bittasini OXIRIga. Shu 2 gapni “ko’prik” deymiz." },
        // Approved by Umid 13 Dec: students thought the bridge sentences must be memorised too.
        { kind: "msg", text: "Muhim: ko‘prik gaplarni yodlashingiz shart emas. Ular har safar har xil bo‘ladi: savolga qarab, o‘z fantaziyangiz bilan boshini va oxirini moslaysiz. O‘rtasi esa o‘zi qoladi, uni allaqachon bilasiz." },
      ],
    },
    {
      id: "bridge-6-2", button: () => "Misolni ko’rish", ready: (ctx) => !!ctx.extras.friend1?.trim(), saveExtras: true,
      items: (ctx) => [
        { kind: "msg", text: "Ko’prik topish uchun hikoyangizda kimlar va qaysi lahzalar borligini bilsangiz kifoya. Mana hikoyangiz xaritasi:" },
        { kind: "bridge-map" },
        ...(ctx.extras.friend1 ? [] : [{ kind: "extras-form", form: "friend1" } as const]),
        { kind: "msg", text: "Har qanday mavzu uchun shu xaritadan 1 ta odam va 1 ta lahzani tanlaysiz. Ko’prik shundan chiqadi." },
        card(["1. Savollarni o’qing: kim haqida, nima haqida so’rayapti?", "2. Xaritadan 1 ta odam + 1 ta lahza tanlang → BOSHIdagi gap (1-savolga javob).", "3. OXIRIda o’sha odam yoki lahzaga qayting: nima bo’ldi yoki nimani his qildingiz."]),
      ],
    },
    {
      id: "bridge-6-3-pick", button: () => "Davom etish",
      items: (ctx) => [card(qSecret), { kind: "msg", text: "1-qadam: savollar “kim bilan”, “nega aytdingiz” va “qanday his qildingiz” deb so’rayapti. 2-qadam: xaritadan qaysi juftlik eng yaxshi mos keladi?" }, choice("bridge-secret-pair", [
        { id: "a", label: "A · Do’stingiz + birinchi mock imtihondagi past ball", correct: true, right: ["To’g’ri! Past ball haqida odatda hech kimga aytgimiz kelmaydi, demak bu haqiqiy sir. U allaqachon O’RTAda bor: “especially when I got a low score in my first mock exam”."] },
        { id: "b", label: `B · O’qituvchingiz + ${ctx.extras.grade || "[grade]"}-sinfdagi maslahat`, wrong: ["Maslahat sir emas: uni o’qituvchi aytgan, siz hech kimdan yashirmagansiz."] },
        { id: "c", label: "C · Oilangiz + natija kuni", wrong: ["Natijani hamma bilib oladi, demak bu sir emas. Sir — siz yashirgan narsa."] },
      ])],
    },
    {
      id: "bridge-6-3-example", button: () => "Keyingisi",
      items: (ctx) => [
        card(qSecret),
        // Approved by Umid 13 Dec.
        { kind: "msg", text: "Hozir sizga misol ko‘rsatyapman. Bu gaplarni yodlamang, men qanday o‘ylashimni ko‘ring." },
        { kind: "msg", text: "Mana ko’prik, atigi 2 ta gap:" },
        { kind: "audio", speaker: "BOSHI", text: `I have had many secrets, but this one is special for me. **The secret was my low score in my first mock exam, and I shared it only with my friend ${ctx.extras.friend1 || "Aziz"}, because I felt ashamed and needed support.**`, listen: true, listenPhrases: ["felt ashamed", "needed support"] },
        { kind: "folded", label: "O’RTASI — o’zgarmaydi", text: textOf([...ladderAnswer("happy", ctx.details, ctx.extras).middle1, ...ladderAnswer("happy", ctx.details, ctx.extras).middle2]) },
        { kind: "audio", speaker: "OXIRI", text: `When I saw my result, I could not believe my eyes, because it was the score I had dreamed of. I was so happy that I could not sleep that night. Thanks to this result, I was accepted to ${ctx.extras.university || "[university]"}. **After that, I told my family my secret too, and I felt free.** That is why this was the biggest secret I have ever shared.`, listen: true, listenPhrases: ["I felt free"] },
        { kind: "msg", text: "BOSHIdagi gap “kim bilan” va “nega” degan savollarga, OXIRIdagi gap “qanday his qildingiz” degan savolga javob beradi. Oxirgi savol uchun esa 3-savol formulasi: “I think people… because… For example…”." },
      ],
    },
    {
      id: "bridge-6-4-pair", button: () => "Davom etish",
      items: (ctx) => [card(qDisagreement), { kind: "msg", text: "Endi siz tanlaysiz. Qaysi juftlik?" }, { kind: "bridge-map-peek" }, choice("bridge-disagreement-pair", [
        { id: "a", label: "A · Ota-onangiz + ingliz tilini jiddiy o’rganishga qaror", correct: true, right: ["To’g’ri! Ko’p oilada farzand qaysi yo’nalishni tanlashi haqida bahs bo’ladi."] },
        { id: "b", label: "B · Do’stingiz + birinchi mock imtihondagi past ball", wrong: ["Bu yerda kelishmovchilik yo’q: do’stingiz sizni qo’llab-quvvatlagan."] },
        { id: "c", label: `C · O’qituvchingiz + ${ctx.extras.grade || "[grade]"}-sinfdagi maslahat`, wrong: ["O’qituvchi maslahat berdi va siz unga amal qildingiz, demak bahs bo’lmagan."] },
      ]), { kind: "extras-form", form: "medicine" }], ready: (ctx) => !!ctx.extras.medicine?.trim(), saveExtras: true,
    },
    {
      id: "bridge-6-4-start", button: () => "Davom etish",
      items: (ctx) => [card(qDisagreement), { kind: "msg", text: "Endi BOSHIdagi gap. Qaysi biri 1-savolga to’liq javob beradi?" }, { kind: "bridge-map-peek" }, choice("bridge-disagreement-start", [
        { id: "a", label: `I had a disagreement with my parents, because they wanted me to study ${ctx.extras.medicine || "medicine"}, but I wanted to learn English seriously.`, english: true, correct: true, right: ["To’g’ri! Kim bilan va nima bo’lgani bitta gapda."] },
        { id: "b", label: "My parents and I often disagree about many things, for example about my future.", english: true, wrong: ["“Kim bilan” bor, lekin “nima bo’ldi” aniq emas."] },
        { id: "c", label: "I decided to learn English seriously, and my parents were not very happy about it.", english: true, wrong: ["Yaxshi gap, lekin kelishmovchilik nimadan bo’lgani aytilmadi."] },
      ])],
    },
    {
      id: "bridge-6-4-end", button: () => "Davom etish",
      items: () => [card(qDisagreement), { kind: "msg", text: "Endi OXIRIdagi gap. Qaysi biri “How was it resolved?” savoliga javob beradi?" }, { kind: "bridge-map-peek" }, choice("bridge-disagreement-end", [
        { id: "a", label: "When my parents saw my result, they agreed that I had made the right choice, and our conflict was resolved.", english: true, correct: true },
        { id: "b", label: "My parents were very proud of me, and we celebrated together.", english: true, wrong: ["Yaxshi, lekin bahs qanday hal bo’lgani aytilmadi."] },
      ])],
    },
    {
      id: "bridge-6-4-say", button: () => "Keyingisi",
      items: (ctx) => [
        card(qDisagreement),
        { kind: "msg", text: "Sezdingizmi? Javobga savoldagi so’zlarni qo’shdik: “disagreement”, “resolved”. Imtihonchi savolga javob berganingizni darrov eshitadi." },
        { kind: "bridge-map-peek" },
        { kind: "audio", text: `I had a **disagreement** with my parents, because they wanted me to study ${ctx.extras.medicine || "medicine"}, but I wanted to learn English seriously. When my parents saw my result, they agreed that I had made the right choice, and our conflict was **resolved**.`, listen: true, listenPhrases: ["disagreement", "I had made the right choice", "resolved"] },
        { kind: "bridge-attempt", id: "bridge-disagreement-speak", phrases: ["disagreement", "resolved"] },
      ], saveExtras: true,
    },
    {
      id: "bridge-6-5", button: () => "Davom etish",
      items: () => [card(qForgive), { kind: "msg", text: "Oxirgi misol, endi yordamsiz. 1 daqiqa o’ylang, keyin faqat 2 ta ko’prik gapni ayting: BOSHIdagi va OXIRIdagi." }, { kind: "prep", id: "bridge-forgive-prep", card: "happy", startOnTap: true, mapPeek: true, finishEarly: false, hideHelp: true }, { kind: "bridge-attempt", id: "bridge-forgive-attempt" }],
    },
    {
      id: "bridge-6-5-example", button: () => "Davom etish",
      items: (ctx) => [
        card(qForgive),
        { kind: "msg", text: "Mana bitta misol:" },
        { kind: "bridge-map-peek" },
        { kind: "audio", speaker: "BOSHI", text: `The person was my friend ${ctx.extras.friend1 || "[friend1]"}. I told him about my low mock score, but he told everyone in our class.`, listen: true },
        { kind: "audio", speaker: "OXIRI", text: "Later, he apologised, and I forgave him. Since then, our friendship has become even stronger.", listen: true, listenPhrases: ["apologised", "forgave", "has become even stronger"] },
        // Approved by Umid 13 Dec.
        { kind: "msg", text: "Sizning ko‘prigingiz boshqacha bo‘lishi mumkin, bu ham to‘g‘ri. Asosiysi, savolga javob bersin." },
        { kind: "msg", text: "Bu tekshiruv javobingiz tuzilishini ko’radi. Grammatika va lug’atingizni baholamaydi." },
      ],
    },
    {
      id: "bridge-6-6", button: () => "Tushundim",
      items: () => [
        { kind: "msg", text: "Tayyorlanish vaqtida 20 soniyada ko’prik topilmasa, majburlamang. Savolga javob bermaydigan ko’prik ballni tushiradi." },
        { kind: "msg", text: "Unda qisqa, haqiqiy voqeangizni ayting va o’zingiz biladigan 2–3 ta kuchli gapni qo’shing: “Although it was not easy…”, “instead of giving up…”. Oxirida yana “That is why this was the … of my life.”" },
      ],
    },
    {
      id: "bridge-6-7", finish: true, button: () => "7-darsga o’tish", retry: { label: "Yana urinish", screenId: "bridge-6-5", when: (ctx) => ctx.answers["bridge-forgive-attempt"] !== "yes-yes" },
      items: (ctx: LessonContext): Item[] => [
        { kind: "msg", ...(ctx.answers["bridge-forgive-attempt"] === "yes-yes" ? { tone: "good" as const, text: "✓ Tabriklayman! Endi ko’prikni o’zingiz topa olasiz." } : { text: "Ko’prik topish usulini o’rgandingiz. Hali to’liq chiqmadi, bu normal holat: keyingi darsda yangi mavzularda yana mashq qilamiz." }) },
        { kind: "msg", text: "Daftaringizga yozing: “Kim + qaysi lahza → BOSHI. O’sha odam yoki lahza → OXIRI. O’RTASI o’zgarmaydi.”" },
        { kind: "msg", text: "Keyingi darsda bu usulni har xil mavzularda mashq qilasiz." },
      ],
    },
  ],
};
