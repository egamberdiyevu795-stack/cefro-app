import "server-only";
import { envSwitch } from "@/config/features";
import { findAdmin } from "@/server/access/admin";

/**
 * EXPLAIN_V2 (env, default ON since 7 Dec, Umid's word: visible to all students): the mock's "Sizning rejangiz" plan card and each part page's "Nega X, Y emas?". EXPLAIN_V2=false
 * brings back the old screens. They show when the switch is on, always in mock mode (`?mock=1`), and always for the
 * owner (so Umid can preview on production with the switch off). A switch is read when the server starts: a change needs a
 * Redeploy in Vercel, no commit. Server-only, like the other release switches (config/features.ts).
 */
export const EXPLAIN_V2_SWITCH = envSwitch(process.env.EXPLAIN_V2, true);

export async function explainV2For(options: { mock?: boolean } = {}): Promise<boolean> {
  if (options.mock || EXPLAIN_V2_SWITCH) return true;
  try {
    return (await findAdmin())?.role === "owner";
  } catch {
    return false; // never break a result page over the preview rule
  }
}

/**
 * QUICK_WINS (env, default ON since 8 Dec, Umid's word: for all students, no Tekshiruv gate): the quick wins and the lesson rule's cards (docs/quick-wins.md). They sit inside EXPLAIN_V2
 * (nothing shows with EXPLAIN_V2 off) and, unlike it, stay hidden from students until Umid has approved about 20 real cases in
 * Tekshiruv. They show when the switch is on, always in mock mode (`?mock=1`), and always for the owner. Read at server start.
 */
export const QUICK_WINS_SWITCH = envSwitch(process.env.QUICK_WINS, true);

export async function quickWinsFor(options: { mock?: boolean } = {}): Promise<boolean> {
  if (!(await explainV2For(options))) return false;
  if (options.mock || QUICK_WINS_SWITCH) return true;
  try {
    return (await findAdmin())?.role === "owner";
  } catch {
    return false;
  }
}

