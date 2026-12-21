import "server-only";
import { envSwitch } from "@/config/features";

/**
 * TEACHER_REPORT_AI_TEXT (env, default OFF, 21 Dec): the teacher report shows the model's own Uzbek advice for the main
 * problem instead of Umid's approved sentence. Off until Umid has written his example cards and approved samples: the AI's
 * Uzbek is not yet good enough to show unchecked. The advice is stored either way, so samples are there to review (Tekshiruv).
 * With the switch off the advice never leaves the server for a student's page. Read at server start (a change needs a Redeploy).
 */
export const TEACHER_REPORT_AI_TEXT_SWITCH = envSwitch(process.env.TEACHER_REPORT_AI_TEXT, false);

/** The stored quick wins as a student's page may see them: without the model's Uzbek advice while the switch is off. */
export function forStudentPage<T>(stored: T, keepAdvice = TEACHER_REPORT_AI_TEXT_SWITCH): T {
  if (keepAdvice || !stored || typeof stored !== "object" || !("advice" in stored)) return stored;
  const copy = { ...(stored as T & { advice?: unknown }) };
  delete copy.advice;
  return copy as T;
}
