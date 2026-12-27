import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ExamDateState } from "@/domain/exam-date";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }) }));

const { ExamDate } = await import("./ExamDate");
const { ExamParts } = await import("./ExamParts");
const { HomeMockCard } = await import("./HomeMockCard");
const { BiggestFixPreviewCard, FindYourLevelCard, ProgressPreviewCard, PREVIEW_PLACEHOLDER, PREVIEW_UNLOCK } = await import("./sections");

const BLACK = /class="[^"]*\bbg-primary text-on-primary\b/g;
const blacks = (markup: string) => (markup.match(BLACK) ?? []).length;
const TOO_SMALL = /text-\[(\d|10)(\.\d+)?px\]|text-xs\b/;
const html = (el: React.ReactElement) => renderToStaticMarkup(el);
/** The class list of the element whose text is exactly `text`. */
const classOf = (markup: string, text: string) => new RegExp(`class="([^"]*)"[^>]*>${text}<`).exec(markup)?.[1] ?? "";

const exam = (state: ExamDateState) => html(createElement(ExamDate, { state, today: "2026-11-07", max: "2028-11-06", variant: "card" }));

describe("exam date", () => {
  it("after Skip or Sanani o’chirish: a small secondary 'Imtihon sanasini qo’shish' where the countdown would be (not black)", () => {
    const markup = exam({ kind: "skipped" });
    expect(markup).toContain("Imtihoningiz");
    expect(markup).toContain("Kiritilmagan");
    expect(markup).toContain("Imtihon sanasini qo’shish");
    expect(classOf(markup, "Imtihon sanasini qo’shish")).toContain("min-h-11");
    expect(classOf(markup, "Imtihon sanasini qo’shish")).not.toContain("bg-primary");
    expect(markup).not.toContain('type="date"'); // the picker opens on tap
  });

  it("countdown: Edit has a 44 px tap area, like Save and Cancel", () => {
    const markup = exam({ kind: "countdown", date: "2026-11-30", days: 23, label: "23 kun qoldi" });
    expect(markup).toContain("23 kun qoldi");
    expect(classOf(markup, "O’zgartirish")).toContain("min-h-11");
  });

  it("the question: Save, and Skip with a 44 px tap area; no Sanani o’chirish when there is nothing to remove", () => {
    for (const state of [{ kind: "ask" }, { kind: "ask_again", passed: "2026-11-01" }] as ExamDateState[]) {
      const markup = exam(state);
      expect(markup).toContain('type="date"');
      expect(classOf(markup, "O’tkazib yuborish")).toContain("min-h-11");
      expect(markup).not.toContain("Sanani o’chirish");
      expect(blacks(markup)).toBe(0);
      expect(markup).not.toMatch(TOO_SMALL);
    }
    expect(exam({ kind: "ask_again", passed: "2026-11-01" })).toContain("Keyingi imtihoningiz qachon?");
  });
});

describe("exam date before the page is ready (server HTML, before hydration)", () => {
  it("every control is disabled, so nothing picked or tapped then can be lost", () => {
    const states: ExamDateState[] = [
      { kind: "ask" },
      { kind: "ask_again", passed: "2026-11-01" },
      { kind: "countdown", date: "2026-11-30", days: 23, label: "23 kun qoldi" },
      { kind: "skipped" },
    ];
    for (const state of states) {
      const markup = exam(state);
      const controls = markup.match(/<(input|button)\b[^>]*>/g) ?? [];
      expect(controls.length).toBeGreaterThan(0);
      for (const control of controls) expect(control).toMatch(/\bdisabled=""/);
    }
  });
});

describe("the full mock on Home", () => {
  it("mocks left: how many, and the button opens the mock; grey while a lesson leads", () => {
    const markup = html(createElement(HomeMockCard, { left: 2 }));
    expect(markup).toContain("Qolgan mocklar: 2 ta");
    expect(markup).toContain('href="/practice/mock"');
    expect(blacks(markup)).toBe(0);
    expect(blacks(html(createElement(HomeMockCard, { left: 2, primary: true })))).toBe(1);
  });
  it("the one free mock says it is a one-time gift and what the next one costs (27 Dec)", () => {
    const markup = html(createElement(HomeMockCard, { left: 1, free: true }));
    expect(markup).toContain("faqat bir marta");
    expect(markup).toContain("5 000 so‘m");
    expect(markup).not.toContain("Qolgan mocklar");
    expect(html(createElement(HomeMockCard, { left: 1 }))).not.toContain("faqat bir marta");
  });
  it("none left: the price, and the button opens the prices, not a lock", () => {
    const markup = html(createElement(HomeMockCard, { left: 0 }));
    expect(markup).toContain("5 000 so‘m");
    expect(markup).toContain('href="/pricing?sabab=mock"');
    expect(markup).not.toContain('href="/practice/mock"');
  });
});

