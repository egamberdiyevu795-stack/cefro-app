import { expect, test } from "@playwright/test";

/* Plan item 33: teacher messages are chat bubbles (light fill, no border, a small avatar slot on the left);
 * the English text card keeps a thin border. */
test.use({ viewport: { width: 360, height: 740 }, reducedMotion: "reduce" });

test("teacher messages are borderless bubbles with an avatar slot; the English text card has a thin border", async ({ page }) => {
  await page.goto("/learn/part-2-lesson-3a?mock=1");
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  await expect(page.getByTestId("lesson-msg").first()).toBeVisible();
  await expect(page.getByTestId("lesson-next")).toBeVisible(); // every message has arrived
  // R4: the avatar sits on the last bubble of a group only (consecutive messages share one).
  const msgs = page.getByTestId("lesson-msg");
  const n = await msgs.count();
  expect(n).toBeGreaterThan(1);
  for (let i = 0; i < n; i++) {
    const last = i === n - 1 || (await msgs.nth(i + 1).evaluate((el, cur) => el.previousElementSibling !== cur, await msgs.nth(i).elementHandle()));
    await expect(msgs.nth(i).getByTestId("teacher-avatar")).toHaveCount(last ? 1 : 0);
  }
  const msg = msgs.last();
  const bubble = msg.locator("div").first();
  const style = await bubble.evaluate((el) => {
    const c = getComputedStyle(el);
    return { border: c.borderTopWidth, shadow: c.boxShadow, bg: c.backgroundColor };
  });
  expect(style.border).toBe("0px");
  expect(style.shadow).toBe("none");
  expect(style.bg).not.toBe("rgba(0, 0, 0, 0)");
  // Avatar left of the bubble.
  const a = await msg.getByTestId("teacher-avatar").boundingBox();
  const b = await bubble.boundingBox();
  expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x);

  await page.getByTestId("lesson-next").click();
  await page.getByTestId("grade-9th").click();
  await page.getByTestId("hours-2").click();
  await page.getByTestId("lesson-next").click();
  await expect(page.getByTestId("round-1")).toBeVisible();
  const card = page.getByTestId("round-text").locator("xpath=ancestor::section[1]");
  await expect(card).toBeVisible();
  expect(await card.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("1px");
});
