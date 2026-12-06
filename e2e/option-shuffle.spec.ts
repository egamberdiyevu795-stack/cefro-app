import { expect, test, type Page } from "@playwright/test";

/* Rule 2: the options of a choice are shuffled per student (a seed kept in the browser), stable on a reload. */
test.use({ viewport: { width: 360, height: 800 }, reducedMotion: "reduce" });

const URL = "/learn/part-1-1-lesson-1?mock=1";
async function orderFor(page: Page, seed: string): Promise<string> {
  await page.evaluate((s) => window.localStorage.setItem("cefro_shuffle_seed", s), seed);
  await page.reload();
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  // A reload keeps the lesson's place: press on only if this is still the screen before the choice.
  if (await page.getByTestId("lesson-next").count()) await page.getByTestId("lesson-next").click();
  const options = page.getByTestId("lesson-player").locator('[data-testid^="option-p11-1-answered"]');
  await expect(options.first()).toBeVisible();
  return (await options.evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")))).join(",");
}

test("different students see the options in different orders; one student always sees the same order", async ({ page }) => {
  await page.goto(URL);
  const seen = new Set<string>();
  for (let i = 0; i < 6; i++) seen.add(await orderFor(page, `student-${i}`));
  expect(seen.size).toBe(2); // both orders of the two options appear: the right one is not always last
  expect(await orderFor(page, "student-0")).toBe(await orderFor(page, "student-0"));
});
