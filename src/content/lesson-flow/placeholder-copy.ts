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
  /** STT-1: shown before recording when the phone is offline. PLACEHOLDER (TODO(Umid) U-16). */
  offlineWarn: "[TODO(Umid) U-16] The phone is offline. Connect to the internet, then try again.",
  /** STT-1: the main action after a network stop (Umid's label). */
  retry: "Qayta urinish",
} as const;
