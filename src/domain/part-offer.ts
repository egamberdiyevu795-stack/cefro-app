/**
 * What each exam part offers this student today, said BEFORE they tap it (owner, 12 Dec: students opened Part 1.1 or 1.2,
 * met the paid lock there, and never knew Part 2 was the free one). Pure: the numbers come from `accessSummary`.
 *
 *  - "free": today's free scored answers of this part, with how many are left.
 *  - "used": the part is free, but today's answers are used up (they come back after midnight in Tashkent).
 *  - "telegram": the part is free, but this account must sign in with Telegram first (the Telegram rule, access-store.ts).
 *  - "has": checks of their own cover it: the subscription's, or some given on /admin for this part.
 *  - "paid": nothing of this part is free: it opens with a package.
 *  - "open": no limit on this part for this account (given on /admin, or limits off).
 *
 * An account with its own number from /admin (one total for any part) gets no per-part offer: null.
 */
import type { Left, PerPart, UserAccess } from "@/domain/access";
import { EXAM_PART_IDS, type ExamPartId } from "@/domain/speaking/exam-part";

export type PartOffer =
  | { kind: "free"; left: number; perDay: number }
  | { kind: "used"; perDay: number }
  | { kind: "telegram"; perDay: number }
  /** No free answer of this part, but AI checks the student has: from the subscription, or given by the owner for this part. */
  | { kind: "has"; left: number; plan: boolean }
  | { kind: "paid" }
  | { kind: "open" };

export interface OfferInput {
  limited: boolean;
  telegramNeeded: boolean;
  freePracticeByPart: PerPart<number>;
  practiceLeftByPart: PerPart<Left>;
  partTestsLeft: PerPart<number>;
  planChecksLeft: number;
  access: Pick<UserAccess, "practicePerDay" | "practiceUnlimited">;
}

export function partOffers(input: OfferInput): PerPart<PartOffer> | null {
  if (!input.limited || input.access.practiceUnlimited) return perPartOf(() => ({ kind: "open" }));
  if (input.access.practicePerDay !== null) return null;
  return perPartOf((part) => {
    const perDay = input.freePracticeByPart[part];
    // The subscription's number is shown once for all parts ("Obuna · 7 ta qoldi"), so checks given for one part are never added to it.
    const plan = input.planChecksLeft > 0;
    const own = plan ? input.planChecksLeft : input.partTestsLeft[part];
    const has: PartOffer | null = own > 0 ? { kind: "has", left: own, plan } : null;
    if (perDay <= 0) return has ?? { kind: "paid" };
    if (has && input.practiceLeftByPart[part] === 0) return has;
    if (input.telegramNeeded) return { kind: "telegram", perDay };
    const left = input.practiceLeftByPart[part];
    if (left === "unlimited") return { kind: "open" };
    return left > 0 ? { kind: "free", left, perDay } : { kind: "used", perDay };
  });
}

/** The parts with a free answer of any kind (free, used today, or waiting for Telegram), in exam order. */
export function freeParts(offers: PerPart<PartOffer>): ExamPartId[] {
  return EXAM_PART_IDS.filter((part) => offers[part].kind === "free" || offers[part].kind === "used" || offers[part].kind === "telegram");
}

/** The parts that open only with a package, in exam order. */
export function paidParts(offers: PerPart<PartOffer>): ExamPartId[] {
  return EXAM_PART_IDS.filter((part) => offers[part].kind === "paid");
}

function perPartOf(make: (part: ExamPartId) => PartOffer): PerPart<PartOffer> {
  return Object.fromEntries(EXAM_PART_IDS.map((part) => [part, make(part)])) as PerPart<PartOffer>;
}
