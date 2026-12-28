import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { COST_COPY, CREDITS_COPY, PRICING_COPY } from "@/content/copy/uz";
import { LESSONS_FREE, MOCK_PACKS, PLAN } from "@/config/pricing";
import { RECORDING_LOCKED_MESSAGE } from "@/domain/consent";
import { PricingView, type PricingReason, type PricingStatus } from "./PricingView";

const nbsp = " ";
const LINK = "https://t.me/Cefrobot?start=oylik-ab12cd34";

function render(options: { reason?: PricingReason | null; status?: PricingStatus; href?: string | null; signUp?: boolean; sellPlan?: boolean } = {}) {
  return renderToStaticMarkup(
    createElement(PricingView, {
      plan: PLAN,
      sellPlan: options.sellPlan ?? true,
      mockPacks: MOCK_PACKS,
      mockHrefs: MOCK_PACKS.map((p) => (options.href === null ? null : `https://t.me/Cefrobot?start=${p.id}-ab12cd34`)),
      reason: options.reason ?? null,
      source: "direct",
      status: options.status ?? null,
      href: options.href === undefined ? LINK : options.href,
      signUpHref: options.signUp ? "/register?next=%2Fpricing" : null,
    }),
  );
}

describe("one mock on its own (owner, 14 Dec)", () => {
  it("is offered for 5 000 so‘m with what it gives, under the plan, with a quiet button", () => {
    const html = render();
    expect(html).toContain(PRICING_COPY.mockName);
    expect(html).toContain(`5${nbsp}000 so‘m`);
    for (const item of PRICING_COPY.mockBenefits) expect(html).toContain(item);
    // The founder's own result is a small fact under the card, never a promise in the list (owner, 14 Dec).
    expect(html).toContain(PRICING_COPY.mockFounderNote);
    expect(PRICING_COPY.mockBenefits.join(" ")).not.toContain("62");
    expect(html).toContain("start=mock1-ab12cd34");
    expect(html.match(/bg-primary text-on-primary/g)).toHaveLength(1);
    expect(html.indexOf('data-testid="plan"')).toBeLessThan(html.indexOf('data-testid="mock-pack"'));
  });

  it("out of mocks: the single mock gets the one black button", () => {
    const html = render({ reason: "mock" });
    expect(html.indexOf('data-testid="mock-pack"')).toBeLessThan(html.indexOf('data-testid="plan"'));
    expect(html.match(/bg-primary text-on-primary/g)).toHaveLength(1);
    const black = /<a[^>]*bg-primary text-on-primary[^>]*>/.exec(html)?.[0] ?? "";
    expect(black).toContain("start=mock1-ab12cd34");
  });
});

describe("while every lesson is free (LESSONS_FREE)", () => {
  it("the plan sells AI checks and mocks, never the free lessons, and says that unused checks end (owner, 27 Dec)", () => {
    expect(LESSONS_FREE).toBe(true);
    const html = render({ reason: "balans" });
    expect(html).toContain("10 ta AI tekshiruv");
    expect(html).toContain("2 ta to‘liq mock");
    expect(html).toContain(PRICING_COPY.planEnds(30));
    expect(html).not.toMatch(/darslar (30 kun|ochilmaydi)/i);
    // The page behind "Narxlar" on a locked part names the same price.
    expect(RECORDING_LOCKED_MESSAGE.practice_limit).toMatch(/10 ta AI tekshiruv.*19 000 so‘m/);
    expect([COST_COPY.waitHint, CREDITS_COPY.seePrices].join(" ")).not.toMatch(/obuna/i);
  });

  it("with the plan off, sells only the mock and never asks for the plan", () => {
    for (const reason of [null, "darslar", "mock", "balans"] as const) {
      const html = render({ sellPlan: false, reason });
      expect(html).toContain('data-testid="mock-pack"');
      expect(html).not.toContain('data-testid="plan"');
      expect(html).not.toMatch(/obuna/i);
      expect(html.match(/bg-primary text-on-primary/g)).toHaveLength(1);
    }
  });
});

