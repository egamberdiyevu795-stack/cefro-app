/**
 * The example questions of the home page's hero and tabs. Apart from content.ts, so the browser downloads only these words. The questions
 * are the app's own tasks; the pictures are our own drawings (public/tasks/README.md), never the stock photos of the Part 1.2 tasks.
 */
export const LANDING = { question: "Imtihon savoli", other: "Boshqa savol" } as const;

export interface LandingPart {
  label: string;
  name: string;
  question: string;
  pictures: readonly (readonly [src: string, alt: string])[];
  lines: readonly string[];
  time: string;
}

const LONG_TURN = "1 daqiqa tayyorlanish, 2 daqiqa gapirish";

export const LANDING_PARTS: readonly LandingPart[] = [
  {
    label: "Part 1.1",
    name: "Shaxsiy savollar",
    question: "Do you live in a house or a flat?",
    pictures: [],
    lines: ["I have been living there for …", "We moved to … when I was …", "Although it is …, it is really comfortable."],
    time: "Qisqa javob, tayyor tuzilma bilan",
  },
  {
    label: "Part 1.2",
    name: "Rasmlarni solishtirish",
    question: "What can you see in these pictures?",
    pictures: [
      ["/tasks/part1/supermarket.svg", "Supermarketda aravacha bilan yurgan odam"],
      ["/tasks/part1/local-market.svg", "Bozorda meva tanlayotgan ayol"],
    ],
    lines: [],
    time: "Ikki rasm, uchta savol",
  },
  {
    label: "Part 2",
    name: "Uzun javob",
    question: "Describe a tradition in your family or your country.",
    pictures: [["/tasks/a-tradition.svg", "Dasturxon atrofida o‘tirgan oila"]],
    lines: ["What is the tradition, and when does it happen?", "How does your family take part, and what do you enjoy about it?", "Should young people keep old traditions in the modern world? Why?"],
    time: LONG_TURN,
  },
  {
    label: "Part 3",
    name: "Fikr bildirish",
    question: "Children under 14 should not be allowed to own a smartphone.",
    pictures: [],
    lines: ["For: Less screen time and better sleep", "For: More face-to-face time with friends", "Against: Parents can reach them in an emergency", "Against: Useful for learning and homework"],
    time: LONG_TURN,
  },
];
