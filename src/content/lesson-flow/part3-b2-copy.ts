import type { HintId } from "@/domain/part3/answer-check";

/*
 * The student-facing Uzbek of the Part 3 speaking pieces (lessons 3 and 4), copied word for word from
 * docs/lessons/part3-screens.md. A few lines the spec leaves out (marked NEW) are written for the gaps and listed in the PR
 * for Umid to check. The pieces (features/lesson-flow/Part3Speaking.tsx) and the tests read from here.
 */
export const COPY = {
  // Lesson 3.2 (after a wrong tap)
  tryAgain: "Qayta urinib ko’ring",
  // Lesson 3.3
  sayHeader: (n: number) => `Fikr ${n}/3`,
  say: "Gapirish",
  help: "Yordam",
  fullSentence: "To’liq gap",
  reason: "Sabab",
  sayOk: "✓ Zo’r! Fikr + sabab.",
  noReason: "! Sabab yo’q: “This is because…” qo’shing.",
  onlyPoint: "! Bu ekrandagi gapning o’zi. O’z so’zlaringiz bilan to’liq gap tuzing.",
  selfFull: "To’liq gap aytdimmi?",
  selfReason: "Sabab qo’shdimmi?",
  retry: "Qayta urinish",
  // Lesson 4.2
  prepStart: "Tayyorlanishni boshlash",
  prepCount: (f: number, a: number) => `FOR ${f}/2 · AGAINST ${a}/2`,
  advantages: "advantages",
  disadvantages: "disadvantages",
  skeletonPeek: "Skeletni ko’rish",
  speakStart: "Gapirishni boshlash",
  // Lesson 4.3
  banner1: "1:00! QARSHI ga o’ting: “On the other hand…”",
  banner2: "1:45! Hozir xulosaga o’ting: “Taking everything into account, I believe that the advantages are more important.”",
  finished: "Tugatdim",
  // Lesson 4.4
  checkBoth: "Ikkala tomon",
  checkReasons: "Sabablar",
  checkConclusion: "Xulosa",
  checkOwn: "O’z so’zlaringiz",
  time: (clock: string) => `Vaqt: ${clock} / 2:00`,
  peeked: (n: number) => `Skeletga qaradingiz: ${n} marta`,
  listen: "Yozuvimni tinglash",
  hints: {
    short: {
      title: "Javob biroz qisqa",
      body: "Har bir fikrga bitta sabab qo’shing: “This is because…” yoki “…, which means that…”. Shunda javob o’z-o’zidan 2 daqiqaga yaqinlashadi. Sabab topa olmasangiz, 5 ta tayyor sababdan birini oling: vaqt, pul, sog’liq, kelajak, xavfsizlik.",
    },
    noConclusion: {
      title: "Xulosaga vaqt qolmadi",
      body: "1:45 qoidasi: vaqt 1:45 ga yetganda, qaysi fikrda bo’lishingizdan qat’i nazar, gapni tugating va darhol xulosani ayting: “Taking everything into account, I believe that the advantages are more important.” Bu gapni yodlab oling: u har bir mavzuda ishlaydi.",
    },
    oneSide: {
      title: "Ikkinchi tomon yo’q",
      body: "Faqat bir tomon haqida gapirsangiz, maksimal 3 ball. 1:00 da qayerda bo’lsangiz ham, “On the other hand, those who disagree also have a point” deb QARSHI tomonga o’ting.",
    },
    repeated: {
      title: "Ekrandagi gaplar takrorlandi",
      body: "Ba’zi gaplaringiz ekrandagi bilan bir xil. Ekrandagi qisqa fikrni to’liq gapga aylantiring (kim? + can / may / helps) va sabab qo’shing, xuddi 3-darsdagidek.",
    },
  } satisfies Record<HintId, { title: string; body: string }>,
  // Lesson 4.5
  example: "Misol",
  flipOk: "✓ Zo’r! Endi xulosani istalgan tomonga aytishingiz mumkin.",
  // NEW (not in the spec; Umid to check): the amber line when the other side's conclusion was not heard, and its self-check row.
  flipMiss: (side: string) => `! Xulosada “${side}” va “because” so’zlari kerak.`,
  flipSelfSide: (side: string) => `“${side}” dedimmi?`,
  // NEW (existing words of the app, "Tekshirish" is Part 2's self-check button)
  check: "Tekshirish",
} as const;

/** Lesson 6.3: the final test next to lesson 4 (docs/lessons/part3-screens.md). */
export const COMPARE_COPY = {
  checkReasonsCount: "Sabablar (soni)",
  lesson4: "4-dars",
  final: "Yakuniy sinov",
  times: (n: number) => `${n} marta`,
  peekNote: "Imtihonda bu tugma bo’lmaydi. Keyingi safar qaramasdan urinib ko’ring.",
};
