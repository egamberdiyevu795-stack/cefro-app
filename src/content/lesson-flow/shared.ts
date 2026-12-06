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

/**
 * Round 2's message, the same in every Part 2 chunk lesson (lessons 2, 3a, 3b, 4).
 * TODO(Umid): round 2 no longer shows first letters: it hides 1–2 words inside each key phrase and shows every other
 * word (plan items 27 and 34). This text still says "faqat bosh harflari qoldi" and is kept word for word until you
 * give the new Uzbek copy.
 */
export const ROUND_2_MSG = "Zo’r, 1-bosqich tayyor! Endi so’zlarning faqat bosh harflari qoldi. Xotiradan aytib ko’ring.";

/*
 * TODO(Umid): round 3 now shows the FIRST LETTERS of every word (changed 6 Dec), not nothing. These lines still say the
 * words are "butunlay yashirin"/"yashiriladi" and are kept word for word until you give the new Uzbek copy:
 *   - "Ajoyib! Oxirgi bosqich qoldi: so’zlar butunlay yashiriladi." (afterPass of round 2, lessons 2, 3a, 3b, 4)
 *   - "Oxirgi bosqich: so’zlar butunlay yashirin. Shundan keyin struktura sizniki." (round 3's opening, same lessons)
 */

/** The notebook message at the end of lessons 2–4 ("keep earlier parts from being forgotten"): write the part by hand, at home. */
export const NOTEBOOK = (part: string): Item => ({
  kind: "msg",
  text: `Daftaringizga ${part} qo’lda yozib qo’ying. Qo’lda yozish yodlashga yordam beradi. Bu faqat uyda o’rganish uchun: imtihonda qog’oz ishlatib bo’lmaydi.`,
});

export const msgs = (...texts: string[]): Item[] => texts.map((text) => ({ kind: "msg", text }));

/**
 * Item 30 (P1.1-U9, P1.2-U1): the answer map of Part 1.1 and 1.2 shows only on screens where the student speaks, as in
 * Parts 2 and 3. A speaking piece is one the student answers aloud (a take, a say, a timed read, a round of reading).
 */
const SPEAKING_P11 = new Set(["baseline", "say", "own", "recall", "take4", "hidden", "set6"]);
const SPEAKING_P12 = new Set(["rounds", "timed-read", "picture-task", "follow-up", "full-task"]);
export const speaksOn = (items: readonly Item[]): boolean =>
  items.some((item) => (item.kind === "p11" && SPEAKING_P11.has(item.piece.type)) || (item.kind === "p12" && SPEAKING_P12.has(item.piece.type)));
