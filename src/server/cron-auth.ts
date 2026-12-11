import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Vercel Cron calls a job with "Authorization: Bearer <CRON_SECRET>". True only for that header, and never while
 * CRON_SECRET is unset or shorter than 16 characters. Digests are compared, so the time taken does not depend on lengths.
 */
export function isAuthorisedCron(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 16 || !header) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(header), digest(`Bearer ${secret}`));
}
