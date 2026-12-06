/*
 * Turns the approved labels of a "Claude uchun eksport" file into golden fixtures (evals/golden/<id>.json).
 * Plain JS on purpose: `npm run golden:import <file>` needs no build. A case is APPROVED when the owner answered both
 * questions ("Baho to‘g‘rimi?" and "Dars to‘g‘rimi?") and said what was wrong with every "Yo‘q".
 *
 * approved.lesson is the lesson the owner wants recommended: the app's own when "Dars to‘g‘rimi?" was Ha, else the lesson
 * they picked. `knownDisagreement` is true when that is not what the app recommends today: the suite then expects the case
 * to FAIL (it.fails) until a rule is fixed and approved, and tells you to clear the flag once it passes.
 */
import fs from "node:fs";
import path from "node:path";

export const FIXTURE_FORMAT = "cefro-golden-v1";

export function isApprovedLabel(label) {
  if (!label) return false;
  if (label.bandOk !== true && label.bandOk !== false) return false;
  if (label.lessonOk !== true && label.lessonOk !== false) return false;
  if (label.bandOk === false && !label.wrongCap) return false;
  if (label.lessonOk === false && !label.lessonStep) return false;
  return true;
}

/** One export part -> a fixture, or null when it is not approved or has no app lesson. */
export function fixtureOf(part) {
  if (!isApprovedLabel(part.label) || !part.app || !part.app.lesson) return null;
  const lesson = part.label.lessonOk ? part.app.lesson : part.label.lessonStep;
  return {
    format: FIXTURE_FORMAT,
    id: part.id,
    part: part.part,
    band: part.band,
    transcript: part.transcript,
    durationMs: part.durationMs,
    prompts: part.prompts,
    storedResult: part.storedResult,
    approved: {
      lesson,
      bandOk: part.label.bandOk,
      wrongCap: part.label.bandOk ? null : part.label.wrongCap,
      note: part.label.note ?? null,
    },
    appAtImport: { lesson: part.app.lesson, caps: part.app.caps, binding: part.app.binding.map((b) => b.kind) },
    knownDisagreement: lesson !== part.app.lesson,
  };
}

export function importExport(data, outDir) {
  if (!data || data.format !== "cefro-review-export-v1" || !Array.isArray(data.parts)) throw new Error("Not a cefro-review-export-v1 file.");
  fs.mkdirSync(outDir, { recursive: true });
  const written = [];
  const skipped = [];
  for (const part of data.parts) {
    const fixture = fixtureOf(part);
    if (!fixture) {
      skipped.push(part.id);
      continue;
    }
    fs.writeFileSync(path.join(outDir, `${fixture.id}.json`), `${JSON.stringify(fixture, null, 2)}\n`);
    written.push(fixture.id);
  }
  return { written, skipped };
}
