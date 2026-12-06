import type { ShortcutId } from "./types";

/*
 * The copy of every shortcut: what we saw, what it costs, the 1-minute fix (Uzbek, like the lessons). The four Part 2
 * texts are the ones the plan approved on 29 Nov and that have been live since. The rest is Umid's approved copy (U-30 to U-42,
 * batch 2). A detector is still shown to students only once Umid approves it (approval.ts).
 */
export interface ShortcutCopy {
  title: string;
  /** "What we saw": the label above the student's own words (or time). */
  sawLabel: string;
  cost: string;
  fix: string;
  /** The exact English words to say: English drafts are fine here (Umid approves the sentences). */
  words: string | null;
}

export const SHORTCUT_COPY: Record<ShortcutId, ShortcutCopy> = {
  q3_time: {
    title: "3-savolga vaqt qolmadi",
    sawLabel: "Javobingiz davom etdi va hikoya bilan tugadi. Oxirgi gapingiz",
    cost: "3-savolga vaqt qolmaydi → maksimal baho 4 emas, 3 (umumiy balingizdan taxminan 2–3 ball)",
    fix: "1:30 da hikoyani tugating va 3-savolga o’ting:",
    words: "In the end, I got my result, and it was the happiest day of my life.",
  },
  q3_story: {
    title: "3-savolda yana o’z hikoyangizni aytdingiz",
    sawLabel: "3-savolga siz aytdingiz",
    cost: "Faqat hikoya aytilsa → 3-savol hisoblanmaydi, maksimal baho 3",
    fix: "“people” so’zi bilan boshlang va 3 qadamni ayting: fikr, sabab, misol.",
    words: "I think people… because… For example, …",
  },
  q1_details: {
    title: "1-savolga javob chiqmadi",
    sawLabel: "Javobingiz shunday boshlandi",
    cost: "Savolga javob chiqmasa → maksimal baho bittaga tushadi",
    fix: "Har bir mavzuni BOSHI bilan boshlang: qachon, qayerda va kim bilan bo’lganini ayting.",
    words: "I have had many …, but this one is special for me. It was the day when …",
  },
  too_short: {
    title: "Javob qisqa",
    sawLabel: "Javobingiz davomiyligi",
    cost: "Qisqa javobda grammatika va lug’atni ko’rsatishga joy qolmaydi: ball past bo’ladi",
    fix: "O’rtasini to’liq ayting: ustozingiz maslahati, qiyinchilik va natija.",
    words: "Back in 9th grade, my teacher advised me to learn a foreign language.",
  },
  p11_unanswered: {
    title: "Savolga javob berilmadi yoki bitta so’z bilan javob berildi",
    sawLabel: "Siz aytgan gap",
    cost: "Javobsiz savol bahoning eng yuqori chegarasini pasaytiradi.",
    fix: "Har bir savolga 3 gap bilan javob bering: javob, tafsilot, sabab.",
    words: "I like cooking, because I can make my family happy.",
  },
  p11_first_sentence: {
    title: "Birinchi gap savolga javob bermadi",
    sawLabel: "Birinchi gapingiz",
    cost: "Baholovchi savolga javobni eshitmaydi.",
    fix: "Birinchi gapda savolga to’g’ridan-to’g’ri javob bering.",
    words: "I usually have tea and bread for breakfast.",
  },
  p11_language_a2: {
    title: "Tilingiz A2 darajasida qolyapti",
    sawLabel: "Gapingizdan bir qator",
    cost: "A2 darajadagi til bilan eng yuqori baho 4.",
    fix: "Har bir javobda bitta kuchli tuzilma ishlating.",
    words: "My sister, who is a doctor, lives in Samarkand.",
  },
  p12_one_picture: {
    title: "Faqat bitta rasmni tasvirladingiz",
    sawLabel: "4-savolga javobingiz",
    cost: "4-savol to’liq javob hisoblanmasligi mumkin.",
    fix: "Avval birinchi rasmni, keyin ikkinchisini tasvirlang: “In contrast, the second picture shows …”.",
    words: "The first picture depicts … In contrast, the second picture shows …",
  },
  p12_better_words: {
    title: "Taqqoslash va yaxshiroq so’zlar yo’q",
    sawLabel: "4-savolga javobingiz",
    cost: "Oddiy so’zlar bilan lug’atingiz A2 da qoladi.",
    fix: "Oddiy so’zlarni yaxshiroqlariga almashtiring va ikki rasmni taqqoslang.",
    words: "The park is quite crowded, whereas the gym looks spacious.",
  },
  p12_wrong_template: {
    title: "Javobda to’g’ri qolip ishlatilmadi",
    sawLabel: "Javobingiz",
    cost: "Qolipsiz javob qisqa va tartibsiz chiqadi.",
    fix: "Savol turini taning va uning qolipi bilan boshlang.",
    words: "I believe the main reason is that …",
  },
  q2_missing: {
    title: "2-savolga javob berilmadi",
    sawLabel: "2-savol uchun aytganingiz",
    cost: "Javobsiz savol bahoning eng yuqori chegarasini pasaytiradi.",
    fix: "Hikoyani OXIRI bilan tugating: nima bo’ldi va nimani his qildingiz.",
    words: "In the end, it taught me that … and I felt really …",
  },
  story_off_card: {
    title: "Hikoyangiz kartaga mos kelmadi",
    sawLabel: "Siz aytgan gap",
    cost: "Mavzudan tashqari javob o’sha savol uchun hisoblanmaydi.",
    fix: "Ko’prik orqali hikoyangizni kartadagi savollarga moslang.",
    words: "It was the day when …",
  },
  language_b1: {
    title: "Tilingiz B1 darajasida",
    sawLabel: "Gapingizdan bir qator",
    cost: "B1 darajadagi til bilan eng yuqori baho 2.",
    fix: "O’RTASIdagi kalit iboralarni ishlating: ular B2 tuzilmalar.",
    words: "Back in 9th grade, my teacher advised me to … which turned out to be …",
  },
  p3_one_side: {
    title: "Faqat bitta tomon haqida gapirdingiz",
    sawLabel: "Javobingiz shunday boshlandi",
    cost: "Bitta tomon bilan eng yuqori baho 3.",
    fix: "FOR va AGAINST tomonlarini ayting, oxirida o’z fikringizni bering.",
    words: "On the one hand … On the other hand …",
  },
  p3_reads_prompts: {
    title: "Ro’yxatdagi fikrlarni o’qib berdingiz",
    sawLabel: "Ro’yxatdan ko’chirilgan so’zlar",
    cost: "Ro’yxatni o’qib berish bahoni 1–2 ga tushiradi.",
    fix: "Fikrni bir necha so’zda ayting, keyin o’z so’zlaringiz bilan tushuntiring.",
    words: "This means that … For example, …",
  },
  p3_no_intro_conclusion: {
    title: "Kirish yoki xulosa yo’q",
    sawLabel: "Kalit so’z yetishmayotgan qism",
    cost: "Kirish va xulosasiz javob tartibli eshitilmaydi.",
    fix: "KIRISH bilan boshlang va XULOSA bilan tugating.",
    words: "Today I would like to talk about … To sum up, I believe …",
  },
  p3_against_late: {
    title: "AGAINST qismiga vaqt yetmadi",
    sawLabel: "Oxirgi gapingiz",
    cost: "AGAINST aytilmasa, eng yuqori baho 3.",
    fix: "1:00 da ikkinchi tomonga o’ting.",
    words: "On the other hand, some people argue that …",
  },
};
