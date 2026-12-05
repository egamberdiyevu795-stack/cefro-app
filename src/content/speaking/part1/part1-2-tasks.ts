import type { QuestionAudioSource } from "@/domain/speaking/question-sequence";
import type { LicensedImage, SpeakingTask } from "@/domain/speaking/task";
import { OWNER_PHOTOS } from "./photos";
import { PART1_QUESTION_AUDIO, part1AudioDir } from "./question-audio";

/**
 * Part 1.2 tasks made from the teacher's list (part1-2-bank.ts), each with our own two pictures (public/tasks/part1/,
 * CEFRO's original illustrations, 2026-11-21; plane/train, food and learning use the owner's photos from version 2, 2026-12-05). Same shape, timings and wording rules as b1-part1-2-shopping.ts:
 * Question 4 is the exam's own "What can you see in these pictures?", Questions 5 and 6 are the list's (after its fixes).
 * Left out of the bank on purpose: "supermarket-or-open-air-market" (same topic as b1-part1-2-shopping) and
 * "car-or-public-transport" (too close to the official sample's "walking over driving", decision 9).
 */

/** Spoken before Question 4 (our own wording, the same for every Part 1.2 task), then the sample chime. */
const INTRO = "Part 1.2. Now you will look at two pictures and answer three questions about them. Start speaking when you hear this sound.";
const QUESTION_4 = "What can you see in these pictures?";

const INSTRUCTIONS = [
  "You will see two pictures and hear three questions about them, one after another.",
  "After each question you have time to get ready: 10 seconds for the first, 5 seconds for the others.",
  "Then you hear a chime: start speaking. You have 45 seconds for the first answer and 30 seconds for the others. A chime also tells you when the time is up.",
  "The next question starts automatically.",
  "Headphones are recommended.",
];

const CEFRO_PICTURE = {
  width: 480,
  height: 360,
  author: "CEFRO (original illustration, 2026; not based on any existing image)",
  licence: "© 2026 CEFRO. All rights reserved.",
  retrievedAt: "2026-11-21",
} as const;

function picture(file: string, alt: string): LicensedImage {
  return { ...CEFRO_PICTURE, src: `/tasks/part1/${file}`, sourceUrl: `public/tasks/part1/${file}`, alt };
}

/** Tasks without recordings: the browser's own voice reads the questions (the same wording the pre-generated tasks speak). */
const BROWSER_VOICE: QuestionAudioSource = {
  kind: "browser",
  description: "No recordings: the student's browser reads each question aloud with its own voice (speechSynthesis). The text is also on screen.",
};

interface Part12Spec {
  slug: string;
  /** Bump when the questions or pictures change (its audio folder moves with it). */
  version: number;
  /** "browser": no recordings; the browser's voice reads the questions (the practice player speaks the text). */
  voice?: "browser";
  title: string;
  topic: string;
  /** Questions 5 and 6. */
  questions: [string, string];
  images: [LicensedImage, LicensedImage];
  /** What each picture shows, and what answers Questions 5 and 6 (for the evaluator only). */
  guidance: { pictureA: string; pictureB: string; contrasts: string; q5: string; q6: string; vocabulary: string };
}

function part12Task(spec: Part12Spec): SpeakingTask {
  const id = `b1-part1-2-${spec.slug}`;
  const browserVoice = spec.voice === "browser";
  const audio = part1AudioDir(id, spec.version);
  const file = (name: string) => (browserVoice ? "" : `${audio}/${name}.wav`);
  const prompts = [QUESTION_4, ...spec.questions];
  const g = spec.guidance;
  return {
    id,
    version: spec.version,
    level: "B1",
    part: 1,
    taskType: "picture_questions",
    rubricId: "multilevel-q4-6",
    title: spec.title,
    topic: spec.topic,
    question: "Look at the two pictures and answer three questions about them.",
    prompts,
    images: spec.images,
    instructions: INSTRUCTIONS,
    preparationSeconds: 0,
    speakingSeconds: 105,
    delivery: {
      firstQuestionNumber: 4,
      intro: { text: INTRO, audio: file("intro") },
      questions: [
        { text: prompts[0]!, audio: file("q4"), prepSeconds: 10, speakingSeconds: 45, partialHint: "talk about both pictures" },
        { text: prompts[1]!, audio: file("q5"), prepSeconds: 5, speakingSeconds: 30 },
        { text: prompts[2]!, audio: file("q6"), prepSeconds: 5, speakingSeconds: 30 },
      ],
      audioSource: browserVoice ? BROWSER_VOICE : PART1_QUESTION_AUDIO,
    },
    evaluatorGuidance: [
      `Picture A shows ${g.pictureA}`,
      `Picture B shows ${g.pictureB}`,
      `Question 4 (the student's first question, '${QUESTION_4}') is on topic when the student describes BOTH pictures. Comparing them is welcome and is good evidence for language and cohesion, but it is not needed for on topic: ${g.contrasts}`,
      "Question 4 is partial when the student describes only one picture.",
      `Question 5 asks ${g.q5}`,
      `Question 6 asks ${g.q6}`,
      "A bare one-sentence answer with no reason or detail (e.g. 'Because it is good.') is partial in Part 1.2: it counts, but the feedback asks for a reason or detail.",
      `Typical vocabulary at B1: ${g.vocabulary}`,
    ].join("\n"),
  };
}

