/*
 * PLACEHOLDER COPY (UX audit, 30 Nov: items 20, 23, 24). Draft Uzbek wording so the screens work; Umid replaces every
 * string in this file with his own. Nothing else needs to change when he does.
 */
export const PLACEHOLDER_COPY = {
  /** Item 20: the small line above a slot field's fallback chip ("if you don't know, tap this"). */
  fallbackLabel: "Bilmasangiz, shuni bosing:",
  /** Item 23: the amber note when the speech check heard nothing (the usual iPhone cause). */
  heardNothing:
    "Hech narsa eshitilmadi. iPhone’da: Sozlamalar → Siri → “Siri va Diktovka” yoqilganini tekshiring (ovoz tekshiruvi shunga bog’liq). Keyin mikrofonni qayta sinab ko’ring.",
  /** Item 23: the button that tries the microphone once more before the tap-to-confirm list. */
  retryMic: "Mikrofonni qayta sinash",
  /** Item 23: the way to the tap-to-confirm list instead. */
  tapInstead: "Belgilab davom etish",
  /** Item 24: the lesson's opening line with the number of topics (cards). */
  topicsCount: (n: number) => `Bu darsda ${n} ta mavzu bor. Har birini birma-bir o’tamiz.`,
  /** Item 24: the short moment at the end of each card. */
  cardDone: (n: number, m: number) => `${n}/${m} tayyor!`,
  /** STT-1 (U-16, approved): the speech check lost the internet twice; says the internet is weak and that this try did not count. */
  networkLost: "Internet sust, ovoz tekshiruvi to’xtadi. Bu urinish hisoblanmaydi: yana bir marta aytib ko’ring.",
  /** Item 40: the label of the MIDDLE line in "Yordam" (like "Boshida", "Oxirida"). */
  middleLabel: "O’rtasida",
  /** Item 36: the toast after the copy button, and when the clipboard is blocked. */
  copied: "Nusxa olindi",
  copyByHand: "Matnni belgilab, nusxa oling",
  /** Item 36: the accessible name of the copy icon. */
  copyLabel: "Nusxa olish",
  /** P2-B4: the button of the lesson 6 adaptation screens (team, tradition); it opens the preparation, so it says so. */
  startPrep: "Tayyorlanishga o’tish",
  /** P1.1-U1: the task line of the "what is missing" quiz (Part 1.1, lesson 2). */
  missingTask: "Bu javobda qaysi qism yo’q?",
  /** U-5 (approved): under a round after a try with missed sentences, in every round of every part. */
  missedSentences: "Ba’zi gaplar eshitilmadi. Matnni boshidan yana bir marta ayting.",
  /** P1.1-U7: the hint under an empty field of lesson 3's own sentence (the grey placeholder read as a filled answer). Approved U-24. */
  exampleHint: (example: string) => `Masalan: ${example}`,
  /** P1.2-U2: the title of the word-chip block in Part 1.2 lesson 6 (crowded, spacious …). */
  wordChipsTitle: "Rasmni tasvirlash uchun so’zlar",
  /** Item 9 (U-43, approved): the practice sheet's last button, back to the same result. */
  shortcutBack: "Natijaga qaytish",
  /** Item 9 (U-43, approved): the accessible name of the area outside the practice sheet (tapping it closes the sheet). */
  shortcutClose: "Yopish",
  /** STT-1 (U-16, approved): shown before recording when the phone is offline. */
  offlineWarn: "Internet yo’q. Ovoz tekshiruvi ishlashi uchun internetga ulaning.",
  /** STT-1: the main action after a network stop (Umid's label). */
  retry: "Qayta urinish",
} as const;

/*
 * The shared self-check card (P1.1-U14, copy U-15) and the grey "not heard" result mark (P1.1-U10). PLACEHOLDERS, not
 * Uzbek: Umid writes the real lines. The English example lines are drafts for him to approve and translate.
 */
export const SELF_CHECK_COPY = {
  /** First line: why the card shows at all. */
  why: "Ovoz tekshiruvi ishlamadi. Yozuvingizni tinglang va nima qilganingizni o’zingiz belgilang.",
  /** The button: it confirms the student's own marks (it does not check anything). */
  confirm: "Tasdiqlash",
  /** "Yozuvimni tinglash" (Umid's label) sits above the items. */
  listen: "Yozuvimni tinglash",
  /** The example line under an item's question, by item key (English drafts; Umid has approved only the card's first line, button and two questions). */
  example: {
    three: "[U-15] Answer, detail, reason or opinion: three sentences.",
    contrast: "[U-15] “In contrast, the second picture shows …”",
    difference: "[U-15] “The main difference is that …”",
    both: "[U-15] You described both pictures, not just one.",
    skeleton: "[U-15] You followed the skeleton: who + what + where.",
    pattern: "[U-15] You used the pattern you chose.",
    full: "[U-15] A full sentence, not a single word.",
    reason: "[U-15] “… because …”",
  } as Record<string, string>,
} as const;
