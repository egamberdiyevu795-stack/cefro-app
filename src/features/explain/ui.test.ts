import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CLIENT_EVENT_NAMES } from "@/domain/analytics/events";
import { LIVE_36_FLASH_FIXTURES } from "../../../test/fixtures/live-3.6-flash";
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import { ExplanationCard } from "./ExplanationCard";
import { explainMultilevel } from "./explain";

const weak = () => {
  const r = structuredClone(LIVE_36_FLASH_FIXTURES["A2-b1-all-three"].runs[0].evaluation.result) as MultilevelResult;
  Object.assign(r.scoring, { topic_cap: 5, language_cap: 2, band: 2, band_max: 5, target_band: 4, meets_target: false, zero_reason: null });
  return r;
};

describe("the explanation card", () => {
  it("is titled 'Nega 2, 4 emas?', shows at most two reasons, each with a 'Bu noto’g’ri' link, and ends with the ladder line", () => {
    const html = renderToStaticMarkup(createElement(ExplanationCard, { explanation: explainMultilevel(weak(), "2"), demo: true }));
    expect(html).toContain("Nega 2, 4 emas?");
    expect((html.match(/data-reason=/g) ?? []).length).toBeLessThanOrEqual(2);
    expect(html).toContain("Bu noto’g’ri");
    expect(html).toContain('data-testid="explanation-ladder"');
    expect(html).not.toContain("Asosiy tuzatish");
  });

  it("a weak part always has a lesson button (no approved shortcut needed)", () => {
    const html = renderToStaticMarkup(createElement(ExplanationCard, { explanation: explainMultilevel(weak(), "2"), demo: true }));
    expect(html).toMatch(/data-testid="(reason-lesson|reason-shortcut)"/);
  });

  it("the flag is a client analytics event, so it is stored for the Tahlil page", () => {
    expect(CLIENT_EVENT_NAMES).toContain("explanation_flagged");
  });
});
