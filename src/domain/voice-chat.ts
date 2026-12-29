/** Cefro bilan suhbat (owner, 23 Dec): what the phone and the server say to each other. */

/** One finished turn, sent back so Cefro remembers the talk. */
export type VoiceTurn = { heard: string; said: string };

/** The answer arrives as lines of JSON, so Cefro starts speaking before his whole voice is ready. */
export type VoiceEvent =
  /** `heard`: what the student said; `text`: Cefro's words, without the voice's tags. */
  | { type: "reply"; heard: string; text: string; /** The coach said goodbye: the session is over. */ last?: boolean; /** He laughs or praises: the dot jumps. */ happy?: boolean }
  /** Nobody spoke in the recording: nothing is answered. */
  | { type: "silent" }
  /** 16-bit mono sound at 24 kHz, base64. */
  | { type: "sound"; data: string }
  /** `voice` false: his words are there but the sound failed. */
  | { type: "end"; voice: boolean }
  | { type: "failed" };

/** One scored answer outside a mock, as the talk page and the API name it in `?mock=`. */
const ANSWER = "answer-";
export const answerSession = (attemptId: string): string => ANSWER + attemptId;
export const attemptOfSession = (id: string): string | null => (id.startsWith(ANSWER) ? id.slice(ANSWER.length) : null);

/** A coach session after a mock, as the screen shows it: the question to try again. */
export interface CoachScreen {
  /** The mock's id, or `answerSession(attemptId)` for one part done on its own. */
  mockId: string;
  partLabel: string;
  question: string;
  /** Under it: Part 2's question(s), or Part 3's points. */
  details: string[];
  /** Part 1.2's two pictures. */
  images: { src: string; alt: string; width: number; height: number }[];
  /** How many times the student speaks before the coach ends the session. */
  tries: number;
  lesson: { title: string; href: string } | null;
}

/** How many times the student has spoken (the coach's opening has no student words). */
export const triesIn = (turns: readonly VoiceTurn[]): number => turns.filter((t) => t.heard.trim() !== "").length;

export const VOICE_RATE = 24_000;
export const MAX_TURNS_KEPT = 8;
const MAX_TEXT = 1_500;

/** The history as the phone sent it: only well-formed turns, the newest few, never too long. */
export function parseTurns(raw: string | null): VoiceTurn[] {
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .filter((t): t is VoiceTurn => typeof t?.heard === "string" && typeof t?.said === "string")
      .slice(-MAX_TURNS_KEPT)
      .map((t) => ({ heard: t.heard.slice(0, MAX_TEXT), said: t.said.slice(0, MAX_TEXT) }));
  } catch {
    return [];
  }
}

/** The voice's tags (<laugh>, <short pause>) are heard, never read. */
export const withoutTags = (text: string): string => text.replace(/<[^<>]{1,30}>/g, " ").replace(/\s+([.,!?…])/g, "$1").replace(/\s+/g, " ").trim();

/** What goes to the voice: only the tags it knows; it would read an invented one ("<smile>") aloud. */
export const forVoice = (say: string): string => say.replace(/<(?!(?:laugh|chuckle|sigh|short pause)>)[^<>]{1,30}>/gi, " ").replace(/\s+/g, " ").trim();

/** Is this an answer to jump for: he laughs in it, or it begins with praise. */
export const isHappy = (say: string): boolean =>
  /<(laugh|chuckle)>/i.test(say) || /^[^\p{L}]*(malades|qoyil|ajoyib|barakalla|zo[‘’'ʻ]?r\b|mana bu boshqa gap|gap yo[‘’'ʻ]?q)/iu.test(withoutTags(say));
