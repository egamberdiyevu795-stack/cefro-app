/*
 * Turns the approved labels of a "Claude uchun eksport" file into golden fixtures (evals/golden/<id>.json).
 * Plain JS on purpose: `npm run golden:import <file>` needs no build.
 *
 * PRIVACY: the repo is public, so a fixture holds NO student text: no transcript, no evidence quote, no model answer, no
 * note, no task prompt. It keeps only what the lesson choice needs: the part's scoring (caps, band, statuses of the
 * binding rules), the question or point statuses, the prompt-dependence level, the names and types of REPEATED error
 * patterns, the shortcuts that fired and the approved lesson. `findLongStrings` is the guard: the golden test fails
 * when a fixture holds a string longer than MAX_STRING outside the known keys (none today).
 *
 * A case is APPROVED when the owner answered both questions ("Baho to‘g‘rimi?" and "Dars to‘g‘rimi?") and said what was
 * wrong with every "Yo‘q". approved.lesson is the lesson the owner wants: the app's own when "Dars to‘g‘rimi?" was Ha, else
 * the one they picked. `knownDisagreement` is true when that is not what the app recommends today: the suite then expects
 * the case to FAIL (it.fails) until a rule is fixed and approved, and tells you to clear the flag once it passes.
 */
import fs from "node:fs";
import path from "node:path";

export const FIXTURE_FORMAT = "cefro-golden-v2";
export const MAX_STRING = 60;
/** Keys that may hold a longer string. None: nothing in a fixture is free text. */
/** @type {Set<string>} */
export const LONG_STRING_KEYS = new Set();

export function isApprovedLabel(label) {
  if (!label) return false;
  if (label.bandOk !== true && label.bandOk !== false) return false;
  if (label.lessonOk !== true && label.lessonOk !== false) return false;
  if (label.bandOk === false && !label.wrongCap) return false;
  if (label.lessonOk === false && !label.lessonStep) return false;
  return true;
}

/** The ids and language weaknesses the quick-wins call stored (closed lists: codes, not student text). */
function storedCodes(app) {
  const stored = app?.storedQuickWins;
  return {
    quickWins: Array.isArray(stored?.quickWins) ? stored.quickWins.map((q) => q.id).filter((id) => typeof id === "string" && id.length <= MAX_STRING) : [],
    weaknesses: Array.isArray(stored?.weaknesses) ? stored.weaknesses.filter((w) => typeof w === "string" && w.length <= MAX_STRING) : [],
  };
}

/** Every string longer than MAX_STRING in a value, outside LONG_STRING_KEYS: "path.to.key". */
export function findLongStrings(value, allowedKeys = LONG_STRING_KEYS, here = "$") {
  const found = [];
  if (typeof value === "string") {
    const key = here.split(".").pop();
    if (value.length > MAX_STRING && !allowedKeys.has(key)) found.push(here);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => found.push(...findLongStrings(v, allowedKeys, `${here}[${i}]`)));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) found.push(...findLongStrings(v, allowedKeys, `${here}.${k}`));
  }
  return found;
}

const short = (v) => (typeof v === "string" && v.length <= MAX_STRING ? v : null);

/** What the lesson choice needs from a stored result, and nothing else. */
export function factsOf(stored, app = null) {
  if (!stored || typeof stored !== "object" || !stored.scoring || !stored.assessment) return null;
  const a = stored.assessment;
  const scoring = JSON.parse(JSON.stringify(stored.scoring));
  const errors = Array.isArray(a.errors) ? a.errors : [];
  const patterns = Array.isArray(a.error_patterns) ? a.error_patterns : [];
  const errorPatterns = [];
  for (const p of patterns) {
    const name = short(p.name);
    if (!name) continue;
    for (const type of new Set(errors.filter((e) => e.pattern === p.name).map((e) => e.type))) {
      const count = errors.filter((e) => e.pattern === p.name && e.type === type).length;
      if (count >= 2 && short(type)) errorPatterns.push({ name, type, count });
    }
  }
  if (stored.kind === "multilevel_q8" || Array.isArray(a.points)) {
    return {
      kind: "q8",
      ...storedCodes(app),
      scoring,
      points: (a.points ?? []).map((p) => ({ id: p.id, status: p.status, rebutted: Boolean(p.rebutted) })),
      dependence: a.prompt_dependence?.level ?? null,
      errorPatterns,
    };
  }
  return { kind: "multilevel", ...storedCodes(app), scoring, questions: (a.questions ?? []).map((q) => ({ id: q.id, status: q.status })), errorPatterns };
}

/** One export part -> a fixture, or null when it is not approved or has no app lesson. */
export function fixtureOf(part) {
  // The lesson of a golden case is the rule's lesson for a student who finished the course: a fixture keeps no progress.
  const appLesson = part.app?.lessonIfFinished ?? part.app?.lesson;
  if (!isApprovedLabel(part.label) || !part.app || !appLesson) return null;
  const facts = factsOf(part.storedResult, part.app);
  if (!facts) return null;
  const lesson = part.label.lessonOk ? appLesson : part.label.lessonStep;
  return {
    format: FIXTURE_FORMAT,
    id: part.id,
    part: part.part,
    facts,
    shortcuts: [...(part.app.shortcuts ?? [])],
    approved: {
      lesson,
      bandOk: part.label.bandOk,
      wrongCap: part.label.bandOk ? null : part.label.wrongCap,
    },
    appAtImport: { lesson: appLesson, binding: part.app.binding.map((b) => b.kind) },
    knownDisagreement: lesson !== appLesson,
  };
}

export function importExport(data, outDir) {
  if (!data || data.format !== "cefro-review-export-v1" || !Array.isArray(data.parts)) throw new Error("Not a cefro-review-export-v1 file.");
  fs.mkdirSync(outDir, { recursive: true });
  const written = [];
  const skipped = [];
  for (const part of data.parts) {
    const fixture = fixtureOf(part);
    const long = fixture ? findLongStrings(fixture) : [];
    if (!fixture || long.length > 0) {
      skipped.push(part.id);
      continue;
    }
    fs.writeFileSync(path.join(outDir, `${fixture.id}.json`), `${JSON.stringify(fixture, null, 2)}\n`);
    written.push(fixture.id);
  }
  return { written, skipped };
}
