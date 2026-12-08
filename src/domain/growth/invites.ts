/**
 * Invites: a student's personal link (`/?ref=<code>`) brings friends; every N friends who signed up AND had their first answer
 * scored give the student 1 full mock (the owner sets N on /admin, "New users"; default 5). Pure: the counts come from the
 * database in server/growth/invites.ts.
 *
 * Why "and scored": a sign-up alone costs nothing and can be faked in bulk; a scored first answer is a real person who tried the
 * app (and cost real AI money), so that is what the reward is paid for. Nobody can invite themselves (checked at sign-up).
 */

export const DEFAULT_INVITE_EVERY = 5;
export const MAX_INVITE_EVERY = 100;

/** The characters of a personal code: no 0/O/1/l, so it can be read out loud. */
export const REF_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
export const REF_CODE_LENGTH = 8;

/** A code from a link, cleaned; null when it cannot be one (the cookie and the address are untrusted). */
export function parseRefCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toLowerCase();
  if (code.length !== REF_CODE_LENGTH) return null;
  for (const ch of code) if (!REF_ALPHABET.includes(ch)) return null;
  return code;
}

/** Whole number from 1 to MAX_INVITE_EVERY, or null. */
export function parseInviteEvery(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= MAX_INVITE_EVERY ? n : null;
}

export interface InviteCounts {
  /** Friends who signed up with this account's link. */
  signedUp: number;
  /** Of them, friends whose first answer has been scored. */
  scored: number;
  /** Full mocks already given for invites. */
  rewardsGranted: number;
}

export interface InviteProgress extends InviteCounts {
  every: number;
  /** Full mocks earned so far: one per `every` friends who signed up and had a first answer scored. */
  rewardsEarned: number;
  /** Earned but not given yet (given automatically; shown only for a moment). */
  rewardsToGive: number;
  /** The "N/5" counter: friends counted toward the next mock (0 to every − 1). */
  towardNext: number;
  /** Friends still needed for the next mock. */
  stillNeeded: number;
}

export function inviteProgress(counts: InviteCounts, every: number): InviteProgress {
  const rewardsEarned = Math.floor(counts.scored / every);
  const towardNext = counts.scored % every;
  return {
    ...counts,
    every,
    rewardsEarned,
    rewardsToGive: Math.max(0, rewardsEarned - counts.rewardsGranted),
    towardNext,
    stillNeeded: every - towardNext,
  };
}

/** The personal link for a code. `origin` has no trailing slash. */
export function inviteUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/?ref=${encodeURIComponent(code)}`;
}
