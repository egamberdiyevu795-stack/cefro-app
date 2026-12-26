import { expect, test, type Page } from "@playwright/test";
import { shortPartIntros } from "./short-intro";

/*
 * Part 3 in mock mode (Part 3 is not live), at 390 px: topic list → brief → preparation, where the student ticks two
 * points per side → recording → Scoring… → result (band 4, the rebuttal goal) → Shu maqsad bilan qayta urinish → the retry
 * result (band 5, "Maqsadga erishildi"). No API call, every page a ?mock=1 address, one black button at most per screen, no
 * text under 11 px, every text at WCAG AA contrast, no horizontal scroll. Without ?mock=1 the pages are a 404, and
 * the dashboard and home page keep "Tez kunda" for Part 3. Also runs on a Preview-like production build.
 */

const BLACK = ":is(a, button).bg-primary.text-on-primary";
const CARS = "c1-part3-cars-in-city-centres";

test.use({ viewport: { width: 390, height: 844 } });

function watch(page: Page) {
  const apiCalls: string[] = [];
  const realPages: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/")) apiCalls.push(url.pathname);
    const headers = request.headers();
    const prefetch = "next-router-prefetch" in headers || "next-router-segment-prefetch" in headers;
    const isPage = request.isNavigationRequest() || (headers["rsc"] === "1" && !prefetch);
    if (isPage && url.searchParams.get("mock") !== "1") realPages.push(`${url.pathname}${url.search}`);
  });
  return { apiCalls, realPages };
}

async function audit(page: Page, blacks: number) {
  await expect(page.locator("main").locator(BLACK)).toHaveCount(blacks);
  await expect(page.locator(BLACK)).toHaveCount(blacks);
  // The footer first shows its plain links and swaps in the mock ones once the query is read (SiteFooter's Suspense fallback).
  await expect(page.locator("footer a[href='/pricing?manba=footer']")).toHaveCount(0);
  const hrefs = await page.locator("a[href^='/']").evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
  for (const href of hrefs) expect(new URL(href, "http://x").searchParams.get("mock"), href).toBe("1");
  const report = await page.evaluate(() => {
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const background = (el: Element | null): number[] => {
      for (; el; el = el.parentElement) {
        const c = rgb(getComputedStyle(el).backgroundColor);
        if (c.length === 3 || (c.length === 4 && c[3] > 0.9)) return c.slice(0, 3);
      }
      return [255, 255, 255];
    };
    let smallest = Infinity;
    const low: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || !node.textContent?.trim() || el.closest("[aria-hidden=true], script, style, template, noscript, nextjs-portal, .sr-only")) continue;
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      const style = getComputedStyle(el);
      const size = parseFloat(style.fontSize);
      smallest = Math.min(smallest, size);
      const [a, b] = [lum(rgb(style.color).slice(0, 3)), lum(background(el))];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5) && !(el as HTMLButtonElement).disabled) low.push(`${node.textContent.trim().slice(0, 30)} ${ratio.toFixed(2)}`);
    }
    return { smallest, low, scroll: document.documentElement.scrollWidth > window.innerWidth };
  });
  expect(report.scroll).toBe(false);
  expect(report.smallest).toBeGreaterThanOrEqual(11);
  expect(report.low).toEqual([]);
}

