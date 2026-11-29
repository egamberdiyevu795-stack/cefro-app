/*
 * Lesson sounds: short, soft interface sounds (docs: Decided 29 Nov, sound). Umid provides the files himself; until he
 * does, every hook is empty and nothing plays. To add one, put the file under public/sounds/ and set its path here, e.g.
 * `tick: "/sounds/tick.mp3"`. Never a phone maker's sounds.
 */
export type SoundName = "tick" | "correct" | "mistake" | "milestone";

export const SOUND_FILES: Record<SoundName, string | null> = {
  /** A message arrives: a light tick. */
  tick: null,
  /** Correct: a two-note rising chime. */
  correct: null,
  /** A mistake: a soft low tone, never a buzzer. */
  mistake: null,
  /** A milestone (lesson complete): a short swell. */
  milestone: null,
};

export const MUTE_KEY = "cefro-lesson-muted";

/** Plays the sound's file if there is one and the lesson is not muted. Never throws. */
export function playSound(name: SoundName, muted: boolean, files: Record<SoundName, string | null> = SOUND_FILES): void {
  const src = files[name];
  if (!src || muted || typeof Audio === "undefined") return;
  try {
    const audio = new Audio(src);
    audio.volume = 0.6;
    void audio.play().catch(() => undefined);
  } catch {
    // A sound is never worth an error.
  }
}
