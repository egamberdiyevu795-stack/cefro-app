import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PartScoreLine } from "./PartScoreLine";

describe("PartScoreLine", () => {
  it("3 / 5 in Part 1.1: the parts' marks, +1 ≈ +3, and folded 47 / 75 (B1)", () => {
    const html = renderToStaticMarkup(<PartScoreLine partLabel="Part 1.1" band={3} />);
    expect(html).toContain("Part 3 – 6");
    expect(html).toContain("+1 ball ≈ 75 lik shkalada +3 ball");
    expect(html).toContain("<details");
    expect(html).toContain("taxminan 47 / 75 (B1)");
  });
  it("the top mark says so; no per-part /75 anywhere", () => {
    const html = renderToStaticMarkup(<PartScoreLine partLabel="Part 3" band={6} />);
    expect(html).toContain("eng yuqori ball");
    expect(html).not.toMatch(/Part 3[^<]*\/ 75/);
  });
  it("renders nothing for a label or band it cannot read", () => {
    expect(renderToStaticMarkup(<PartScoreLine partLabel="Part 9" band={3} />)).toBe("");
    expect(renderToStaticMarkup(<PartScoreLine partLabel="Part 1.1" band={7} />)).toBe("");
  });
});
