import fs from "node:fs";
import { it } from "vitest";
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import { explainMultilevel } from "@/features/explain/explain";
import { teacherReportOf } from "@/features/explain/teacher-report";
import { TEACHER_REPORT_COPY } from "@/features/explain/teacher-report-copy";
import { LIVE_36_FLASH_FIXTURES } from "../fixtures/live-3.6-flash";

/*
 * Teacher report samples for Umid's review (task C): what the card shows for each saved Part 2 answer in the fixtures, as
 * text. `npx vitest run -c vitest.review.config.mts test/review/teacher-report-samples.review.ts` writes
 * teacher-report-samples.md. Read only; never part of `npm test`.
 */
it("writes the samples", () => {
  const out: string[] = ["# Teacher report samples (Part 2, saved answers)", ""];
  for (const [name, fixture] of Object.entries(LIVE_36_FLASH_FIXTURES)) {
    const result = fixture.runs[0].evaluation.result as MultilevelResult;
    const e = explainMultilevel(result, "2");
    const r = teacherReportOf(e);
    out.push(`## ${name} · band ${result.scoring.band}/5`, "");
    if (!r) {
      out.push("_No card: nothing to fix._", "");
      continue;
    }
    if (r.taskDone) out.push("_(task done line shown)_");
    out.push(`**${TEACHER_REPORT_COPY.mainTitle}:** ${r.main.problem}`);
    if (r.main.quote) out.push(`> “${r.main.quote}”`);
    if (r.main.action) out.push(`➜ ${r.main.action}`);
    out.push(`[${TEACHER_REPORT_COPY.better}]: ${r.main.better ?? "—"}`, `Lesson button: ${r.main.lesson.title} → ${r.main.lessonHref}`);
    for (const o of r.others) out.push(`- (collapsed) ${o.problem} → ${o.lesson.title}`);
    out.push("");
  }
  fs.writeFileSync("teacher-report-samples.md", out.join("\n"));
});
