import { expect, test, type Page } from "@playwright/test";

/* PR #64 review R3 (header zone height), R5 (coverage in minutes) and R6 (no "Orqaga" on finish screens), at 360px. */
test.use({ viewport: { width: 360, height: 740 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
  });
});
const headerHeight = (page: Page) => page.getByTestId("lesson-player").locator("header").first().evaluate((el) => Math.round(el.getBoundingClientRect().height));

test("the header zone with the answer map is compact; the coverage is the second line, in minutes from 60 s", async ({ page }) => {
  await page.goto("/learn/part-2-lesson-4?mock=1");
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  const covered = page.getByTestId("timer-covered");
  await expect(covered).toHaveText("70 soniya tayyor".replace("70 soniya", "1 daqiqa 10 soniya"));
  // The second line replaces the step counter; there is no separate "Javobingiz · …" row.
  await expect(page.getByTestId("lesson-step")).toHaveClass(/sr-only/); // the step counter is for screen readers here
  await expect(page.getByTestId("timer-bar").getByText("Javobingiz")).toHaveCount(0);
  const h = await headerHeight(page);
  console.log("HEADER_HEIGHT", h);
  expect(h).toBeLessThanOrEqual(80);
});

test("Part 3: the answer map in the header is compact too, with the coverage on the second line", async ({ page }) => {
  await page.goto("/learn/part-3-lesson-2a?mock=1");
  await expect(page.getByTestId("lesson-player")).toBeVisible();
    await expect(page.getByTestId("answer-map-covered")).toHaveText("0 soniya tayyor");
  const h = await headerHeight(page);
  console.log("HEADER_HEIGHT_P3", h);
  expect(h).toBeLessThanOrEqual(92);
});

test("a lesson-finish screen has no Orqaga (only the top ‹); a Davom etish screen keeps it", async ({ page }) => {
  await page.goto("/learn/part-2-lesson-3b?mock=1&at=end");
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-screen", /done/);
  await expect(page.getByTestId("lesson-back-button")).toHaveCount(0);
  await expect(page.getByTestId("lesson-back")).toBeVisible();
  await page.goto("/learn/part-2-lesson-3a?mock=1");
  await page.getByTestId("lesson-next").click();
  await expect(page.getByTestId("lesson-back-button")).toBeVisible();
});

test("fresh state (P2-B1) and one map (P2-B2): lesson 6 and the final test start with an empty map; the speaking screen has only the recorder's", async ({ page }) => {
  await page.goto("/learn/part-2-lesson-6?mock=1");
  await expect(page.getByTestId("timer-covered")).toHaveText("0 soniya tayyor");
  await expect(page.getByTestId("answer-tracker").locator("li[data-state=done]")).toHaveCount(0);
  await page.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/l6-fresh.png` : "/tmp/l6-fresh.png" });

  await page.goto("/learn/part-2-lesson-8?mock=1");
  await expect(page.getByTestId("timer-covered")).toHaveText("0 soniya tayyor");
  await expect(page.getByTestId("answer-tracker").locator("li[data-state=done]")).toHaveCount(0);
  await page.getByTestId("lesson-next").click(); // prep: still empty
  await expect(page.getByTestId("timer-covered")).toHaveText("0 soniya tayyor");
  await page.getByTestId("prep-start").click();
  await page.getByTestId("prep-ready").click();
  await page.getByTestId("lesson-next").click(); // the speaking screen: no header map, the recorder has its own
  await expect(page.getByTestId("practice-start")).toBeVisible();
  await expect(page.getByTestId("timer-bar")).toHaveCount(0);
  await expect(page.getByTestId("timer-covered")).toHaveCount(0);
  await page.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/l8-speak.png` : "/tmp/l8-speak.png" });
});
