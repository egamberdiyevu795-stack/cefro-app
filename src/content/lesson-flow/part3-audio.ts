/*
 * Part 3 recordings. UMID PROVIDES EVERY RECORDING; nothing here is generated. Each entry is a placeholder: the lesson
 * plays /audio/part3/<file> once that file exists in public/audio/part3/ (the play button is disabled until then).
 * The English text shown under each card is the transcript Umid records from.
 */
export interface Part3Audio {
  file: string;
  /** Who speaks (shown on the card). */
  speaker: string;
  note: string;
}

export const PART3_AUDIO: Record<string, Part3Audio> = {
  "l1-sherbek-for-only": { file: "p3-l1-sherbek-for-only.mp3", speaker: "Sherbek", note: "Lesson 1.2: Sherbek, FOR only, about 0:30 (card 2)" },
  "l1-dilnoza-reads": { file: "p3-l1-dilnoza-reads.mp3", speaker: "Dilnoza", note: "Lesson 1.4: Dilnoza reads the points (card 2)" },
  "l1-sherbek-own-words": { file: "p3-l1-sherbek-own-words.mp3", speaker: "Sherbek", note: "Lesson 1.4: Sherbek, own words with reasons (card 2)" },
  "l2-model-card1": { file: "p3-l2-model-card1.mp3", speaker: "Javob", note: "Lesson 2.2: the full model answer on card 1 (phones), about 1:45" },
};

export const part3AudioSrc = (key: string): string => `/audio/part3/${PART3_AUDIO[key].file}`;
