import type { Rule } from "./rules";

/*
 * Part 3 lesson 5 (exam-day rules, approved 1 Dec): nine rules, each with what to do ("Nima qilasiz", the fix), the exact
 * English words where the fix has one sentence to say, and what it costs if skipped (the amber line). Copied word for word
 * from docs/lessons/part3-screens.md, 5.1. "—" in the spec = no consequence line.
 */
export const PART3_RULES: readonly Rule[] = [
  {
    id: "p3-other-hand",
    icon: "clock",
    title: "1:00 va hali FOR dasiz",
    fix: "Hozir “On the other hand…” ga o’ting",
    words: "On the other hand…",
    consequence: "AGAINST aytilmasa, 6 balldan maksimal 3 ball",
  },
  {
    id: "p3-conclusion",
    icon: "layers",
    title: "1:45 va xulosa hali yo’q",
    fix: "“Taking everything into account, I believe that the advantages are more important.”",
    words: "Taking everything into account, I believe that the advantages are more important.",
    consequence: null,
  },
  {
    id: "p3-read",
    icon: "quote",
    title: "Ekrandagi gapni o’qib yubordingiz",
    fix: "Darhol sabab qo’shing: “This is because…”",
    words: "This is because…",
    consequence: "Faqat o’qib bersangiz, 6 balldan 1 ball",
  },
  {
    id: "p3-reason",
    icon: "plus",
    title: "Sabab topa olmayapsiz",
    fix: "5 ta tayyor sababdan birini oling: vaqt, pul, sog’liq, kelajak, xavfsizlik",
    words: null,
    consequence: "Sababsiz fikr ekrandan o’qishga o’xshab qoladi",
  },
  {
    id: "p3-word",
    icon: "retry",
    title: "Ekrandagi so’z tushunarsiz",
    fix: "Shu tomondagi boshqa fikrni tanlang: sizga har tomondan 2 ta fikr kerak, hammasi emas",
    words: null,
    consequence: null,
  },
  {
    id: "p3-connector",
    icon: "mic",
    title: "Bog’lovchi so’z esdan chiqdi",
    fix: "“What’s more”, “Moreover” yoki “Also” deng va davom eting",
    words: null,
    consequence: "Uzoq jimlik → ravonlik pasayadi",
  },
  {
    id: "p3-grammar",
    icon: "info",
    title: "Grammatik xato qildingiz",
    fix: "Davom eting, qayta-qayta tuzatmang",
    words: null,
    consequence: "Ko’p tuzatish → ravonlik pasayadi, vaqt ketadi",
  },
  {
    id: "p3-prep",
    icon: "book",
    title: "Tayyorlanish daqiqasi paytida",
    fix: "Yozish mumkin emas. Ichingizda tanlang: 2 ta FOR, 2 ta AGAINST, xulosa tomoni",
    words: null,
    consequence: null,
  },
  {
    id: "p3-early",
    icon: "plus",
    title: "Erta tugatdingiz",
    fix: "“However, …” yoki “But …” bilan boshqa tomondan bitta gap qo’shing",
    words: null,
    consequence: null,
  },
];
