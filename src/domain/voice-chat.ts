/** Cefro bilan suhbat (owner, 23 Dec): what the phone and the server say to each other. */

/** One finished turn, sent back so Cefro remembers the talk. */
export type VoiceTurn = { heard: string; said: string };

/** The answer arrives as lines of JSON, so Cefro starts speaking before his whole voice is ready. */
export type VoiceEvent =
  /** `heard`: what the student said; `text`: Cefro's words, without the voice's tags. */
  | { type: "reply"; heard: string; text: string }
  /** Nobody spoke in the recording: nothing is answered. */
  | { type: "silent" }
  /** 16-bit mono sound at 24 kHz, base64. */
  | { type: "sound"; data: string }
  /** `voice` false: his words are there but the sound failed. */
  | { type: "end"; voice: boolean }
  | { type: "failed" };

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
