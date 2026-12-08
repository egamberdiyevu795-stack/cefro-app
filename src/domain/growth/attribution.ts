/**
 * Where a visitor came from: the share link (`?l=`), the personal invite (`?ref=`) and the UTM tags. The browser keeps them in a
 * first-party cookie from the first visit until sign-up (components/growth/AttributionCapture.tsx); the server reads that cookie
 * once at sign-up (server/growth/attribution.ts). The cookie is the visitor's own and untrusted, so everything is cleaned here:
 * short, plain characters only. Pure.
 */
import { parseRefCode } from "./invites";

export const ATTRIBUTION_COOKIE = "cefro_attr";
/** Thirty days is long enough for "saw the link on Monday, signed up on Friday". */
export const ATTRIBUTION_DAYS = 30;

const TAG = /^[A-Za-z0-9][A-Za-z0-9 _.\-]{0,63}$/;
const SLUG = /^[a-z0-9]{4,24}$/;

export interface Attribution {
  /** Share link slug. */
  link?: string;
  /** Personal invite code. */
  ref?: string;
  utm?: { source?: string; medium?: string; campaign?: string };
}

export function cleanTag(value: unknown): string | undefined {
  return typeof value === "string" && TAG.test(value.trim()) ? value.trim() : undefined;
}

export function cleanSlug(value: unknown): string | undefined {
  return typeof value === "string" && SLUG.test(value.trim().toLowerCase()) ? value.trim().toLowerCase() : undefined;
}

/** What an address carries (`URLSearchParams` or a plain object); undefined when it carries nothing worth keeping. */
export function attributionFromParams(params: { get(name: string): string | null }): Attribution | undefined {
  const link = cleanSlug(params.get("l"));
  const ref = parseRefCode(params.get("ref")) ?? undefined;
  const source = cleanTag(params.get("utm_source"));
  const medium = cleanTag(params.get("utm_medium"));
  const campaign = cleanTag(params.get("utm_campaign"));
  const utm = source || medium || campaign ? { ...(source && { source }), ...(medium && { medium }), ...(campaign && { campaign }) } : undefined;
  if (!link && !ref && !utm) return undefined;
  return { ...(link && { link }), ...(ref && { ref }), ...(utm && { utm }) };
}

/** The cookie text for an attribution. */
export function serializeAttribution(value: Attribution): string {
  return encodeURIComponent(JSON.stringify(value));
}

/** The attribution in a cookie value, cleaned; undefined when it is missing or broken. */
export function parseAttribution(raw: string | null | undefined): Attribution | undefined {
  if (!raw) return undefined;
  try {
    const value = JSON.parse(decodeURIComponent(raw)) as Record<string, unknown> | null;
    if (!value || typeof value !== "object") return undefined;
    const utm = (value.utm ?? {}) as Record<string, unknown>;
    return attributionFromParams({
      get: (name) => {
        if (name === "l") return typeof value.link === "string" ? value.link : null;
        if (name === "ref") return typeof value.ref === "string" ? value.ref : null;
        const key = name.replace("utm_", "");
        return typeof utm[key] === "string" ? (utm[key] as string) : null;
      },
    });
  } catch {
    return undefined;
  }
}

/** A newer visit with its own tags replaces the old ones; a visit with none (the next page) keeps them. */
export function mergeAttribution(stored: Attribution | undefined, seen: Attribution | undefined): Attribution | undefined {
  return seen ?? stored;
}