test("Part 3 mock loop: Pros / Cons table (nothing to tick), record, result with the rebuttal goal, retry, Maqsadga erishildi", async ({ page }) => {
  const seen = watch(page);
  await shortPartIntros(page);

  await page.goto("/practice/part3?mock=1");
  await expect(page.getByRole("heading", { name: "Ikki tomonlama fikr" })).toBeVisible();
  await audit(page, 0);
  await page.getByRole("link", { name: "Boshlash: Cars in city centres" }).click();

  // Brief: 1 min / 2 min, one black "Boshlash"; as in the exam, the statement and lists appear only when the part starts.
  await expect(page.getByTestId("questions-hidden")).toBeVisible();
  await expect(page.getByText("Cities should ban private cars from their centres.")).toHaveCount(0);
  const start = page.getByRole("button", { name: "Boshlash", exact: true });
  await expect(start).toBeEnabled();
  await audit(page, 1);
  await start.click();

  // The spoken introduction on its own screen (its text too), no button; preparation starts by itself after the chime.
  await expect(page.getByTestId("part3-intro")).toBeVisible();
  await expect(page.getByTestId("intro-text")).toContainText("Choose two points from each list");
  await expect(page.getByText("Cities should ban private cars from their centres.")).toHaveCount(0);
  await audit(page, 0);

  // Preparation: the statement with its Pros / Cons lists, as in the real exam: nothing to tick. No black button.
  await expect(page.getByRole("button", { name: "Hozir gapirishni boshlash" })).toBeVisible();
  await expect(page.getByTestId("list-for")).toContainText("Pros");
  await expect(page.getByTestId("list-against")).toContainText("Cons");
  await expect(page.getByText("F1 Cleaner air and less noise")).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await audit(page, 0);
  await page.getByRole("button", { name: "Hozir gapirishni boshlash" }).click();

  // Recording: one black "Tugatish"; finishing early asks first.
  const finish = page.getByRole("button", { name: "Tugatish", exact: true });
  await expect(finish).toBeVisible();
  await audit(page, 1);
  await page.waitForTimeout(800);
  await finish.click();
  await page.getByRole("button", { name: "Baribir tugatish" }).click();

  // Scoring… then the result (no points ticked: the demo answer argues F1, F2, A1, A2).
  await expect(page).toHaveURL(new RegExp(`/result/part3\\?demo=p3\\.${CARS}\\.&state=scoring&next=1&mock=1$`));
  await expect(page.getByRole("heading", { name: "Baholanmoqda…" })).toBeVisible();
  await audit(page, 0);
  await expect(page.getByRole("heading", { name: "Part 3 · Ball 4 · Higher B2" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("point-A1")).toContainText("Aytilgan, keyin rad etilgan");
  await expect(page.getByText("Bandga qarshi chiqishdan oldin uni qo’llab-quvvatlaydigan bitta haqiqiy sabab ayting.").first()).toBeVisible();
  await audit(page, 1);

  // Shu maqsad bilan qayta urinish: the goal on every screen.
  await page.getByRole("link", { name: /Shu maqsad bilan qayta urinish|Qayta topshirish|Qayta urinish/ }).click();
  await expect(page.getByTestId("goal-card")).toContainText("Avval A1");
  await page.getByRole("button", { name: "Boshlash", exact: true }).click();
  await expect(page.getByTestId("part3-intro")).toBeVisible();
  await expect(page.getByTestId("goal-card")).toBeVisible();
  await expect(page.getByTestId("goal-card")).toBeVisible();
  await page.getByRole("button", { name: "Hozir gapirishni boshlash" }).click();
  await expect(page.getByTestId("goal-card")).toBeVisible();
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Tugatish", exact: true }).click();
  await page.getByRole("button", { name: "Baribir tugatish" }).click();
  await expect(page.getByRole("heading", { name: "Part 3 · Ball 5 · C1" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("goal-outcome")).toContainText("Maqsadga erishildi");
  await audit(page, 1);

  expect(seen.apiCalls).toEqual([]);
  expect(seen.realPages).toEqual([]);
});

test("the real introduction plays, then preparation and recording start by themselves and end with the chime", async ({ page }) => {
  test.setTimeout(120_000);
  const seen = watch(page);
  const intro = page.waitForResponse((r) => r.url().endsWith("/audio/speaking/part3/intro/v1/intro.wav") && r.ok());
  // 60 s / 120 s at 0.05: 3 s of preparation and 6 s of speaking. The introduction is the real file (about 21 s).
  await page.goto(`/practice/part3/${CARS}?mock=1&timeScale=0.05`);
  await page.getByRole("button", { name: "Boshlash", exact: true }).click();
  await intro;
  await expect(page.getByTestId("part3-intro")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hozir gapirishni boshlash" })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole("button", { name: "Tugatish", exact: true })).toBeVisible({ timeout: 15_000 });
  // Time is up: recording stops by itself, the chime sounds, then the demo Scoring….
  await expect(page).toHaveURL(/\/result\/part3\?demo=p3\.c1-part3-cars-in-city-centres\.[^&]*&state=scoring&next=1&mock=1$/, { timeout: 20_000 });
  expect(seen.apiCalls).toEqual([]);
});

test("Part 2 (mock mode): the real introduction plays on its own screen, then the chime, then the real questions are read aloud, and only then the minute of preparation", async ({ page }) => {
  test.setTimeout(120_000);
  const seen = watch(page);
  const intro = page.waitForResponse((r) => r.url().endsWith("/audio/speaking/part2/intro/v1/intro.wav") && r.ok());
  const questions = page.waitForResponse(
    (r) => r.url().endsWith("/audio/speaking/part2/b2-part2-advice-from-someone/v3/questions.wav") && r.ok(),
    { timeout: 45_000 },
  );
  await page.goto("/practice/speaking/b2-part2-advice-from-someone?mock=1");
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await intro;
  await expect(page.getByTestId("part2-intro")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Part 2", exact: true })).toBeVisible();
  await expect(page.getByTestId("intro-text")).toContainText("a picture and three questions");
  await audit(page, 0);
  // About 15 s of speech, then the chime, then the questions screen: the task on screen, no countdown, no button.
  await expect(page.getByTestId("part2-questions")).toBeVisible({ timeout: 40_000 });
  await questions;
  await expect(page.getByTestId("part2-intro")).toHaveCount(0);
  await expect(page.getByText("Who gave you the advice, and what situation were you in?")).toBeVisible();
  await expect(page.getByText("tayyorlanish", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Hozir gapirishni boshlash" })).toHaveCount(0);
  await audit(page, 0);
  // About 19 s of reading, then the one-minute countdown starts (no chime between them).
  await expect(page.getByRole("button", { name: "Hozir gapirishni boshlash" })).toBeVisible({ timeout: 40_000 });
  await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible();
  await expect(page.getByTestId("part2-questions")).toHaveCount(0);
  expect(seen.apiCalls).toEqual([]);
});

test("without ?mock=1 Part 3 is a 404, and the home page and dashboard keep 'Tez kunda'", async ({ page }) => {
  for (const path of ["/practice/part3", `/practice/part3/${CARS}`, `/result/part3?demo=p3.${CARS}.F1F2A1A2`]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
  }
  await page.goto("/?mock=1");
  await expect(page.getByText(/Part 3 · C1/).locator("..")).toContainText("Tez kunda");
  await page.goto("/dashboard?mock=1");
  await expect(page.getByText("Tez kunda").first()).toBeVisible();
});