describe("the plan screen", () => {
  it("shows the one plan: title, 19 000 so‘m for 30 days, and what it includes", () => {
    const html = render();
    expect(html).toContain(PRICING_COPY.title);
    expect(html).toContain(`19${nbsp}000 so‘m`);
    expect(html).toContain("/ 30 kun");
    for (const item of PRICING_COPY.includes(PLAN)) expect(html).toContain(item);
    expect(html).toContain("2 ta to‘liq mock");
    expect(html).not.toContain('type="radio"');
  });

  it("says why the student is here: the 10 free days ended, no mock left, or no answer left", () => {
    for (const reason of ["darslar", "mock", "balans"] as const) {
      const html = render({ reason });
      expect(html).toContain(`data-reason="${reason}"`);
      expect(html).toContain(PRICING_COPY.reasons[reason].title);
    }
    expect(render({ reason: "darslar" })).toContain("Bepul kirish tugadi");
    expect(render()).not.toContain("pricing-reason");
  });

  it("shows the free days left or the plan's end date", () => {
    expect(render({ status: { kind: "trial", daysLeft: 7 } })).toContain("Bepul kirish: yana 7 kun");
    expect(render({ status: { kind: "plan", until: { day: 10, month: 1 } } })).toContain("Obunangiz 10-yanvargacha faol");
  });

  it("explains the three steps of buying through the bot", () => {
    const html = render();
    expect(html).toContain(PRICING_COPY.stepsTitle);
    for (const step of PRICING_COPY.steps) expect(html).toContain(step);
  });

  it("has exactly one black button: the bot link with the plan and the user code", () => {
    const html = render();
    expect(html.match(/bg-primary text-on-primary/g)).toHaveLength(1);
    expect(html).toContain(`href="${LINK}"`);
    expect(html).toContain(PRICING_COPY.buy);
  });

  it("not signed in: the one black button is sign-up, with no bot link", () => {
    const html = render({ signUp: true });
    expect(html.match(/bg-primary text-on-primary/g)).toHaveLength(1);
    expect(html).toContain(PRICING_COPY.signUp);
    expect(html).toContain(PRICING_COPY.signUpNote);
    expect(html).not.toContain("t.me");
  });

  it("with no bot: the one button is disabled with a grey note and there is no link out", () => {
    const html = render({ href: null });
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-testid="buy-button"|<button[^>]*data-testid="buy-button"[^>]*disabled=""/);
    expect(html).toContain(PRICING_COPY.buyUnavailable);
    expect(html).not.toMatch(/<a [^>]*href="https?:/);
  });

  it("shows the three example result screens lazily, with one grey dot each", () => {
    const html = render();
    const srcs = [...html.matchAll(/<img [^>]*src="([^"]+)"/g)].map((m) => m[1]);
    expect(srcs).toEqual(["/paywall/result-overview.webp", "/paywall/result-part2.webp", "/paywall/result-skills.webp"]);
    expect(html.match(/<img [^>]*loading="lazy"/g)).toHaveLength(3);
    for (const file of ["result-overview", "result-part2", "result-skills"]) expect(statSync(`public/paywall/${file}.webp`).size).toBeGreaterThan(0);
  });

  it("stays on the design-system tokens and makes none of the banned claims", () => {
    const html = render({ reason: "darslar", status: { kind: "trial", daysLeft: 3 } });
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|text-(red|green|blue|amber)|bg-(red|green|blue|amber)|\[#/i);
    expect(html).not.toMatch(/%/);
    expect(html).not.toMatch(/chegirma|eng ko|eng foydali|most chosen|countdown|ta joy/i);
    expect(html).not.toMatch(/text-\[\d+px\]/);
  });

  it("writes no price outside src/config/pricing.ts, and none of the old packages", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) files.push(path);
      }
    };
    for (const dir of ["src/app/pricing", "src/features/pricing", "src/content/copy", "src/domain/pricing", "src/server/pricing", "src/server/telegram"]) walk(dir);
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/\b(19_?000|4_?900|9_?900|39_?900|69_?900)\b/);
      expect(text, file).not.toMatch(/\b(Sinov|Tezkor|Jiddiy)\b/);
    }
  });
});

describe("how many mocks (owner, 15 Dec)", () => {
  it("starts at 1 with − off and + on; 1 to 5 mocks are products of 5 000 so‘m each", () => {
    const html = render();
    expect(html).toMatch(/data-testid="mock-count-value"><span[^>]*><span class="sr-only">1<\/span>/);
    expect(html).toMatch(/disabled=""[^>]*data-testid="mock-count-less"/);
    expect(html).toContain(PRICING_COPY.mockBuy(1));
    expect(MOCK_PACKS.map((p) => [p.id, p.price, p.mocks])).toEqual([
      ["mock1", 5000, 1],
      ["mock2", 10000, 2],
      ["mock3", 15000, 3],
      ["mock4", 20000, 4],
      ["mock5", 25000, 5],
    ]);
    // From 4 mocks the plan is cheaper: the card says so.
    expect(MOCK_PACKS[3].price).toBeGreaterThanOrEqual(PLAN.price);
    expect(MOCK_PACKS[2].price).toBeLessThan(PLAN.price);
  });
});
