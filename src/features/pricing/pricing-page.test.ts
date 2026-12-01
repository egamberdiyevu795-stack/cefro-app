import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PRICING_COPY } from "@/content/copy/uz";
import { PRICING } from "@/config/pricing";
import { formatSom, packageViews } from "@/domain/pricing/offer";
import { PricingView } from "./PricingView";

const BEFORE = Date.parse("2026-11-30T12:00:00+05:00");
const AFTER = Date.parse("2027-01-01T00:00:00+05:00");
const nbsp = " ";

function render(options: { now?: number; purchased?: boolean; href?: boolean; pill?: boolean } = {}) {
  const packages = packageViews({ now: options.now ?? BEFORE, purchased: options.purchased ?? false });
  const hrefs = options.href ? Object.fromEntries(packages.map((p) => [p.id, `https://t.me/cefro_bot?start=${p.id}-ab12cd34`])) : null;
  return renderToStaticMarkup(
    createElement(PricingView, { packages, offerPill: options.pill === false ? null : "OFFER PILL", hrefs, initialId: "tezkor" }),
  );
}

describe("the paywall screen", () => {
  it("shows the grey line, title, subtitle and the offer pill, the trial block, then Paketlar: four radios in one group, Tezkor selected", () => {
    const html = render();
    expect(html).toContain(PRICING_COPY.eyebrow);
    expect(html).toContain(PRICING_COPY.title);
    expect(html).toContain(PRICING_COPY.subtitle);
    expect(html).toContain('data-testid="offer-pill"');
    expect(html.match(/type="radio"/g)).toHaveLength(4);
    expect(html.match(/name="package"/g)).toHaveLength(4);
    expect(html.match(/checked=""/g)).toHaveLength(1);
    expect(html).toContain(PRICING_COPY.trialTitle);
    expect(html).toContain(PRICING_COPY.trialOnce);
    expect(html).toContain(PRICING_COPY.packagesTitle);
    // The trial block comes first, the group below it.
    expect(html.indexOf('data-testid="trial-block"')).toBeLessThan(html.indexOf('data-testid="package-group"'));
    expect(html).toContain(`Har bir mock 9${nbsp}900 so’m`);
    expect(html).toContain(`Har bir mock 6${nbsp}990 so’m`);
    expect(html).toMatch(/value="tezkor"[^>]*checked=""|checked=""[^>]*value="tezkor"/);
    expect(html.match(new RegExp(PRICING_COPY.recommended, "g"))).toHaveLength(1);
  });

  it("each row has the mock count, price, price per mock and the later price crossed out with screen-reader text", () => {
    const html = render();
    expect(html).toContain(`39${nbsp}900 so’m`);
    expect(html).toContain(`Har bir mock 7${nbsp}980 so’m`);
    expect(html).toContain(`<s aria-hidden="true" class="text-caption text-fg-muted">50${nbsp}000 so’m</s>`);
    expect(html).toContain(`keyinchalik 50${nbsp}000 so’m`);
    expect(html).toContain(PRICING_COPY.mocksCount(10));
  });

  it("after the offer: no pill, no crossed-out price, no screen-reader later price", () => {
    const html = render({ now: AFTER, pill: false });
    expect(html).not.toContain('data-testid="offer-pill"');
    expect(html).not.toContain("<s ");
    expect(html).not.toContain("keyinchalik");
    expect(html).toContain(`50${nbsp}000 so’m`);
  });

  it("without the trial block after a first purchase", () => {
    const html = render({ purchased: true });
    expect(html).not.toContain('data-testid="package-sinov"');
    expect(html).not.toContain('data-testid="trial-block"');
    expect(html).not.toContain(PRICING_COPY.trialTitle);
    expect(html.match(/type="radio"/g)).toHaveLength(3);
  });

  it("has the Har bir mockda list, the result carousel, and the collapsed comparison", () => {
    const html = render();
    expect(html).toContain(PRICING_COPY.eachMockTitle);
    for (const item of PRICING_COPY.eachMockItems) expect(html).toContain(item);
    expect(html).toContain(PRICING_COPY.resultTitle);
    expect(html).toContain('data-testid="result-carousel"');
    expect(html).toContain(PRICING_COPY.resultCaption);
    expect(html).not.toContain("[Ism");
    expect(html).not.toMatch(/\[Haqiqiy natija/);
    expect(html).toContain(PRICING_COPY.compareTitle);
    expect(html).toMatch(/<details[^>]*data-testid="compare"[^>]*>/);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html).toContain("<table");
  });

  it("shows the three example result screens lazily, in swipe order, with one grey dot each and no autoplay", () => {
    const html = render();
    const srcs = [...html.matchAll(/<img [^>]*src="([^"]+)"/g)].map((m) => m[1]);
    expect(srcs).toEqual(["/paywall/result-overview.webp", "/paywall/result-part2.webp", "/paywall/result-skills.webp"]);
    expect(html.match(/<img [^>]*loading="lazy"/g)).toHaveLength(3);
    expect(html).toMatch(/snap-x snap-mandatory/);
    expect(html.match(/aria-label="\d-rasm"/g)).toHaveLength(3);
    expect(html.match(/aria-current="true"/g)).toHaveLength(1);
    for (const file of ["result-overview", "result-part2", "result-skills"]) expect(statSync(`public/paywall/${file}.webp`).size).toBeGreaterThan(0);
  });

  it("has exactly one black button: a link to the bot when configured", () => {
    const html = render({ href: true });
    expect(html.match(/bg-primary text-on-primary/g)).toHaveLength(1);
    expect(html).toContain('href="https://t.me/cefro_bot?start=tezkor-ab12cd34"');
    expect(html).toContain(PRICING_COPY.buy);
    expect(html).not.toContain("buy-note");
  });

  it("with no bot: the one button is disabled with a grey note and there is no link out", () => {
    const html = render({ href: false });
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-testid="buy-button"|<button[^>]*data-testid="buy-button"[^>]*disabled=""/);
    expect(html).toContain(PRICING_COPY.buyUnavailable);
    expect(html).not.toContain("t.me");
    expect(html).not.toMatch(/<a [^>]*href="https?:/);
    expect(html.match(/bg-primary text-on-primary/g)).toHaveLength(1);
  });

  it("stays on the design-system tokens and makes none of the banned claims", () => {
    const html = render({ href: true });
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|text-(red|green|blue|amber)|bg-(red|green|blue|amber)|\[#/i);
    expect(html).not.toMatch(/%/);
    expect(html).not.toMatch(/chegirma|eng ko|eng foydali|most chosen|countdown|ta joy/i);
    expect(html).not.toMatch(/text-\[\d+px\]/);
  });

  it("fills the comparison table: cheapest per-mock price from the config, offline 50 000, no blanks left", () => {
    const html = render();
    expect(html).not.toContain("to’ldiriladi");
    expect(html).not.toMatch(/\{(cefro|offline)Price\}/);
    const cheapest = Math.min(...packageViews({ now: BEFORE, purchased: false }).filter((p) => p.group === "package").map((p) => p.perMock));
    expect(html).toContain(`${formatSom(cheapest)} so’mdan`);
    expect(html).toContain(`${formatSom(PRICING.offlineMockPrice)} so’m`);
    expect(html).toContain("2–3 daqiqada");
  });

  it("writes no price or package name outside src/config/pricing.ts", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) files.push(path);
      }
    };
    for (const dir of ["src/app/pricing", "src/features/pricing", "src/content/copy", "src/domain/pricing", "src/server/pricing"]) walk(dir);
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/\b(4_?900|39_?900|69_?900|10_?000|50_?000|90_?000)\b/);
      expect(text, file).not.toMatch(/\b(Sinov|Tezkor|Jiddiy)\b/);
    }
  });
});
