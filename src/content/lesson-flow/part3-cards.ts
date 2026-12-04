/*
 * CEFRO's own Part 3 practice cards (not exam cards; none repeats a topic the app scores in mocks). Copied from
 * docs/lessons/part3-screens.md. Shared by every Part 3 lesson (and by Part 1.1 later).
 *
 * `meanings`: the Uzbek meaning a student sees when they tap a word of a FOR or AGAINST point (lessons only, never in a
 * scored retest or a mock). Written once per card, keyed by the lower-case English word. UMID TO CHECK every Uzbek
 * meaning below; cards 3–7 (lessons 3–6) are new: check them too.
 */
export interface Part3Card {
  id: string;
  statement: string;
  forPoints: string[];
  againstPoints: string[];
  meanings: Record<string, string>;
}

export const PART3_CARDS: readonly Part3Card[] = [
  {
    id: "p3-card-1",
    statement: "Students should be allowed to use phones at school.",
    forPoints: ["help find information quickly", "parents can contact children", "useful in emergencies"],
    againstPoints: ["distract from lessons", "cheating in tests", "less face-to-face communication"],
    meanings: {
      help: "yordam bermoq",
      find: "topmoq",
      information: "ma’lumot",
      quickly: "tez",
      parents: "ota-onalar",
      contact: "bog’lanmoq",
      children: "bolalar",
      useful: "foydali",
      emergencies: "favqulodda holatlar",
      distract: "chalg’itmoq",
      lessons: "darslar",
      cheating: "ko’chirmachilik",
      tests: "testlar",
      less: "kamroq",
      "face-to-face": "yuzma-yuz",
      communication: "muloqot",
    },
  },
  {
    id: "p3-card-2",
    statement: "Homework should be banned in schools.",
    forPoints: ["more free time for hobbies", "less stress for students", "more time with family"],
    againstPoints: ["helps students remember lessons", "teaches independence", "shows parents what children learn"],
    meanings: {
      more: "ko’proq",
      free: "bo’sh",
      time: "vaqt",
      hobbies: "qiziqishlar",
      less: "kamroq",
      stress: "stress",
      students: "o’quvchilar",
      family: "oila",
      helps: "yordam beradi",
      remember: "eslab qolmoq",
      lessons: "darslar",
      teaches: "o’rgatadi",
      independence: "mustaqillik",
      shows: "ko’rsatadi",
      parents: "ota-onalar",
      children: "bolalar",
      learn: "o’rganmoq",
    },
  },
  {
    id: "p3-card-3",
    statement: "Public transport in cities should be free.",
    forPoints: ["less traffic", "cleaner air", "helps poor families"],
    againstPoints: ["very expensive for the government", "buses become overcrowded", "higher taxes for everyone"],
    meanings: {
      less: "kamroq",
      traffic: "tirbandlik",
      cleaner: "tozaroq",
      air: "havo",
      helps: "yordam beradi",
      poor: "kambag’al",
      families: "oilalar",
      very: "juda",
      expensive: "qimmat",
      government: "hukumat",
      buses: "avtobuslar",
      become: "bo’lmoq",
      overcrowded: "haddan tashqari gavjum",
      higher: "yuqoriroq",
      taxes: "soliqlar",
      everyone: "hamma",
    },
  },
  {
    id: "p3-card-4",
    statement: "Children should learn to cook at school.",
    forPoints: ["healthy eating habits", "useful life skill", "more independence"],
    againstPoints: ["takes time from main subjects", "expensive equipment", "parents can teach at home"],
    meanings: {
      healthy: "sog’lom",
      eating: "ovqatlanish",
      habits: "odatlar",
      useful: "foydali",
      life: "hayotiy",
      skill: "ko’nikma",
      more: "ko’proq",
      independence: "mustaqillik",
      takes: "oladi",
      time: "vaqt",
      main: "asosiy",
      subjects: "fanlar",
      expensive: "qimmat",
      equipment: "jihozlar",
      parents: "ota-onalar",
      teach: "o’rgatmoq",
      home: "uy",
    },
  },
  {
    id: "p3-card-5",
    statement: "Working from home is better than working in an office.",
    forPoints: ["no time wasted travelling", "flexible hours", "saves money"],
    againstPoints: ["feeling lonely", "harder to focus", "less teamwork"],
    meanings: {
      no: "yo’q",
      time: "vaqt",
      wasted: "behuda sarflangan",
      travelling: "qatnash",
      flexible: "moslashuvchan",
      hours: "soatlar",
      saves: "tejaydi",
      money: "pul",
      feeling: "his qilmoq",
      lonely: "yolg’iz",
      harder: "qiyinroq",
      focus: "diqqatni jamlamoq",
      less: "kamroq",
      teamwork: "jamoaviy ish",
    },
  },
  {
    id: "p3-card-6",
    statement: "Social media companies should be responsible for what their users post.",
    forPoints: ["stops fake news", "protects children", "companies earn money from users"],
    againstPoints: ["limits freedom of speech", "impossible to check everything", "users should be responsible themselves"],
    meanings: {
      stops: "to’xtatadi",
      fake: "soxta",
      news: "yangiliklar",
      protects: "himoya qiladi",
      children: "bolalar",
      companies: "kompaniyalar",
      earn: "topadi",
      money: "pul",
      users: "foydalanuvchilar",
      limits: "cheklaydi",
      freedom: "erkinlik",
      speech: "so’z",
      impossible: "imkonsiz",
      check: "tekshirmoq",
      everything: "hamma narsa",
      responsible: "mas’ul",
      themselves: "o’zlari",
    },
  },
  {
    id: "p3-card-7",
    statement: "Every student should learn a second foreign language at school.",
    forPoints: ["better job chances", "understanding other cultures", "good for the brain"],
    againstPoints: ["less time for main subjects", "not enough good teachers", "students are already overloaded"],
    meanings: {
      better: "yaxshiroq",
      job: "ish",
      chances: "imkoniyatlar",
      understanding: "tushunish",
      other: "boshqa",
      cultures: "madaniyatlar",
      good: "yaxshi",
      brain: "miya",
      less: "kamroq",
      time: "vaqt",
      main: "asosiy",
      subjects: "fanlar",
      enough: "yetarli",
      teachers: "o’qituvchilar",
      students: "o’quvchilar",
      already: "allaqachon",
      overloaded: "ortiqcha yuklangan",
    },
  },
];

export const getPart3Card = (id: string): Part3Card => {
  const card = PART3_CARDS.find((c) => c.id === id);
  if (!card) throw new Error(`Unknown Part 3 card: ${id}`);
  return card;
};
