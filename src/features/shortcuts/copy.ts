import type { ShortcutId } from "./types";

/*
 * The copy of every shortcut: what we saw, what it costs, the 1-minute fix (Uzbek, like the lessons). The four Part 2
 * texts are the ones the plan approved on 29 Nov and that have been live since. Every other shortcut's text is Umid's
 * to write: until he does it is a PLACEHOLDER, an English draft behind a [TODO(Umid) U-nn] tag (never Uzbek written by
 * Claude), and its detector is not shown to students anyway until he approves it (approval.ts).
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

const todo = (n: number, text: string): string => `[TODO(Umid) U-${n}] ${text}`;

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
    title: todo(30, "A question was not answered, or answered in one word"),
    sawLabel: todo(30, "What you said"),
    cost: todo(30, "An unanswered question lowers the topic cap."),
    fix: todo(30, "Answer every question: an answer, a detail, a reason."),
    words: "I like cooking, because I can make my family happy.",
  },
  p11_first_sentence: {
    title: todo(31, "The first sentence does not answer the question"),
    sawLabel: todo(31, "Your first sentence"),
    cost: todo(31, "The examiner hears an answer to another question."),
    fix: todo(31, "Start with the answer to the question itself."),
    words: "I usually have tea and bread for breakfast.",
  },
  p11_language_a2: {
    title: todo(32, "Your language stays at A2"),
    sawLabel: todo(32, "A line of yours"),
    cost: todo(32, "Language at A2 caps the band at 4."),
    fix: todo(32, "Use one stronger structure in each answer."),
    words: "My sister, who is a doctor, lives in Samarkand.",
  },
  p12_one_picture: {
    title: todo(33, "You described only one picture"),
    sawLabel: todo(33, "Your answer to question 4"),
    cost: todo(33, "Question 4 counts as partly answered."),
    fix: todo(33, "Describe the first picture, then the second: “In contrast, the second picture shows …”."),
    words: "The first picture depicts … In contrast, the second picture shows …",
  },
  p12_better_words: {
    title: todo(34, "No comparison, no better words"),
    sawLabel: todo(34, "Your answer to question 4"),
    cost: todo(34, "Simple words keep vocabulary at A2."),
    fix: todo(34, "Swap plain words for better ones and compare the two pictures."),
    words: "The park is quite crowded, whereas the gym looks spacious.",
  },
  p12_wrong_template: {
    title: todo(35, "The answer did not use the right pattern"),
    sawLabel: todo(35, "Your answer"),
    cost: todo(35, "Without the pattern the answer is short and unstructured."),
    fix: todo(35, "Recognise the question type and use its opening."),
    words: "I believe the main reason is that …",
  },
  q2_missing: {
    title: todo(36, "Question 2 was not answered"),
    sawLabel: todo(36, "What you said for question 2"),
    cost: todo(36, "A missed question lowers the topic cap."),
    fix: todo(36, "Finish the story with the END: what happened, how you felt."),
    words: "In the end, it taught me that … and I felt really …",
  },
  story_off_card: {
    title: todo(37, "Your story does not fit the card"),
    sawLabel: todo(37, "What you said"),
    cost: todo(37, "An off-topic answer is not counted for that question."),
    fix: todo(37, "Bend your story to the card's questions with the bridge."),
    words: "It was the day when …",
  },
  language_b1: {
    title: todo(38, "Your language is at B1"),
    sawLabel: todo(38, "A line of yours"),
    cost: todo(38, "Language at B1 caps the band at 2."),
    fix: todo(38, "Use the MIDDLE key phrases: B2 structures."),
    words: "Back in 9th grade, my teacher advised me to … which turned out to be …",
  },
  p3_one_side: {
    title: todo(39, "You spoke about one side only"),
    sawLabel: todo(39, "Your answer began"),
    cost: todo(39, "One side only caps the band at 3."),
    fix: todo(39, "Cover FOR and AGAINST, then your conclusion."),
    words: "On the one hand … On the other hand …",
  },
  p3_reads_prompts: {
    title: todo(40, "You read the prompts"),
    sawLabel: todo(40, "Words copied from the list"),
    cost: todo(40, "Reading the list caps the band at 1–2."),
    fix: todo(40, "Say the point in a few words, then explain it in your own words."),
    words: "This means that … For example, …",
  },
  p3_no_intro_conclusion: {
    title: todo(41, "No introduction or no conclusion"),
    sawLabel: todo(41, "The part that is missing a keyword"),
    cost: todo(41, "Without the frame the answer does not read as organised."),
    fix: todo(41, "Open with KIRISH and close with XULOSA."),
    words: "Today I would like to talk about … To sum up, I believe …",
  },
  p3_against_late: {
    title: todo(42, "You never reached AGAINST in time"),
    sawLabel: todo(42, "Your last sentence"),
    cost: todo(42, "AGAINST not covered caps the band at 3."),
    fix: todo(42, "Switch sides at 1:00."),
    words: "On the other hand, some people argue that …",
  },
};
