import { expect, test } from "@playwright/test";

/*
 * What a student meets on a weak phone (26 Dec): every tap is answered, no internet is said in words, and nothing covers or
 * contradicts what they are reading. Mock mode, 360 px.
 */

test.use({ viewport: { width: 360, height: 740 } });

test("a tap on a link is answered at once, while its page is still on the way", async ({ page }) => {
  await page.goto("/dashboard?mock=1");
  await page.route(/\/lessons/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.continue().catch(() => undefined);
  });
  const tab = page.getByRole("navigation", { name: "Asosiy" }).getByRole("link", { name: "Darslar" });
  await tab.click();
  await expect(page.getByTestId("nav-progress")).toBeVisible({ timeout: 1000 });
  await expect(tab).toHaveAttribute("data-pending", "");
  await expect(page).toHaveURL(/\/lessons/);
  await expect(page.getByTestId("nav-progress")).toHaveCount(0);
});

test("no internet: the tap says so and the page stays", async ({ page, context }) => {
  await page.goto("/dashboard?mock=1");
  await context.setOffline(true);
  await page.getByRole("navigation", { name: "Asosiy" }).getByRole("link", { name: "Darslar" }).click();
  await expect(page.getByTestId("offline-note")).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard/);
  await context.setOffline(false);
  await expect(page.getByTestId("offline-note")).toHaveCount(0);
});

test("a missing free AI check says what opens it and the price; no 'balans', 'paket' or 'ruxsat'", async ({ page }) => {
  await page.goto("/practice/speaking/b2-part2-a-tradition?mock=1&consent=practice_limit");
  const lock = page.getByTestId("recording-locked");
  await expect(lock).toContainText("5 000 so‘m");
  await expect(lock).not.toContainText(/balans|paket|ruxsat/i);
  await expect(lock.getByRole("link", { name: "Narxlar" })).toHaveAttribute("href", /^\/pricing/);
});

test("all five tabs fit when the phone's text is large", async ({ page }) => {
  await page.goto("/dashboard?mock=1");
  await page.addStyleTag({ content: "nav[aria-label=Asosiy] span { font-size: 15px !important }" });
  for (const link of await page.getByRole("navigation", { name: "Asosiy" }).getByRole("link").all()) {
    const box = (await link.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
});

test("Home has one way to the full mock, and each part card does one thing", async ({ page }) => {
  await page.goto("/dashboard?mock=1");
  await expect(page.getByTestId("home-mock").getByRole("link")).toHaveAttribute("href", "/practice/mock?mock=1");
  const tiles = page.getByTestId("part-tile");
  await expect(tiles).toHaveCount(4);
  for (const tile of await tiles.all()) expect(await tile.getByRole("link").count()).toBeLessThanOrEqual(1);
  await expect(page.getByText("Keyingi mashq")).toHaveCount(0);
});