describe("welcome card", () => {
  it("first visit: 'Birinchi mashqingizni boshlang'; with attempts not scored yet: 'Mashqni boshlash', still one black button", () => {
    const first = html(createElement(FindYourLevelCard, { exam: null }));
    expect(first).toContain("Birinchi mashqingizni boshlang");
    expect(first).toContain("CEFRO’ga xush kelibsiz");
    const back = html(createElement(FindYourLevelCard, { exam: null, hasAttempts: true }));
    expect(back).toContain(">Mashqni boshlash<");
    expect(back).not.toContain("first practice");
    expect(back).toContain("Xush kelibsiz");
    expect(blacks(first)).toBe(1);
    expect(blacks(back)).toBe(1);
  });
});

describe("exam part tiles", () => {
  it("a part with no task says Tez kunda and has no link; Part 2 keeps its link", () => {
    const markup = html(
      createElement(ExamParts, {
        parts: [
          { part: "Part 1.1", name: "Shaxsiy savollar", band: null, bandLabel: null, href: null },
          { part: "Part 2", name: "Uzun javob", band: null, bandLabel: null, href: "/practice#part-2" },
          { part: "Part 3", name: "Fikr bildirish", band: null, bandLabel: null, href: null },
        ],
      }),
    );
    const tiles = markup.split('data-testid="part-tile"').slice(1);
    expect(tiles).toHaveLength(3);
    for (const i of [0, 2]) {
      expect(tiles[i]).toContain("Tez kunda");
      expect(tiles[i]).not.toContain("<a ");
      expect(tiles[i]).not.toContain("Boshlash");
    }
    expect(tiles[1]).toContain('href="/practice#part-2"');
    expect(tiles[1].match(/<a /g)).toHaveLength(1); // one card, one job
    expect(markup).not.toMatch(TOO_SMALL);
    expect(blacks(markup)).toBe(0);
  });

  it("a paid part says so and still opens its own practice, never the lessons", () => {
    const markup = html(createElement(ExamParts, { parts: [{ part: "Part 1.1", name: "Shaxsiy savollar", band: null, bandLabel: null, href: "/practice#part-1-1", offer: { kind: "paid" } }] }));
    expect(markup).toContain("AI tekshiruv pullik");
    expect(markup.match(/<a /g)).toHaveLength(1);
    expect(markup).toContain('href="/practice#part-1-1"');
  });
});

describe("empty Speaking rivoji (no scored answer yet)", () => {
  const stats = [
    { label: "Bu oydagi urinishlar", value: "0" },
    { label: "Mashq qilingan qismlar", value: "4 tadan 0" },
    { label: "Bu oydagi mashq vaqti", value: "0 daqiqa" },
  ];
  const markup = html(createElement(ProgressPreviewCard, { preview: { targetLabel: "B2", stats } }));

  it("shows the card and the radar's skill names, with no level, no shape and nothing that reads as a result", () => {
    expect(markup).toContain("Speaking rivoji");
    expect(markup).toContain("· maqsad B2");
    expect(markup).toContain(PREVIEW_UNLOCK);
    expect(markup).toContain(PREVIEW_PLACEHOLDER);
    for (const skill of ["Grammar", "Vocabulary", "Fluency", "Cohesion"]) expect(markup).toContain(skill);
    expect(markup).not.toContain("Pronunciation"); // not scored yet, so the empty radar does not promise it
    for (const s of stats) expect(markup).toContain(s.value);
    expect(markup).not.toContain('data-testid="current-level"');
    expect(markup).not.toContain("<polygon points=\"\" ");
    expect(markup).not.toMatch(/url\(#[^)]*\)"[^>]*stroke="var\(--color-accent\)"/); // no filled skill shape
    expect(markup).not.toContain(">Baholanmadi<");
  });

  it("has no black button (the page's one black button stays 'Birinchi mashqingizni boshlang') and no text under 11 px", () => {
    expect(blacks(markup)).toBe(0);
    expect(markup).not.toMatch(TOO_SMALL);
  });
});

describe("empty Asosiy tuzatish (no scored answer yet)", () => {
  const markup = html(createElement(BiggestFixPreviewCard, {}));
  it("says what will appear, with no quote from an answer, no black button and no text under 11 px", () => {
    expect(markup).toContain("Asosiy tuzatish");
    expect(markup).toContain("Birinchi javobingizdan keyin");
    expect(markup).not.toContain("Qayta urinishni boshlash");
    expect(blacks(markup)).toBe(0);
    expect(markup).not.toMatch(TOO_SMALL);
  });
});
