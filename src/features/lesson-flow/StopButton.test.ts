import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/* Every "To’xtatish" of a take in a lesson is the StopButton, which answers the tap at once (26 Dec). */
describe("To’xtatish in lessons", () => {
  it("no lesson screen draws its own stop button", () => {
    for (const file of readdirSync(__dirname).filter((f) => f.endsWith(".tsx") && f !== "StopButton.tsx")) {
      expect(readFileSync(path.join(__dirname, file), "utf8"), file).not.toMatch(/icon="stop"/);
    }
  });
});
