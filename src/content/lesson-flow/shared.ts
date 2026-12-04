import type { Item } from "./types";

export const HAPPY_DAY = "b2-part2-happy-day";
export const FAILURE = "b2-part2-trying-and-failing";
export const ADVICE = "b2-part2-advice-from-someone";

export const HONEST_MILESTONE = "Asosini o’rgandingiz. Hali to’liq chiqmadi, bu normal holat: yana bir marta urinib ko’ring yoki keyingi darslarda mashq qilamiz.";

export const milestoneMessage = (passed: boolean, claim: string): Item =>
  passed ? { kind: "msg", tone: "good", text: claim } : { kind: "msg", text: HONEST_MILESTONE };

/** Round 1's message, the same in every chunk lesson. */
export const ROUND_1_MSG =
  "Endi uni ovoz chiqarib o’qing. Diqqat: keyingi bosqichda ba’zi so’zlar yashiriladi, shuning uchun eslab qolishga harakat qiling.";

/** The notebook message at the end of lessons 2–4 ("keep earlier parts from being forgotten"): write the part by hand, at home. */
export const NOTEBOOK = (part: string): Item => ({
  kind: "msg",
  text: `Daftaringizga ${part} qo’lda yozib qo’ying. Qo’lda yozish yodlashga yordam beradi. Bu faqat uyda o’rganish uchun: imtihonda qog’oz ishlatib bo’lmaydi.`,
});

export const msgs = (...texts: string[]): Item[] => texts.map((text) => ({ kind: "msg", text }));
