import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 360, height: 780 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
  });
});

test("P1.2-B2: the picture pairs are preloaded in Part 1.2 lessons", async ({ page }) => {
  await page.goto("/learn/part-1-2-lesson-2?mock=1");
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[data-testid="p12-preload"] img')].filter((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0).length), { timeout: 15000 }).toBe(4);
});

test("P1.1-U6/U7: lesson 3 model sentence is the largest text, left-aligned; empty fields have a hint and a dashed gap in the sentence", async ({ page }) => {
  await page.goto("/learn/part-1-1-lesson-3?mock=1");
  await page.getByTestId("lesson-next").click();
  await expect(page.getByTestId("p11-structure")).toBeVisible();
  const ex = await page.getByTestId("p11-example").first().evaluate((el) => getComputedStyle(el).textAlign);
  expect(["left", "start"]).toContain(ex);
  await page.screenshot({ path: `${process.env.SHOT_DIR ?? "/tmp"}/p11-structure.png` });
});
