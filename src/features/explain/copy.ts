import type { CapKind } from "./types";

/*
 * Copy of the "why this score" explanation and the mock's "Sizning rejangiz" plan card (approved Uzbek, Umid, 7 Dec).
 */

export const EXPLAIN_COPY = {
  /** The title of a part's explanation: the band asked about, and the one above it. */
  title: (band: number, above: number) => `Nega ${band}, ${above} emas?`,
  strengthsTitle: "Yaxshi chiqqan joylar",
  reasonsTitle: "Ball shu yerda ketdi",
  modelAnswer: "Namunaviy javobni ko‘rish",
  modelAnswerHide: "Yopish",
  wrongLink: "Bu noto‘g‘ri",
  wrongThanks: "Rahmat. Buni tekshirib chiqamiz.",
  oneOffNote: "Bir martalik xatolar pastdagi ro‘yxatda. Ular darajangizni pasaytirmaydi.",
  /** "Tarafdor: 2 ✓ · Qarshi: 0 ✗": covered points per side, a tick from two points (Umid, 6 Dec, 360px review). */
  coverageCounts: (counts: { for: number; against: number }) => `Tarafdor: ${counts.for} ${counts.for >= 2 ? "✓" : "✗"} · Qarshi: ${counts.against} ${counts.against >= 2 ? "✓" : "✗"}`,
  /** The rule of each binding cap ("2 of 3 questions → at most 3"). */
  rule: {
    questions: (onTopic: number, count: number, cap: number) => `${count} ta savoldan ${onTopic} tasiga javob berdingiz → ko‘pi bilan ${cap} ball`,
    coverage: (cap: number) => `Ikkala tomondan ikkitadan fikr rivojlantirilmagan → ko‘pi bilan ${cap} ball`,
    prompt_reading: (cap: number) => `Fikrlar ro‘yxatdan o‘qib berildi → ko‘pi bilan ${cap} ball`,
    language: (level: string, cap: number) => `Tilingiz ${level} darajasida → ko‘pi bilan ${cap} ball`,
    zero: "Baholash uchun gap juda kam → 0 ball",
  },
  /** A fix line when the result has no more specific one (no repeated error pattern, no focus line). */
  fixFallback: {
    questions: "Har bir savolga javob bering, ikki gap bo‘lsa ham.",
    coverage: "Har bir tomondan ikkitadan fikr ayting.",
    prompt_reading: "Har bir fikrni o‘z so‘zingiz bilan ayting, keyin sababini qo‘shing.",
    language: "Darsdagi kalit iboralarni har bir javobda ishlating.",
  } satisfies Record<CapKind, string>,
  quoteLabels: {
    questions: "Bu savolga aytganingiz",
    coverage: "Siz aytgan fikrlar",
    prompt_reading: "Ro‘yxatdan ko‘chirilgan so‘zlar",
    language: "Takrorlangan xatoingiz",
  } satisfies Record<CapKind, string>,
  /** The ladder: what the band is by the rule without the binding caps; wording as a rule, not a promise. */
  ladder: {
    one: (without: number) => `Qoida bo‘yicha, shu sabab bo‘lmasa, ${without} ball olish mumkin.`,
    several: "Ikkala sabab bir xil ballni ushlab turibdi. Bittasini tuzatish yetmaydi, ikkalasini tuzating.",
    allLifted: (without: number) => `Ikkala sabab bo‘lmasa, qoida bo‘yicha ${without} ballgacha.`,
  },
  /** Mock plan card. */
  plan: {
    title: "Sizning rejangiz",
    /** One line for all the parts on target: "Part 1.1 · 1.2 · 2: maqsadda" (Umid, 6 Dec, 360px review). */
    goodParts: (parts: readonly string[]) => `Part ${parts.join(" · ")}: maqsadda`,
    nextLevel: (level: string, points: number) => `${level} gacha ${points} ball`,
    lessonsLink: (part: string) => `${part}ning barcha darslari`,
    stepLabel: (n: number) => `${n}-qadam`,
    possible: (from: number, to: number) => `${from} -> ${to} mumkin`,
    later: "Keyinroq",
    noBand: "Hali baholanmagan",
  },
} as const;
