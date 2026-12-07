import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { importExport } from "./lib/golden-import.mjs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: npm run golden:import <export.json>");
  process.exit(1);
}
const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "evals", "golden");
const { written, skipped } = importExport(JSON.parse(fs.readFileSync(file, "utf8")), outDir);
console.log(`${written.length} approved case(s) written to evals/golden/, ${skipped.length} skipped (not approved).`);
for (const id of written) console.log(`  + ${id}`);
