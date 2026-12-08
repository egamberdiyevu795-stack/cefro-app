/**
 * Named share links (/admin → Share links): "Instagram bio", "Teacher Dilnoza's group". Each has a short code and UTM tags, and
 * the page counts sign-ups and first answers per link. Pure.
 */
import { cleanTag } from "./attribution";

export const SLUG_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
export const SLUG_LENGTH = 6;
export const NAME_MAX = 60;

/** "Instagram bio" → "instagram-bio": the default for a UTM tag, from what the owner typed. */
export function tagFromName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export interface ShareLinkInput {
  name: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

/** The input from a request body, with defaults (medium "share", campaign "invite", source from the name), or what is wrong. */
export function parseShareLinkInput(body: unknown): { input: ShareLinkInput } | { problem: string } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim().replace(/\s+/g, " ") : "";
  if (!name) return { problem: "Give the link a name, for example “Instagram bio”." };
  if (name.length > NAME_MAX) return { problem: `Keep the name under ${NAME_MAX} characters.` };
  const pick = (value: unknown, fallback: string) => {
    if (value === undefined || value === null || (typeof value === "string" && value.trim() === "")) return fallback;
    return cleanTag(value);
  };
  const utmSource = pick(b.utmSource, tagFromName(name));
  const utmMedium = pick(b.utmMedium, "share");
  const utmCampaign = pick(b.utmCampaign, "invite");
  if (!utmSource || !utmMedium || !utmCampaign) return { problem: "Tags may use letters, digits, spaces, “-”, “_” and “.” only (up to 64 characters)." };
  return { input: { name, utmSource, utmMedium, utmCampaign } };
}

/** The address to post: the home page with the link's code and UTM tags. `origin` has no trailing slash. */
export function shareLinkUrl(origin: string, link: { slug: string; utmSource: string; utmMedium: string; utmCampaign: string }): string {
  const url = new URL(origin.replace(/\/+$/, "") + "/");
  url.searchParams.set("l", link.slug);
  url.searchParams.set("utm_source", link.utmSource);
  url.searchParams.set("utm_medium", link.utmMedium);
  url.searchParams.set("utm_campaign", link.utmCampaign);
  return url.toString();
}
