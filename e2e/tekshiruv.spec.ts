import { expect, test } from "@playwright/test";
import { audit } from "./audit";

/*
 * The admin "Tekshiruv" page at 360 px (Umid reviews on his phone), in mock mode: the demo mock's four parts, no database,
 * no admin account, no /api call. The real page is owner-only (404 otherwise), covered by the unit tests.
 * Screenshots go to test-results/tekshiruv/.
 */
const PAGE = "/admin/tekshiruv?mock=1";
test.use({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });

test.beforeEach(async ({ page }) => {
  page.on("request", (r) => expect(new URL(r.url()).pathname.startsWith("/api/"), `no API call: ${r.url()}`).toBe(false));
});

test("every part with its caps, the app's explanation and lesson, and the two questions", async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByRole("heading", { name: "Tekshiruv", exact: true })).toBeVisible();
  await expect(page.getByTestId("review-export")).toHaveText("Claude uchun eksport");
  const parts = page.getByTestId("review-part");
  await expect(parts).toHaveCount(4);
  await expect(parts.first().getByTestId("review-id")).toHaveText(/^S-[0-9a-f]{6} · .*1-mock.* · Part 1\.1/);
  const total = await page.getByTestId("review-questions").count();
  await expect(page.getByTestId("review-progress")).toHaveText(`0/${total} tasdiqlandi`);
  // Caps, the app's reasons and the recommended lesson are there for a scored part; the transcript is collapsed.
  const first = page.locator('[data-testid="review-part"]:has([data-testid="review-questions"])').first();
  await expect(first.getByTestId("review-caps").getByRole("listitem").first()).toBeVisible();
  await expect(first.getByTestId("review-lesson")).toBeVisible();
  await expect(first.getByTestId("review-transcript")).toBeHidden();
  await first.getByText(/Transkript/).click();
  await expect(first.getByTestId("review-transcript")).toBeVisible();
  await expect(first.getByText("Baho to’g’rimi?")).toBeVisible();
  await expect(first.getByText("Dars to’g’rimi?")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await audit(page, 1);
  await page.screenshot({ path: "test-results/tekshiruv/list-360.png", fullPage: true });
});

/** The third question shows only for a part with quick wins; answer it "Ha" so the part counts as confirmed. */
async function quickWinYes(card: import("@playwright/test").Locator) {
  if ((await card.getByTestId("quickwin-yes").count()) > 0) await card.getByTestId("quickwin-yes").click();
}

test("two taps per part: Ha / Yo’q, which cap is wrong, another lesson; progress counts confirmed parts", async ({ page }) => {
  await page.goto(PAGE);
  const total = await page.getByTestId("review-questions").count();
  const card = page.locator('[data-testid="review-part"]:has([data-testid="review-questions"])').first();
  await card.getByTestId("band-yes").click();
  await card.getByTestId("lesson-yes").click();
  await quickWinYes(card);
  await card.getByRole("button", { name: /Saqlash/ }).click();
  await expect(card.getByTestId("review-status")).toContainText("Saqlandi");
  await expect(page.getByTestId("review-progress")).toHaveText(`1/${total} tasdiqlandi`);

  const second = page.locator('[data-testid="review-part"]:has([data-testid="review-questions"])').nth(1);
  await second.getByTestId("band-no").click();
  await second.getByTestId("cap-language").click();
  await second.getByTestId("review-note").fill("Language is B2 here");
  await quickWinYes(second);
  await second.getByTestId("lesson-no").click();
  await second.getByTestId("review-lesson-select").selectOption({ index: 2 });
  await second.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/tekshiruv/questions-360.png", fullPage: true });
  await second.getByRole("button", { name: /Saqlash/ }).click();
  await expect(page.getByTestId("review-progress")).toHaveText(`2/${total} tasdiqlandi`);
  // A "no" without its cap or lesson does not count.
  const third = page.locator('[data-testid="review-part"]:has([data-testid="review-questions"])').nth(2);
  await third.getByTestId("band-no").click();
  await third.getByTestId("lesson-yes").click();
  await third.getByRole("button", { name: /Saqlash/ }).click();
  await expect(page.getByTestId("review-progress")).toHaveText(`2/${total} tasdiqlandi`);
});
