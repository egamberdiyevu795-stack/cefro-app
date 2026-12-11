import path from "node:path";
import postcss from "postcss";
import { describe, expect, it } from "vitest";
import config from "../postcss.config.mjs";

// A phone browser without CSS cascade layers (Chrome / Android WebView before 99) drops every @layer block, and Tailwind v4
// puts all its rules in layers, so a student saw the site with no design at all (11 Dec 2026). postcss.config.mjs runs a
// plugin after Tailwind that removes the layers; this checks the real pipeline still leaves none in the output.
describe("CSS for older phone browsers", () => {
  it("has no @layer blocks after the PostCSS pipeline", async () => {
    const plugins = await Promise.all(
      Object.entries(config.plugins).map(async ([name, options]) => (await import(name)).default(options)),
    );
    const from = path.join(process.cwd(), "src/app/old-browser-check.css");
    const input = `@import "tailwindcss" source(none);\n@source inline("flex p-4 bg-black text-white rounded-full");\nbody { color: red; }`;
    const { css } = await postcss(plugins).process(input, { from });
    expect(css).toContain("padding");
    expect(css).toContain("border-radius");
    expect(css).not.toMatch(/@layer/);
  }, 30_000);
});
