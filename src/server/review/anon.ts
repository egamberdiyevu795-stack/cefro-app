import "server-only";
import { createHash } from "node:crypto";

/**
 * The anonymous student id of the Tekshiruv page and its export: a short one-way hash of the user id, the same on every
 * export. Never the user id, a name, an email or a phone number.
 */
export function anonStudentId(userId: string): string {
  return `S-${createHash("sha256").update(`cefro-review-v1:${userId}`).digest("hex").slice(0, 6)}`;
}
