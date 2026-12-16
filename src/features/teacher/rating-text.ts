/**
 * The teacher's rating texts, on their own so the browser code that shows them (actions.tsx) does not pull in the whole
 * teacher view-model, and through it the scoring schemas and zod (about 100 KB of JavaScript on every page that shows a
 * teacher card, the dashboard included). view-model.ts re-exports them.
 */
import type { BandLabel } from "@/features/result/view-model";

/** "Band 4 · Higher B2": a band with the part's own label. */
export function bandOptionLabel(band: BandLabel): string {
  return `Ball ${band.band} · ${band.label}`;
}

/** The teacher's saved view, as stored: Agree, or their own band. */
export type TeacherRating = { agrees: true } | { agrees: false; band: number };

/** "Siz: Roziman" or "You: Higher B2 (Band 4)". */
export function ratingText(rating: TeacherRating, bands: readonly BandLabel[]): string {
  if (rating.agrees) return "Siz: Roziman";
  const label = bands.find((b) => b.band === rating.band)?.label;
  return label ? `Siz: ${label} (Ball ${rating.band})` : `Siz: Ball ${rating.band}`;
}
