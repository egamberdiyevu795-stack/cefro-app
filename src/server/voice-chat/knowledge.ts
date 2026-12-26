import "server-only";
import { createHash } from "node:crypto";
import type { GoogleGenAI } from "@google/genai";
import { logger } from "@/server/logging/logger";

/**
 * What Cefro knows (prompt.ts, KNOWLEDGE) is the same for every student, so Google keeps one copy while somebody is talking
 * and each answer only points to it: read once at the full price, then at a tenth. (Left to itself Google reused it in 1 of 25
 * answers, 24 Dec.) The copy ends by itself KEEP_S after the last talk, so an empty app pays nothing. Every server finds the same
 * copy by its name, which changes with the text. Whatever goes wrong here, the answer is made without the copy.
 */
const KEEP_S = 15 * 60;
const RENEW_BEFORE_MS = 8 * 60 * 1000;
/** A copy this close to its end is not used: the request could arrive after it. */
const SPARE_MS = 30 * 1000;

interface Copy {
  name: string;
  until: number;
}
export type CacheClient = Pick<GoogleGenAI, "caches">;

let copy: Copy | null = null;
let looking: Promise<number> | null = null;

const labelOf = (model: string, text: string) => `cefro-voice-${createHash("sha256").update(`${model}\n${text}`).digest("hex").slice(0, 16)}`;
const untilOf = (expireTime: string | undefined, now: number) => (expireTime ? Date.parse(expireTime) : now + KEEP_S * 1000);

/** The copy to point to right now, or null. Never waits. */
export const knownCopy = (now = Date.now()): string | null => (copy && copy.until - now > SPARE_MS ? copy.name : null);
/** Google said it does not have it. */
export const forgetCopy = (): void => void (copy = null);

/** Finds, makes or renews the copy; asked when a student opens the page or starts to speak. Returns the tokens newly read at the full price (0: none). */
export function keepKnowledge(client: CacheClient, model: string, text: string): Promise<number> {
  looking ??= look(client, model, text)
    .catch((error: unknown) => {
      logger.warn("Cefro's knowledge could not be kept at Google; answers cost more", { error });
      return 0;
    })
    .finally(() => {
      looking = null;
    });
  return looking;
}

async function look(client: CacheClient, model: string, text: string): Promise<number> {
  const now = Date.now();
  if (copy && copy.until - now > RENEW_BEFORE_MS) return 0;
  const displayName = labelOf(model, text);
  if (!knownCopy(now)) {
    for await (const found of await client.caches.list({ config: { pageSize: 100 } })) {
      const until = untilOf(found.expireTime, now);
      if (found.displayName === displayName && found.name && until - now > SPARE_MS) {
        copy = { name: found.name, until };
        break;
      }
    }
  }
  if (copy && knownCopy(now)) {
    if (copy.until - now > RENEW_BEFORE_MS) return 0;
    const renewed = await client.caches.update({ name: copy.name, config: { ttl: `${KEEP_S}s` } });
    copy = { name: copy.name, until: untilOf(renewed.expireTime, now) };
    return 0;
  }
  const made = await client.caches.create({ model, config: { displayName, systemInstruction: text, ttl: `${KEEP_S}s` } });
  if (!made.name) return 0;
  copy = { name: made.name, until: untilOf(made.expireTime, now) };
  return made.usageMetadata?.totalTokenCount ?? 0;
}
