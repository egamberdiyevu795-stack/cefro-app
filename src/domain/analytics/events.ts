/**
 * Product analytics event names.
 *
 * Client events are sent by the browser through `POST /api/analytics/events`
 * (only names in CLIENT_EVENT_NAMES are accepted there). Server events are
 * recorded by the processing pipeline, where the outcome is known reliably.
 */
export const CLIENT_EVENT_NAMES = [
  "practice_opened",
  "preparation_started",
  "preparation_completed",
  "recording_started",
  "recording_completed",
  "recording_discarded",
  "microphone_permission_denied",
  "upload_failed",
  /** The recording reached the server (retries included): how long the student's upload took. */
  "upload_completed",
  "feedback_viewed",
  "retry_started",
  "comparison_viewed",
  /** Part 1: a question's audio or the chime failed to load or play (the part went on without it). */
  "question_audio_failed",
  /** Part 2 lessons: one memorising round passed (peeks, retries and time: see domain/part2/round-log.ts). */
  "part2_round_done",
  /** Part 2 lessons: a lesson finished (time on the lesson, total peeks and retries). */
  "part2_lesson_done",
  /** The free speech check stopped because the connection dropped (twice) or the phone was offline: how often it happens. */
  "speech_network_stop",
  "speak_retry",
  "speak_failed",
  /** A timed lesson take ended: checked by the free speech check, or a self-check and why (15 Dec, Android reports). */
  "speech_check_outcome",
  /** Part 2 lesson 6: the student tapped "Ko’rish" to see the MIDDLE cue of a hard card. */
  "middle_cue_peek",
  /** The copy button of a notebook or answer card was tapped (which card, and whether the clipboard allowed it). */
  "copy_tapped",
  /** Shortcut by weakness: a shortcut was shown on a result (id), opened as the practice sheet, and the student's retry afterwards (see features/shortcuts). */
  "shortcut_shown",
  "shortcut_opened",
  "shortcut_retried",
  /** The student tapped "Bu noto’g’ri" on a reason of the "why this score" explanation (properties: part, kind, band). Listed next to its part on the Tekshiruv page (admin). */
  "explanation_flagged",
  /** Growth: the student copied their invite link (properties: where). */
  "invite_copied",
  /** Growth: the student sent feedback (properties: kind, rating). */
  "feedback_sent",
] as const;

export const SERVER_EVENT_NAMES = [
  "recording_submitted",
  "transcription_started",
  "speech_guard_blocked",
  "transcription_completed",
  "transcription_failed",
  "evaluation_started",
  "evaluation_completed",
  "evaluation_failed",
  "retry_completed",
  /** The owner's verdict on one scored part of a stored mock on the Tekshiruv page (properties: see features/review/model.ts). Latest per attempt wins. */
  "review_label",
  /** Growth: an account's first answer was scored (properties: invited, shareLink). */
  "first_scored_answer",
  /** Growth: a full mock reached "finished". */
  "mock_finished",
] as const;

export type ClientEventName = (typeof CLIENT_EVENT_NAMES)[number];
export type ServerEventName = (typeof SERVER_EVENT_NAMES)[number];
export type AnalyticsEventName = ClientEventName | ServerEventName;

/** Flat, JSON-serialisable properties. Keep values small; never include transcripts or audio. */
export type EventProperties = Record<string, string | number | boolean | null>;