export const b1Part12Sports = part12Task({
  slug: "indoor-outdoor-sports",
  version: 1,
  title: "Sport outside or in a gym",
  topic: "Sport",
  questions: ["What are the advantages of indoor sports?", "Do you prefer outdoor sports or indoor sports?"],
  images: [
    picture(
      "outdoor-running.svg",
      "Outdoors in the countryside: a young man in a red T-shirt and shorts runs along a winding path between green hills and trees on a sunny day.",
    ),
    picture(
      "indoor-gym.svg",
      "Inside a bright gym: a row of running machines in front of big windows. A young woman in sports clothes with a towel round her neck stands next to one of them, holding a water bottle.",
    ),
  ],
  guidance: {
    pictureA: "a young man running on a country path between green hills and trees, outdoors on a sunny day.",
    pictureB: "a young woman in sports clothes with a towel and a water bottle in a gym, next to a row of running machines.",
    contrasts: "outdoors vs indoors, nature and fresh air vs machines, a path vs a running machine, sunny weather vs a room.",
    q5: "about the advantages of indoor sports (e.g. no rain, snow or heat, open all year, machines and equipment, a trainer, safe, near home or work).",
    q6: "for the student's own preference, outdoor or indoor, with a reason. Either choice is on topic; 'I like both' with reasons is on topic too.",
    vocabulary: "fresh air, nature, weather, equipment, gym, running machine, healthy, fit, trainer, membership, outdoors, indoors.",
  },
});

export const b1Part12PlaneOrTrain = part12Task({
  slug: "plane-or-train",
  version: 2,
  title: "By plane or by train",
  topic: "Travel",
  questions: ["What are the advantages of travelling by plane?", "Why do some people prefer travelling by train?"],
  images: [OWNER_PHOTOS.plane, OWNER_PHOTOS.train],
  guidance: {
    pictureA: "a man with grey hair and glasses in a window seat on a plane, working on a laptop with a paper cup of coffee.",
    pictureB: "a young man alone on a blue seat in a train, looking out of a big window at the railway tracks and a red train on the next line.",
    contrasts: "in the sky vs on the ground, working on a laptop vs looking out of the window, a small round window vs a big one, an older man vs a young man.",
    q5: "about the advantages of flying (e.g. fast, long distances, other countries, saves time, comfortable on long trips).",
    q6: "why some people prefer trains (e.g. the view, cheaper, more space, can walk around, stations in the city centre, no airport checks, afraid of flying, better for the environment).",
    vocabulary: "fast, comfortable, ticket, seat, view, journey, airport, station, delay, cheap, expensive, environment.",
  },
});

export const b1Part12HealthyOrFastFood = part12Task({
  slug: "healthy-or-fast-food",
  version: 2,
  title: "Healthy food or fast food",
  topic: "Food",
  questions: ["Why do many people try to eat healthy food?", "Why do some people choose fast food?"],
  images: [OWNER_PHOTOS.cooking, OWNER_PHOTOS.fastFood],
  guidance: {
    pictureA: "a young man at home in a bright kitchen cutting fresh vegetables (peppers, tomatoes, salad leaves) to cook a meal.",
    pictureB: "a young man outdoors at a table under trees holding a big burger, with chips, a glass of orange juice and a cup of cola.",
    contrasts: "cooking vs eating, at home vs outdoors, fresh vegetables vs a burger, chips and sweet drinks, home-made vs fast food.",
    q5: "why people try to eat healthily (e.g. health, energy, weight, doctors' advice, sport, living longer, looking good).",
    q6: "why some people choose fast food (e.g. quick, cheap, tasty, no time to cook, open late, eating with friends).",
    vocabulary: "healthy, fresh, vegetables, vitamins, fried, fat, sugar, quick, tasty, cheap, cook, diet.",
  },
});

export const b1Part12OnlineOrClassroom = part12Task({
  slug: "online-or-classroom",
  version: 2,
  title: "Learning online or in class",
  topic: "Education",
  questions: ["What are the advantages of online learning?", "Why do some students prefer studying in a classroom?"],
  images: [OWNER_PHOTOS.classroom, OWNER_PHOTOS.online],
  guidance: {
    pictureA: "a teacher at a green board in a classroom, pointing at it; children at their desks, two of them raising their hands.",
    pictureB: "a woman at home at a desk watching an online lesson on a computer screen, where a teacher writes on a green board.",
    contrasts: "at school vs at home, a teacher in the room vs on a screen, many children vs one person alone, raising hands vs watching.",
    q5: "about the advantages of online learning (e.g. study at home, no travel, choose your own time, watch lessons again, cheaper, courses from other countries).",
    q6: "why some students prefer a classroom (e.g. a teacher to ask, friends, discipline and a timetable, fewer distractions, speaking practice, better internet at school).",
    vocabulary: "teacher, classmates, lesson, online, internet, laptop, timetable, concentrate, distract, travel, flexible, practice.",
  },
});

