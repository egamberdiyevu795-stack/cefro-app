import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 360, height: 800 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
  });
});

const next = (page: Page) => page.getByTestId("lesson-next").click();
const noHorizontalOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

test("Part 2 Ko’prik topish teaches the bridge, checks speech with self-check fallback, and branches on the result", async ({ page }) => {
  await page.clock.install();
  await page.goto("/learn/part-2-lesson-bridge?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-2-lesson-bridge");

  await expect(page.getByText("Ko’prikni qanday topaman?")).toBeVisible();
  await next(page);
  await expect(page.getByTestId("bridge-map")).toContainText("my friend [friend1]");
  await page.getByTestId("detail-friend1").fill("Aziz");
  await noHorizontalOverflow(page);
  await next(page);

  await page.getByTestId("option-bridge-secret-pair-a").click();
  await next(page);
  await expect(page.getByTestId("folded-middle")).toContainText("O’RTASI — o’zgarmaydi");
  await page.getByTestId("folded-middle").locator("summary").click();
  await expect(page.getByTestId("folded-middle")).toContainText("Back in 9th grade");
  await next(page);

  await page.getByTestId("option-bridge-disagreement-pair-a").click();
  await page.getByTestId("detail-medicine").fill("medicine");
  await noHorizontalOverflow(page);
  await next(page);
  await page.getByTestId("option-bridge-disagreement-start-a").click();
  await next(page);
  await page.getByTestId("option-bridge-disagreement-end-a").click();
  await next(page);
  await page.getByTestId("bridge-record-start").click();
  await page.getByTestId("bridge-record-stop").click();
  await page.getByTestId("bridge-tick-start").check();
  await page.getByTestId("bridge-tick-end").check();
  await page.getByTestId("bridge-selfcheck-confirm").click();
  await expect(page.getByTestId("bridge-result")).toContainText("disagreement");
  await next(page);

  await page.getByTestId("bridge-map-peek").click();
  await expect(page.getByTestId("bridge-map")).toBeVisible();
  await page.getByTestId("prep-start").click();
  await expect(page.getByTestId("prep-clock")).toContainText("1:00");
  await page.clock.runFor(60_000);
  await page.getByTestId("bridge-record-start").click();
  await page.getByTestId("bridge-record-stop").click();
  await page.getByTestId("bridge-tick-start").check();
  await page.getByTestId("bridge-selfcheck-confirm").click();
  await expect(page.getByTestId("bridge-result")).toContainText("BOSHIda");
  await next(page);
  await expect(page.getByText("Mana bitta misol:")).toBeVisible();
  await expect(page.getByText("Since then, our friendship has become even stronger.")).toBeVisible();
  await noHorizontalOverflow(page);
  await next(page);
  await expect(page.getByText("Tayyorlanish vaqtida 20 soniyada ko’prik topilmasa, majburlamang.", { exact: false })).toBeVisible();
  await next(page);
  await expect(page.getByText("Ko’prik topish usulini o’rgandingiz. Hali to’liq chiqmadi", { exact: false })).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveText("Yana urinish");
  await expect(page.getByRole("link", { name: "7-darsga o’tish" })).toBeVisible();
});
