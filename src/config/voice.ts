/**
 * What Cefro's voice may cost (Umid, 24 Dec: "so that they won't make us bankrupt"). From January one answer costs about
 * $0.007, two thirds of it his voice. One answer = the student speaks once and Cefro replies; the coach's opening is one too.
 *
 *   per mock      two full sessions (opening + 6 tries), so a dropped call can be started again        at most ~$0.10
 *   free talk     30 answers in any 30 days, 10 in one day                                            at most ~$0.20
 *   whole app     DAILY_USD of voice a day, apart from DAILY_SPEND_LIMIT_USD: talking can never use up the money for scoring
 *
 * The owner has no personal limit (he films and tests), but the daily one holds for him too.
 */
export const VOICE_LIMITS = {
  answersPerMock: 14,
  talkAnswersPerDay: 10,
  talkAnswersPer30Days: 30,
  dailyUsd: 3,
} as const;

/** One answer is at most this long: a longer one costs more and makes Cefro slower. The exam's 2 minutes are for the mock. */
export const VOICE_SECONDS = 60;
