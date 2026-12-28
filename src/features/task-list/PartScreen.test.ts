import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PartOffer } from "@/domain/part-offer";
import { PartScreen } from "./PartScreen";

const render = (offer: PartOffer | undefined, mocksLeft: number | "unlimited" = 0) =>
  renderToStaticMarkup(
    createElement(PartScreen, {
      p: { part: "3", name: "Fikr bildirish", level: "C1", note: "n", timing: "t", status: "open", random: { href: "/practice/random/3", title: "Tasodifiy mavzu", detail: "" }, tasks: [{ id: "a", title: "Zoos", href: "/practice/part3/a" }], offer },
      pricingHref: "/pricing?sabab=balans",
      lessonsHref: "/learn/part-3",
      mockHref: "/practice/mock",
      mocksLeft,
    }),
  );
const black = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*bg-primary|<a [^>]*bg-primary[^>]*href="([^"]+)"/g)].map((m) => m[1] ?? m[2]);

describe("a part's screen: one black button, for what this student can do today", () => {
  it("free or open: a random topic", () => {
    expect(black(render({ kind: "free", left: 1, perDay: 1 }))).toEqual(["/practice/random/3"]);
    expect(black(render(undefined))).toEqual(["/practice/random/3"]);
  });
  it("paid: says so, the prices are the black button, the part's lessons the grey one; never the mock", () => {
    for (const mocks of [0, 1, "unlimited"] as const) {
      const html = render({ kind: "paid" }, mocks);
      expect(black(html)).toEqual(["/pricing?sabab=balans"]);
      const partCard = html.split('data-testid="part-card"')[1].split("</section>")[0];
      expect(partCard).toContain("Part 3 uchun AI tekshiruv pullik");
      expect(partCard).toContain('href="/learn/part-3"');
      expect(partCard).not.toMatch(/mock/i);
    }
  });
  it("a mock the student has is a grey recommendation in its own card; without one there is no second price card", () => {
    expect(render({ kind: "paid" }, 1)).toContain('href="/practice/mock"');
    expect(render({ kind: "paid" }, 0)).not.toContain("mock-advice");
    expect(render({ kind: "free", left: 1, perDay: 1 }, 1)).not.toContain("mock-advice");
  });
  it("today's try used: when it comes back, the prices, the lessons", () => {
    const html = render({ kind: "used", perDay: 1 });
    expect(black(html)).toEqual(["/pricing?sabab=balans"]);
    expect(html).toContain('href="/learn/part-3"');
    expect(html).toContain("Ertaga yana 1 ta");
    expect(html).not.toContain("pullik");
  });
});
