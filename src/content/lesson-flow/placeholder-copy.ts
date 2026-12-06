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
  /**
   * STT-1 (U-16): the speech check lost the internet twice. PLACEHOLDER, not Uzbek: Umid writes the real line. It must say
   * plainly that the internet is weak (not that the browser cannot check speech) and that this try did not count.
   */
  networkLost: "[TODO(Umid) U-16] The internet is weak, so the speech check stopped. This try did not count.",
  /** Item 40: the label of the MIDDLE line in "Yordam" (like "Boshida", "Oxirida"). PLACEHOLDER (TODO(Umid) U-18). */
  middleLabel: "[TODO(Umid) U-18] O’rtasida",
  /** Item 36: the toast after the copy button, and when the clipboard is blocked. PLACEHOLDER (TODO(Umid) U-17). */
  copied: "[TODO(Umid) U-17] Copied",
  copyByHand: "[TODO(Umid) U-17] Could not copy. The text is selected: copy it by hand.",
  /** Item 36: the accessible name of the copy icon. PLACEHOLDER (TODO(Umid) U-17). */
  copyLabel: "Nusxa olish",
  /** P2-B4: the button of the lesson 6 adaptation screens (team, tradition); it opens the preparation, so it says so. PLACEHOLDER (TODO(Umid) U-19). */
  startPrep: "[TODO(Umid) U-19] Tayyorlanishni boshlash",
  /** P1.1-U1: the task line of the "what is missing" quiz (Part 1.1, lesson 2). PLACEHOLDER (TODO(Umid) U-7). */
  missingTask: "[TODO(Umid) U-7] Which part of the answer is missing?",
  /** P1.1-U7: the hint under an empty field of lesson 3's own sentence (the grey placeholder read as a filled answer). PLACEHOLDER (TODO(Umid) U-24). */
  exampleHint: (example: string) => `[TODO(Umid) U-24] Example: ${example}`,
  /** P1.2-U2: the title of the word-chip block in Part 1.2 lesson 6 (crowded, spacious …). PLACEHOLDER (TODO(Umid) U-8). */
  wordChipsTitle: "[TODO(Umid) U-8] Words you can use",
  /** Item 9: the practice sheet's last button, back to the same result (“Natijaga qaytish”). PLACEHOLDER (TODO(Umid) U-43). */
  shortcutBack: "[TODO(Umid) U-43] Back to the result",
  /** Item 9: the accessible name of the area outside the practice sheet (tapping it closes the sheet). PLACEHOLDER (TODO(Umid) U-43). */
  shortcutClose: "[TODO(Umid) U-43] Close",
  /** STT-1: shown before recording when the phone is offline. PLACEHOLDER (TODO(Umid) U-16). */
  offlineWarn: "[TODO(Umid) U-16] The phone is offline. Connect to the internet, then try again.",
  /** STT-1: the main action after a network stop (Umid's label). */
  retry: "Qayta urinish",
} as const;

/*
 * The shared self-check card (P1.1-U14, copy U-15) and the grey "not heard" result mark (P1.1-U10). PLACEHOLDERS, not
 * Uzbek: Umid writes the real lines. The English example lines are drafts for him to approve and translate.
 */
export const SELF_CHECK_COPY = {
  /** First line: why the card shows at all. */
  why: "[TODO(Umid) U-15] The speech check could not run, so you mark what you did.",
  /** The button: it confirms the student's own marks (it does not check anything). */
  confirm: "[TODO(Umid) U-15] Confirm",
  /** "Yozuvimni tinglash" (Umid's label) sits above the items. */
  listen: "Yozuvimni tinglash",
  /** The example line under an item's question, by item key (English drafts, TODO(Umid) U-15). */
  example: {
    first: "[U-15] Q: “Where do you live?” → “I live in Tashkent.” is a first sentence that answers.",
    strong: "[U-15] A strong structure, e.g. “who/which”: “my sister, who is a doctor”.",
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
