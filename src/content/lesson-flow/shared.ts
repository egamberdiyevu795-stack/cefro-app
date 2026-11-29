import type { FormField, Item } from "./types";

export const HAPPY_DAY = "b2-part2-happy-day";
export const FAILURE = "b2-part2-trying-and-failing";
export const ADVICE = "b2-part2-advice-from-someone";

export const msgs = (...texts: string[]): Item[] => texts.map((text) => ({ kind: "msg", text }));

/** Round 1 message, the same in every chunk lesson. */
export const ROUND_1_MSG =
  "Endi uni ovoz chiqarib o’qing. Diqqat: keyingi bosqichda ba’zi so’zlar yashiriladi, shuning uchun eslab qolishga harakat qiling.";

/** The notebook message at the end of lessons 2–4 ("keep earlier parts from being forgotten"): write the part by hand. */
export function notebookMessage(part: string): Item {
  return {
    kind: "msg",
    text: `Daftaringizga ${part} ni qo’lda yozib qo’ying. Qo’lda yozish yodlashga yordam beradi. Bu faqat uyda o’rganish uchun: imtihonda qog’oz ishlatib bo’lmaydi.`,
  };
}

export const DETAIL_FIELDS: FormField[] = [
  { id: "exam", label: "Imtihon", type: "chips", chips: ["IELTS", "CEFR"], english: true },
  { id: "year", label: "Yil", type: "number", placeholder: "2024" },
  { id: "age", label: "Yoshingiz", type: "number", placeholder: "18" },
  { id: "where", label: "Qayerda", type: "chips", chips: ["home", "school", "my room"], other: true, english: true, hint: "ingliz tilida yozing" },
  { id: "who", label: "Kim bilan", type: "chips", chips: ["my parents", "my friends", "my teacher"], other: true, english: true, hint: "ingliz tilida yozing" },
];

export const MIDDLE_FIELDS: FormField[] = [
  { id: "grade", label: "Nechanchi sinfda boshladingiz", type: "chips", chips: ["7th", "8th", "9th", "10th", "11th"], english: true },
  { id: "hours", label: "Kuniga necha soat o’qirdingiz", type: "chips", chips: ["1", "2", "3", "4"], english: true },
];

export const END_FIELDS: FormField[] = [
  { id: "university", label: "Universitet", type: "text", chips: ["the university of my dreams"], english: true, placeholder: "the university of my dreams" },
];