export const b1Part12BoardGamesOrTv = part12Task({
  slug: "board-games-or-tv",
  version: 1,
  title: "Board games or TV",
  topic: "Free time",
  questions: [
    "What are the advantages of playing board games instead of watching TV?",
    "What are the advantages of watching TV over playing board games?",
  ],
  images: [
    picture(
      "tv-family.svg",
      "In a living room, seen from behind: a mother, a father and a child sit on a sofa watching a big TV on the wall, which shows a picture of mountains. A lamp stands beside the TV.",
    ),
    picture(
      "board-game.svg",
      "Three friends sit round a table playing a board game with coloured squares, small playing pieces and two dice. The friend in the middle raises a hand to throw the dice.",
    ),
  ],
  guidance: {
    pictureA: "a family (mother, father, child) on a sofa, seen from behind, watching a big TV on the wall.",
    pictureB: "three friends round a table playing a board game with coloured squares, pieces and dice; one raises a hand to throw the dice.",
    contrasts: "watching vs playing, sitting quietly vs talking and moving, a screen vs a board and dice, a family vs friends.",
    q5: "about the advantages of board games over TV (e.g. talking to each other, thinking and planning, no screen, fun together, learning to win and lose).",
    q6: "about the advantages of TV over board games (e.g. relaxing after work, news and information, films, no need for other people, learning English, easy).",
    vocabulary: "together, talk, think, relax, screen, programme, news, film, rules, dice, win, lose.",
  },
});

/** Pair F: private car vs public transport (the owner's photos; the questions are CEFRO's own wording, not the teacher list's). */
export const b1Part12CarOrTransport = part12Task({
  slug: "car-or-public-transport",
  version: 1,
  voice: "browser",
  title: "By car or by public transport",
  topic: "Transport",
  questions: ["What are the advantages of having your own car?", "Why do many people prefer to travel by bus or by metro?"],
  images: [OWNER_PHOTOS.car, OWNER_PHOTOS.bus],
  guidance: {
    pictureA: "a smiling young man with a beard driving a car with one hand on the steering wheel, holding a paper cup of coffee.",
    pictureB: "a young woman with headphones and a sports bag standing in a city bus, holding a handrail and a water bottle, with other passengers behind her.",
    contrasts: "driving alone vs standing with other passengers, a car vs a bus, a steering wheel vs a handrail, a private seat vs a crowded bus.",
    q5: "about the advantages of having your own car (e.g. you leave when you want, door to door, comfortable, carry things, private, faster, good for long trips or with family).",
    q6: "why many people prefer public transport (e.g. cheaper, no parking or petrol, no traffic stress, can read or listen to music on the way, better for the environment, stops near home and work).",
    vocabulary: "own car, driver, passengers, traffic, petrol, parking, ticket, stop, crowded, convenient, cheap, expensive, environment.",
  },
});

/** Free time at different ages: children in a sandbox vs older friends having tea (the owner's photos; CEFRO's own questions). */
export const b1Part12FreeTimeAges = part12Task({
  slug: "free-time-different-ages",
  version: 1,
  voice: "browser",
  title: "Free time at different ages",
  topic: "Free time",
  questions: ["Why is it important for children to have time to play?", "How do you think older people should spend their free time?"],
  images: [OWNER_PHOTOS.sandbox, OWNER_PHOTOS.tea],
  guidance: {
    pictureA: "three small children playing with toy trucks and cars in a wooden sandbox in a park, with a climbing frame and trees behind them.",
    pictureB: "three older friends, two men and a woman, sitting on a sofa in a living room and talking over cups of tea, with a pie and biscuits on the table.",
    contrasts: "children vs older people, outdoors in a park vs indoors in a living room, playing with toys vs talking over tea, sand vs a sofa.",
    q5: "why children need time to play (e.g. fun, exercise and fresh air, learning and imagination, making friends, learning to share, being happy, growing up healthy).",
    q6: "for the student's own opinion about how older people should spend their free time, with a reason (e.g. meet friends, walk in the park, read, grow flowers, spend time with grandchildren, hobbies, stay active). Any sensible opinion with a reason is on topic.",
    vocabulary: "play, toys, friends, fresh air, imagination, grandchildren, retired, relax, hobby, chat, active, healthy, lonely.",
  },
});

/** The new Part 1.2 tasks, in the order the task list shows them (after b1-part1-2-shopping). */
export const PART12_NEW_TASKS: readonly SpeakingTask[] = [
  b1Part12Sports,
  b1Part12PlaneOrTrain,
  b1Part12HealthyOrFastFood,
  b1Part12OnlineOrClassroom,
  b1Part12BoardGamesOrTv,
  b1Part12CarOrTransport,
  b1Part12FreeTimeAges,
];
