/*
 * Part 1.1 lesson 4: the sentence bank for the 10 most common questions, copied from the approved spec
 * (docs/lessons/part1-1-screens.html on the spec branch, "The sentence bank for the 10 questions"). For each question and
 * each formula part (Javob, Tafsilot, Fikr) there are 3 strong sentences, each built on a different structure.
 * `**bold**` = the strong structure, `{slot}` = the student's own fact with Sherbek's words as the example.
 * `need` (the Uzbek “Bu savolga javobingiz uchun kerak” line) and `key` (the words the free check listens for in the first
 * 5 seconds) are written by the builder.
 */

export interface BankQuestion {
  /** The question's number in the app's Part 1.1 bank (src/content/speaking/part1/part1-1-bank.ts). */
  n: number;
  text: string;
  /** The facts the answer needs, in Uzbek. */
  need: string;
  /** Any one of these heard in the first 5 seconds: the first sentence answers the question. */
  key: readonly string[];
  /** Javob, Tafsilot, Fikr: three sentences each. */
  parts: readonly [readonly string[], readonly string[], readonly string[]];
}

export const BANK: readonly BankQuestion[] = [
  {
    n: 1,
    text: "Do you live in a house or a flat?",
    need: "uy turi, shahar, necha yildan beri yashashingiz, kim bilan yashashingiz",
    key: ["live", "flat", "house", "moved"],
    parts: [
      [
        "I live in a {flat} in {Tashkent}, and **I have been living there for** {ten} years.",
        "I live in a {flat} in {Tashkent} **with** {my parents and my sister}.",
        "**We moved to** a {flat} in {Tashkent} **when I was** {seven}.",
      ],
      [
        "**Although it is** {not very big}, it is really comfortable.",
        "It has {three} rooms, **which is** enough for my family.",
        "**We used to live in** a {house}, **but now** we live in a {flat}.",
      ],
      [
        "I really like it, **because** {it is close to my school}.",
        "I think a {flat} is **much more** comfortable **than** a {house}.",
        "**I would never want to** move anywhere else.",
      ],
    ],
  },
  {
    n: 2,
    text: "Can you describe your house / your home?",
    need: "uy turi, xonalar soni, eng yoqadigan xona, uyingiz qanday ekani",
    key: ["home", "flat", "house", "room"],
    parts: [
      [
        "My home is a {flat} with {four} rooms, **which is** {perfect} for my family.",
        "My home has {four} rooms, and **the one I like most is** the {living room}.",
        "**We have been living in** this {flat} **for** {ten} years.",
      ],
      [
        "The {living room} is {big and bright}, **so** we spend most of our time there.",
        "**Although it is** {quite old}, it is clean and cosy.",
        "**It used to look** {very simple}, **but now** it looks {much more modern}.",
      ],
      [
        "I feel **much more relaxed there than** anywhere else.",
        "For me, it's **the best place in the world**.",
        "**I wouldn't change** anything about it.",
      ],
    ],
  },
  {
    n: 3,
    text: "Can you describe your room?",
    need: "xonangiz qanday, ichida nima bor, kim bilan bo’lishgansiz, necha yoshdan beri ishlatasiz",
    key: ["room", "own room"],
    parts: [
      [
        "My room is {small}, but I really love it.",
        "I have my own room, **which is** {small but cosy}.",
        "**I have been using** this room **since I was** {ten}.",
      ],
      [
        "There is {a desk and a bookshelf}, **which I use** every day for studying.",
        "**I used to share it with** {my brother}, **but now** it is only mine.",
        "**Although it is** {not very big}, there is enough space for {my desk and my books}.",
      ],
      [
        "It's **the quietest place** in our home, so I can study there.",
        "I think it's **the best place** to relax after school.",
        "**I wish it were** a bit bigger.",
      ],
    ],
  },
  {
    n: 4,
    text: "Tell me about your hometown.",
    need: "shahringiz, necha yildan beri yashayotganingiz, u nima bilan mashhur",
    key: ["from", "born", "hometown"],
    parts: [
      [
        "I'm from {Samarkand}, and **I have been living there for** {seventeen} years.",
        "**I was born in** {Samarkand}, **which is one of** the oldest cities in Uzbekistan.",
        "My hometown is {Samarkand}, and **I have lived there since** I was born.",
      ],
      [
        "It's a {historic} city, **which is famous for** {the Registan}.",
        "**It used to be** {quiet}, **but now** it is **much busier**, with lots of tourists.",
        "**Although it is not** {very big}, it has everything I need.",
      ],
      [
        "I think it's a great place to live.",
        "**I would never want to** live anywhere else.",
        "For me, it's **the most beautiful** city in Uzbekistan.",
      ],
    ],
  },
  {
    n: 5,
    text: "What do you do in your free time?",
    need: "bo’sh vaqtdagi mashg’ulotingiz, avval nima qilganingiz, qachon qilasiz",
    key: ["free time", "usually", "prefer", "spend"],
    parts: [
      [
        "In my free time, I usually {read books}.",
        "**When I have free time**, I **prefer** {reading books}.",
        "**I spend most of my free time** {reading}.",
      ],
      [
        "**I used to** {play computer games a lot}, **but now** I {read books}.",
        "I usually do it {in the evening}, **which helps me** relax.",
        "**I have been** {reading} **for** {two} years, and I have finished {about thirty} books.",
      ],
      [
        "I think it's **much more useful than** {watching TV}.",
        "For me, it's **the best way** to relax.",
        "**Although** it takes time, it really helps me.",
      ],
    ],
  },
  {
    n: 6,
    text: "What do you usually do at the weekends?",
    need: "dam olish kunlari nima qilasiz, kim bilan, avval nima qilardingiz",
    key: ["weekends", "saturdays", "spend"],
    parts: [
      [
        "At the weekends, I usually {visit my grandparents}.",
        "**On Saturdays**, I {help my mother at home}, and **on Sundays** I {meet my friends}.",
        "**I spend most of my weekends** {with my family}.",
      ],
      [
        "**Although I am often tired** after the week, I always enjoy it.",
        "We usually {have lunch together}, **which is** {really nice}.",
        "**I used to** {sleep until noon}, **but now** I get up early.",
      ],
      [
        "It's **the best part of** my week.",
        "I think weekends are **much more** fun **than** weekdays.",
        "For me, it's **the most relaxing** time of the week.",
      ],
    ],
  },
  {
    n: 7,
    text: "What do you do in the evenings?",
    need: "kechqurun nima qilasiz, qachon yotasiz, nima bilan band bo’lasiz",
    key: ["evenings", "dinner", "evening", "study"],
    parts: [
      [
        "In the evenings, I usually {do my homework}.",
        "**After dinner**, I {do my homework} and then {watch a film with my family}.",
        "**Most evenings**, I {study English for an hour}.",
      ],
      [
        "**I used to** {go to bed very late}, **but now** I try to sleep before {eleven}.",
        "Then I {watch a film with my family}, **which helps me** relax.",
        "**Although I am** {busy}, I always find time to {read a little}.",
      ],
      [
        "I think evenings are **the most peaceful** time of the day.",
        "It's **much better than** {staying up late on my phone}.",
        "This routine makes me feel **much more** {energetic} the next day.",
      ],
    ],
  },
  {
    n: 8,
    text: "Tell me about your first teacher.",
    need: "o’qituvchingiz ismi, qaysi maktab, necha yil, u qanday edi",
    key: ["first teacher", "teacher"],
    parts: [
      [
        "My first teacher was {Ms Nodira}, **who taught me at** {primary school}.",
        "**I still remember** my first teacher, {Ms Nodira}.",
        "My first teacher was {Ms Nodira}, and {she} **taught me for** {four} years.",
      ],
      [
        "{She} was {very kind and patient}, **so** all the children loved {her}.",
        "**Although it was a long time ago**, I still remember {how she helped me learn to read}.",
        "{She} **used to** {tell us stories}, **which** we loved.",
      ],
      [
        "I think {she} was **the best teacher I have ever had**.",
        "**Thanks to** {her}, I started to love {reading}.",
        "**I will never forget** {her}.",
      ],
    ],
  },
  {
    n: 9,
    text: "What is your favourite food / meal?",
    need: "sevimli ovqatingiz, kim pishiradi, nimadan tayyorlanadi",
    key: ["favourite", "love", "loved", "plov"],
    parts: [
      [
        "My favourite food is {plov}, **which my** {mother} **cooks** every {Friday}.",
        "**I have always loved** {plov}.",
        "My favourite meal is {plov}, **especially when** {my mother} cooks it.",
      ],
      [
        "It's made **with** {rice, meat and carrots}, and **it takes** {about two hours} **to cook**.",
        "We usually eat it {with the whole family}, **which makes it** even better.",
        "**I used to** {eat a lot of fast food}, **but now** I prefer {home-made food}.",
      ],
      [
        "In my opinion, it's **much tastier than** {fast food}.",
        "It's **the best dish I have ever eaten**.",
        "**I could eat it** every day.",
      ],
    ],
  },
  {
    n: 10,
    text: "What do you usually eat for breakfast?",
    need: "nonushtada nima yeysiz, kim tayyorlaydi, avval nonushta qilmaganmisiz",
    key: ["breakfast", "morning", "start my day"],
    parts: [
      [
        "For breakfast, I usually have {eggs, bread and tea}.",
        "**Every morning**, I {have tea with bread and butter}.",
        "**I usually start my day with** {a cup of tea and some eggs}.",
      ],
      [
        "**I used to** {skip breakfast}, **but now** I never do.",
        "My {mother} usually makes it, **which is** really nice of her.",
        "**Although I am** often in a hurry, I always eat something.",
      ],
      [
        "I feel **much more energetic** in the morning **when** I eat breakfast.",
        "I think breakfast is **the most important** meal of the day.",
        "**Without** breakfast, I can't concentrate at {school}.",
      ],
    ],
  },
]
