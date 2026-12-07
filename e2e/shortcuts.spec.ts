import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 360, height: 780 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
  });
});

// A saved Part 2 result whose Q3 was missing and whose answer ran to the end of the two minutes? Whichever fixture fires a card:
// the test looks for the card by its testid, so it follows the fixtures.
test("a fix card on the result opens the practice sheet at half height, grows when practice starts, and closing returns to the same result", async ({ page }) => {
  await page.goto("/result?anchor=A1-b1-only-q3&mock=1");
  const card = page.getByTestId("reason-shortcut").first();
  await expect(card).toBeVisible();
  const fix = await card.getAttribute("data-shortcut");
  const url = page.url();

  await card.getByTestId("shortcut-practice").click();
  const sheet = page.getByTestId("shortcut-sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("data-full", "false");
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  await expect(page.getByTestId("lesson-player").getByText(/./).first()).toBeVisible();
  await page.waitForTimeout(1500);
  const panel = page.getByRole("dialog", { name: "Mashq qilish" });
  const half = await panel.boundingBox();
  expect(Math.round(half!.height)).toBeGreaterThan(300);
  expect(Math.round(half!.height)).toBeLessThanOrEqual(400);
  // The result is still there behind it.
  await expect(page.getByTestId("reason-shortcut").first()).toBeAttached();
  await page.screenshot({ path: `${process.env.SHOT_DIR ?? "/tmp"}/shortcut-sheet-half-${fix}.png` });

  // Walk the screens until the sheet grows: practising (a round, a recording) takes the full height and stays.
  for (let i = 0; i < 6; i++) {
    if ((await sheet.getAttribute("data-full")) === "true") break;
    // The START's details form (a student who never did lesson 2 has none saved): fill it so the practice can go on.
    if (await page.getByTestId("detail-year").count()) {
      for (const [id, value] of [["detail-year", "2023"], ["detail-age", "17"]]) await page.getByTestId(id).fill(value);
      await page.getByTestId("exam-CEFR").click();
      await page.getByTestId("place-home").click();
      await page.getByTestId("people-my-friends").click();
    }
    const next = page.getByTestId("lesson-next");
    await expect(next).toBeEnabled({ timeout: 20000 });
    await next.click();
  }
  await expect(sheet).toHaveAttribute("data-full", "true");
  const full = await panel.boundingBox();
  expect(Math.round(full!.height)).toBe(780);
  await page.screenshot({ path: `${process.env.SHOT_DIR ?? "/tmp"}/shortcut-sheet-full-${fix}.png` });

  // The close button (the top bar's ✕) returns to the same result.
  await expect(page.getByTestId("lesson-exit")).toHaveAccessibleName("Yopish");
  await page.getByTestId("lesson-exit").click();
  await expect(sheet).toBeHidden();
  expect(page.url()).toBe(url);
  await expect(page.getByTestId("reason-shortcut").first()).toBeVisible();
});
