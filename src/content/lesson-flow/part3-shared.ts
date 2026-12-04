import type { Item, Part3PartLabel, AnswerMapState } from "./types";

/** Shared builders for the Part 3 lessons (Part 1.1 reuses them). */
export const msg = (text: string, tone?: "good" | "mistake"): Item => ({ kind: "msg", text, ...(tone && { tone }) });
export const msgs = (...texts: string[]): Item[] => texts.map((text) => msg(text));
export const card = (title: string | undefined, ...lines: string[]): Item => ({ kind: "card", ...(title && { title }), lines: lines.map((text) => ({ text })) });
export const task = (cardId: string, highlight?: string): Item => ({ kind: "p3-task", card: cardId, tapWords: true, ...(highlight && { highlight }) });

export const NEXT_SMALL = { label: "Keyinroq davom etaman", href: "/dashboard" } as const;

/** The answer map's states for each stage of lessons 2a and 2b. */
export const MAP_START: AnswerMapState = { parts: [undefined, undefined, undefined, undefined], seconds: 0 };
export const MAP_2A: AnswerMapState = { parts: ["progress", "progress", undefined, undefined], seconds: 0 };
export const MAP_HALF: AnswerMapState = { parts: ["done", "done", undefined, undefined], seconds: 0 };
export const MAP_2B: AnswerMapState = { parts: ["done", "done", "progress", "progress"], seconds: 0 };
export const MAP_ALL: AnswerMapState = { parts: ["done", "done", "done", "done"], seconds: 0 };

export const FIRST_HALF: Part3PartLabel[] = ["KIRISH", "TARAFDOR"];
export const SECOND_HALF: Part3PartLabel[] = ["QARSHI", "XULOSA"];

/** The messages of the three rounds, the same in 2a and 2b (spec 2.3). */
export const ROUND_MSG = {
  1: "Endi uni ovoz chiqarib o’qing. Diqqat: keyingi bosqichlarda skelet so’zlari asta-sekin yashiriladi, shuning uchun eslab qolishga harakat qiling.",
  2: "Zo’r, 1-bosqich tayyor! Endi skelet so’zlarining faqat bosh harflari qoldi. Xotiradan aytib ko’ring.",
  3: "✓ 2-bosqich tayyor! Oxirgi bosqich: skelet butunlay yashirin, faqat fikrlar qoldi.",
} as const;

/** The 5 ready reasons (lesson 3.1; "Yordam" in 3.3 shows them again). Word = the kind in Uzbek, hint = its English words. */
export const REASON_CHIPS: ReadonlyArray<{ word: string; hint: string }> = [
  { word: "vaqt", hint: "saves / wastes time" },
  { word: "pul", hint: "saves / costs money" },
  { word: "sog’liq", hint: "good / bad for health" },
  { word: "kelajak", hint: "education, jobs" },
  { word: "xavfsizlik", hint: "safety" },
];
