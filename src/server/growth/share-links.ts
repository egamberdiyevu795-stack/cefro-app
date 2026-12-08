import "server-only";
import { randomInt } from "node:crypto";
import { and, count, desc, eq, isNotNull } from "drizzle-orm";
import { SLUG_ALPHABET, SLUG_LENGTH, type ShareLinkInput } from "@/domain/growth/share-links";
import { getDb } from "@/server/db/client";
import { shareLinks, users } from "@/server/db/schema";
import { HttpError } from "@/server/errors";
import { newId } from "@/server/ids";

export interface ShareLinkRow {
  id: string;
  name: string;
  slug: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  createdAt: string;
  /** Accounts created through this link. */
  signUps: number;
  /** Of them, accounts whose first answer has been scored. */
  firstAnswers: number;
}

function newSlug(): string {
  let slug = "";
  for (let i = 0; i < SLUG_LENGTH; i++) slug += SLUG_ALPHABET[randomInt(SLUG_ALPHABET.length)];
  return slug;
}

export async function createShareLink(byUserId: string, input: ShareLinkInput, now = new Date()): Promise<ShareLinkRow> {
  const db = await getDb();
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = { id: newId(), ...input, slug: newSlug(), createdBy: byUserId, createdAt: now.toISOString() };
    try {
      await db.insert(shareLinks).values(row).run();
      return { id: row.id, name: row.name, slug: row.slug, utmSource: row.utmSource, utmMedium: row.utmMedium, utmCampaign: row.utmCampaign, createdAt: row.createdAt, signUps: 0, firstAnswers: 0 };
    } catch {
      // The short code collided with an existing one (unique index): draw another.
    }
  }
  throw new HttpError(500, "link_not_created", "Could not make the link. Try again.");
}

/** Every link with its sign-ups and first answers, newest first. */
export async function listShareLinks(): Promise<ShareLinkRow[]> {
  const db = await getDb();
  const links = await db.select().from(shareLinks).orderBy(desc(shareLinks.createdAt)).all();
  const signUps = await db.select({ id: users.signupLinkId, n: count() }).from(users).where(isNotNull(users.signupLinkId)).groupBy(users.signupLinkId).all();
  const scored = await db
    .select({ id: users.signupLinkId, n: count() })
    .from(users)
    .where(and(isNotNull(users.signupLinkId), isNotNull(users.firstScoredAt)))
    .groupBy(users.signupLinkId)
    .all();
  const a = new Map(signUps.map((r) => [r.id, r.n]));
  const b = new Map(scored.map((r) => [r.id, r.n]));
  return links.map((l) => ({
    id: l.id,
    name: l.name,
    slug: l.slug,
    utmSource: l.utmSource,
    utmMedium: l.utmMedium,
    utmCampaign: l.utmCampaign,
    createdAt: l.createdAt,
    signUps: a.get(l.id) ?? 0,
    firstAnswers: b.get(l.id) ?? 0,
  }));
}

export async function shareLinkExists(slug: string): Promise<boolean> {
  return Boolean(await (await getDb()).select({ id: shareLinks.id }).from(shareLinks).where(eq(shareLinks.slug, slug)).get());
}
