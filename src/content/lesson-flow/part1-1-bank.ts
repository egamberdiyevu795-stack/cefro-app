/*
 * Part 1.1 lesson 4: the sentence bank for the 10 most common questions, copied from the approved spec ("Yangi gaplar banki",
 * 9 Dec). For each question and each formula part (Javob, Sabab, Misol) there are 3 sentences, each built on a different
 * structure: which / who · although · used to…, but now…. `{slot}` = the student's own fact with Sherbek's words as the example.
 * The strong structure words are marked **bold** here by `mark` (the text itself is the spec's, word for word).
 * `need` (the “Kerak” line) is the spec's; `key` (the words the free check listens for in the first 5 seconds) is the builder's.
 */

export interface BankQuestion {
  /** The question's number in the app's Part 1.1 bank (src/content/speaking/part1/part1-1-bank.ts). */
  n: number;
  text: string;
  /** The facts the answer needs, in Uzbek (the spec's “Kerak”). */
  need: string;
  /** Any one of these heard in the first 5 seconds: the first sentence answers the question. */
  key: readonly string[];
  /** Javob, Sabab, Misol: three sentences each. */
  parts: readonly [readonly string[], readonly string[], readonly string[]];
}

/** Marks the structure words (outside the {slots}) in bold: which / who, although, used to, but now. */
export function mark(sentence: string): string {
  return sentence
    .split(/(\{[^}]*\})/)
    .map((part) => (part.startsWith("{") ? part : part.replace(/\b(which|who|[Aa]lthough|used to|but now)\b/g, "**$1**")))
    .join("");
}

type Raw = Omit<BankQuestion, "parts"> & { parts: readonly [readonly string[], readonly string[], readonly string[]] };

