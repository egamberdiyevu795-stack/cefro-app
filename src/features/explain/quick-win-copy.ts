/*
 * Quick wins and lesson lines on the mock result (approved Uzbek, Umid, 8 Dec: Claude's drafts, rewritten by Gemini for
 * natural Uzbek, approved by Umid). Placeholders: {n}, {for}, {against}, {part}. Spec: docs/quick-wins.md.
 */

export const QUICK_WIN_IDS = [
  "QW-11-SHORT",
  "QW-11-NOREASON",
  "QW-11-OFFQ",
  "QW-12-NOCOMPARE",
  "QW-12-FOLLOWSHORT",
  "QW-12-CUT",
  "QW-2-MISSQ",
  "QW-2-Q3STORY",
  "QW-2-NOQ3TIME",
  "QW-3-READ",
  "QW-3-SIDES",
  "QW-3-NOLINKERS",
  "QW-3-NOOPINION",
] as const;
export type QuickWinId = (typeof QUICK_WIN_IDS)[number];

export const QUICK_WIN_TEXT: Record<QuickWinId, string> = {
  "QW-11-SHORT": "30 soniyalik vaqtni to’ldirish uchun javobingiz yetarli bo’lmadi. Qisqa javobdan so’ng bitta sabab va bitta misol keltirsangiz, vaqt bemalol yetadi.",
  "QW-11-NOREASON": "Siz faqat qisqa javob bilan cheklandingiz. Doim mana bu ketma-ketlikka amal qiling: javob, keyin sabab ('because…') va misol ('For example…').",
  "QW-11-OFFQ": "Gaplaringiz mavzudan uzoqlashib ketdi. Dastlab savoldagi asosiy so’zlardan foydalanib, aniq javob bering.",
  "QW-12-NOCOMPARE": "Ikkala rasmni alohida ta’rifladingiz, ammo ularni taqqoslamadingiz. Ularning o’xshash va farqli tomonlarini ayting, masalan: 'The main difference is…'",
  "QW-12-FOLLOWSHORT": "Qo’shimcha savolga berilgan javob kamlik qildi. 30 soniya davomida gapirish uchun javobingizni sabab va misol bilan kengaytiring.",
  "QW-12-CUT": "Fikringizni tugatishga ulgurmadingiz. Avval eng muhim xulosani ayting, keyin esa qolgan tafsilotlarga o’ting.",
  "QW-2-MISSQ": "Siz {n}-savolni tashlab ketdingiz. E’tiborsiz qolgan har bitta savol yakuniy balingizni tushirib yuboradi.",
  "QW-2-Q3STORY": "3-savolda shaxsiy voqeangizni aytib berdingiz. Bu yerda umumiy mulohaza kerak: 'I think people… because… For example…'",
  "QW-2-NOQ3TIME": "3-savolga javob berishga vaqtingiz qolmadi. Taymer 1:30 ni ko’rsatishi bilan darhol 3-savolni boshlang.",
  "QW-3-READ": "Ro’yxatdagi bandlarni shunchaki o’qib berdingiz. Har bir fikrni o’z so’zlaringiz bilan ifodalang va unga sabab keltiring.",
  "QW-3-SIDES": "Ikkala tarafdan ham eng kamida ikkitadan dalil bo’lishi shart. Hozir sizda yoqlovchi fikrlar {for} ta, qarshi fikrlar esa {against} ta.",
  "QW-3-NOLINKERS": "Gaplaringiz orasida bog’lovchi so’zlar ishlatilmadi. Fikrlarni ravon ulash uchun 'Firstly', 'Secondly', 'However', 'Moreover' kabi so’zlarni qo’llang.",
  "QW-3-NOOPINION": "Yakunda shaxsiy munosabatingizni bildirmadingiz. Nutqingizni 'In my opinion, … because …' qolipi bilan tugating.",
};

export const QUICK_WIN_UI = {
  quickWinTitle: "Tezkor yutuq",
  quickWinsTitle: "Tezkor yutuqlar",
  lessonTitle: "Dars",
  none: "Barcha talablarni to’liq bajargansiz. Bu qismda tuzatish kerak bo’lgan tezkor kamchilik yo’q.",
  more: "Qolgan qismlarda tezda tuzatish mumkin bo’lgan yana {n} ta jihat bor.",
  lessonFull: "Balingizni oshirish uchun {part} bo’limi darslarini boshidan o’rganing — sizga tizimli yondashuv kerak.",
  lessonExact: "Ushbu dars aynan mana shu xatoni bartaraf etishga yordam beradi.",
  lessonPractice: "Barcha darslarni o’zlashtirib bo’ldingiz. Endi bilimingizni mustahkamlash uchun {part} mashqlarini va yakuniy sinovni bajaring.",
  /** Tekshiruv: same pattern as "Baho to‘g‘rimi?" / "Dars to‘g‘rimi?". */
  reviewQuestion: "Tezkor yutuq to’g’rimi?",
} as const;

/** Fills {n}, {for}, {against}, {part}. */
export function fillQuickWin(text: string, values: Partial<Record<"n" | "for" | "against" | "part", string | number>>): string {
  return text.replace(/\{(n|for|against|part)\}/g, (match, key: "n" | "for" | "against" | "part") => (values[key] === undefined ? match : String(values[key])));
}