const RAW: readonly Raw[] = [
  {
    n: 1,
    text: "Do you live in a house or a flat?",
    need: "uy turi, shahar, nega yoqadi, bitta misol",
    key: ["live", "flat", "house", "moved"],
    parts: [
      [
        "I live in a {flat} in {Tashkent}, which is on the {fifth} floor.",
        "I live in a {flat} in {Tashkent}, although I grew up in a {house}.",
        "We used to live in a {house}, but now we live in a {flat} in {Tashkent}.",
      ],
      [
        "I like it because {it is close to my school}, which saves me a lot of time.",
        "Although it is {not very big}, I like it because it is really comfortable.",
        "I like it because I used to {share a room with my brother}, but now I have my own room.",
      ],
      [
        "For example, I can walk to {school} in {five minutes}, which is very convenient.",
        "For example, although it is {small}, my whole family fits in for {holiday dinners}.",
        "For example, I used to {take a bus to school}, but now I just walk.",
      ],
    ],
  },
  {
    n: 2,
    text: "Can you describe your house / your home?",
    need: "uy turi, xonalar soni, eng yoqadigan xona, bitta misol",
    key: ["home", "flat", "house", "room"],
    parts: [
      [
        "My home is a {flat} with {four} rooms, which is enough for my family.",
        "My home is a {flat} with {four} rooms, and although it is {quite old}, it is very cosy.",
        "We used to live in a smaller place, but now we have a {flat} with {four} rooms.",
      ],
      [
        "I love it because of the {living room}, which is {big and bright}.",
        "Although it isn't {modern}, I love it because it is full of family memories.",
        "I love it because it used to look {very simple}, but now it looks {much more modern}.",
      ],
      [
        "For example, every evening we sit in the {living room}, which is the warmest place in our home.",
        "For example, although the {kitchen} is small, we always cook and eat together there.",
        "For example, we used to {watch TV in different rooms}, but now we all sit together in the {living room}.",
      ],
    ],
  },
  {
    n: 3,
    text: "Can you describe your room?",
    need: "xonangiz qanday, ichida nima bor, nega yoqadi, bitta misol",
    key: ["room", "own room"],
    parts: [
      [
        "I have my own room, which is {small but cosy}.",
        "My room is {not very big}, although it has everything I need.",
        "I used to share a room with {my brother}, but now I have my own.",
      ],
      [
        "I like it because there is {a big desk}, which I use every day for studying.",
        "Although it is {small}, I like it because it is the quietest place in our home.",
        "I like it because I used to {study in the kitchen}, but now I have my own quiet place.",
      ],
      [
        "For example, I have {a bookshelf}, which is full of {my favourite books}.",
        "For example, although it is small, I {do my homework and play the guitar} there.",
        "For example, I used to {feel distracted}, but now I can focus for hours.",
      ],
    ],
  },
  {
    n: 4,
    text: "Tell me about your hometown.",
    need: "shahringiz, u nima bilan mashhur, nega yoqadi, bitta misol",
    key: ["from", "born", "hometown"],
    parts: [
      [
        "I'm from {Samarkand}, which is famous for {the Registan}.",
        "I'm from {Samarkand}, and although it isn't {very big}, it is very famous.",
        "I'm from {Samarkand}, a city that used to be {quiet} but now is full of tourists.",
      ],
      [
        "I love it because the people are {very friendly}, which makes life easy.",
        "Although it is {getting busy}, I love it because it is calm in the evenings.",
        "I love it because I used to {live in another city}, but now I know how special it is.",
      ],
      [
        "For example, every weekend I walk around {the old city}, which is full of history.",
        "For example, although I have seen {the Registan} many times, I still visit it with guests.",
        "For example, I used to {ignore the old buildings}, but now I take photos of them all the time.",
      ],
    ],
  },
  {
    n: 5,
    text: "What do you do in your free time?",
    need: "bo’sh vaqtda nima qilasiz, nega yoqadi, bitta misol",
    key: ["free time", "usually", "prefer", "spend"],
    parts: [
      [
        "In my free time, I usually {read books}, which helps me relax.",
        "In my free time, I usually {read books}, although I don't have much free time.",
        "I used to {play computer games a lot}, but now I usually {read books} in my free time.",
      ],
      [
        "I enjoy it because it {takes my mind off my studies}, which I really need.",
        "Although it takes time, I enjoy it because it {improves my English}.",
        "I enjoy it because I used to {feel bored}, but now my free time is useful.",
      ],
      [
        "For example, last month I finished {a novel}, which I couldn't stop reading.",
        "For example, although I was busy last week, I still {read for an hour every evening}.",
        "For example, I used to {read one book a year}, but now I {read two a month}.",
      ],
    ],
  },
  {
    n: 6,
    text: "What do you usually do at the weekends?",
    need: "dam olish kunlari nima qilasiz, kim bilan, nega yoqadi, bitta misol",
    key: ["weekends", "saturdays", "spend"],
    parts: [
      [
        "At the weekends, I usually {visit my grandparents}, who live {in the village}.",
        "At the weekends, I usually {visit my grandparents}, although sometimes I just stay at home.",
        "I used to {sleep until noon}, but now at the weekends I {visit my grandparents}.",
      ],
      [
        "I enjoy it because {we have lunch together}, which is the best part of my week.",
        "Although I am often tired after the week, I enjoy it because {I can relax}.",
        "I enjoy it because I used to {see them rarely}, but now we spend more time together.",
      ],
      [
        "For example, last Sunday {my grandmother made plov}, which everyone loved.",
        "For example, although it was raining last Saturday, we still {went to the park}.",
        "For example, I used to {spend all day on my phone}, but now I {help in the garden}.",
      ],
    ],
  },
  {
    n: 7,
    text: "What do you do in the evenings?",
    need: "kechqurun nima qilasiz, nega, bitta misol",
    key: ["evenings", "dinner", "evening", "study"],
    parts: [
      [
        "In the evenings, I usually {do my homework}, which takes about two hours.",
        "In the evenings, I usually {do my homework}, although I sometimes {watch a film}.",
        "I used to {go to bed very late}, but now in the evenings I {do my homework and sleep early}.",
      ],
      [
        "I like my evenings because {my family is at home}, which makes them calm.",
        "Although I am busy, I like evenings because {I can study without interruption}.",
        "I like this routine because I used to {feel tired in the morning}, but now I feel {energetic}.",
      ],
      [
        "For example, yesterday I {finished my homework early}, which gave me time to {read}.",
        "For example, although I had a test yesterday, I still {went to bed before eleven}.",
        "For example, I used to {stay up late on my phone}, but now I {read before bed}.",
      ],
    ],
  },
  {
    n: 8,
    text: "Tell me about your first teacher.",
    need: "o’qituvchingiz ismi, u qanday edi, nega eslaysiz, bitta misol",
    key: ["first teacher", "teacher"],
    parts: [
      [
        "My first teacher was {Ms Nodira}, who taught me at {primary school}.",
        "My first teacher was {Ms Nodira}, and although it was long ago, I remember {her} well.",
        "{Ms Nodira} used to be my teacher at {primary school}, and I still remember {her}.",
      ],
      [
        "I remember {her} because {she} was {very kind and patient}, which all the children loved.",
        "Although {she} was {strict}, I remember {her} because {she} believed in us.",
        "I remember {her} because I used to {be very shy}, but {she} helped me feel confident.",
      ],
      [
        "For example, {she} {taught me to read}, which changed my life.",
        "For example, although I was {slow at reading}, {she} {never shouted at me}.",
        "For example, {she} used to {tell us stories}, but now I {tell them to my little sister}.",
      ],
    ],
  },
  {
    n: 9,
    text: "What is your favourite food / meal?",
    need: "sevimli ovqatingiz, kim pishiradi, nega yoqadi, bitta misol",
    key: ["favourite", "love", "loved", "plov"],
    parts: [
      [
        "My favourite food is {plov}, which my {mother} cooks every {Friday}.",
        "My favourite food is {plov}, although I {eat it only once a week}.",
        "I used to {love fast food}, but now my favourite food is {plov}.",
      ],
      [
        "I love it because it is made with {rice, meat and carrots}, which taste great together.",
        "Although it is {quite heavy}, I love it because it is {really tasty}.",
        "I love it because I used to {eat it only on holidays}, but now we have it every week.",
      ],
      [
        "For example, last week we had {plov} with {the whole family}, which was a great evening.",
        "For example, although I was {full} yesterday, I still {had a second plate}.",
        "For example, I used to {eat burgers every day}, but now I prefer {home-made food}.",
      ],
    ],
  },
  {
    n: 10,
    text: "What do you usually eat for breakfast?",
    need: "nonushtada nima yeysiz, nega, bitta misol",
    key: ["breakfast", "morning", "start my day"],
    parts: [
      [
        "For breakfast, I usually have {eggs, bread and tea}, which my {mother} makes.",
        "For breakfast, I usually have {eggs, bread and tea}, although sometimes I'm in a hurry.",
        "I used to {skip breakfast}, but now I always have {eggs, bread and tea}.",
      ],
      [
        "I eat it because it gives me energy, which I need for {school}.",
        "Although I am often in a hurry, I eat it because I can't {concentrate} without it.",
        "I eat it because I used to {feel hungry at school}, but now I feel {full until lunch}.",
      ],
      [
        "For example, today I had {two eggs}, which kept me full until lunch.",
        "For example, although I woke up late today, I still {had a cup of tea and some bread}.",
        "For example, I used to {feel tired at school}, but now I {focus much better}.",
      ],
    ],
  },
];

export const BANK: readonly BankQuestion[] = RAW.map((q) => ({ ...q, parts: q.parts.map((p) => p.map(mark)) as unknown as BankQuestion["parts"] }));
