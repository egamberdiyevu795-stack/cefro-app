import { expect, test, type Page } from "@playwright/test";

/** The plan screen in mock mode (a Preview with no variables): states, one black button, layout at 390 and 1440 px, entry points. */

const PRIMARY = "rgb(21, 21, 23)";
async function blackControls(page: Page) {
  return page.locator("main").locator("a, button").evaluateAll((els, primary) => els.filter((e) => getComputedStyle(e).backgroundColor === primary).length, PRIMARY);
}
async function noSmallText(page: Page) {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const el of document.querySelectorAll("main *")) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
      if (own && parseFloat(getComputedStyle(el).fontSize) < 11) bad.push(el.textContent!.trim().slice(0, 30));
    }
    return bad;
  });
}

test("390 px, a paid part: why, the one plan at 19 000 so‘m for 30 days, one black Telegram button", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/pricing?mock=1&sabab=balans");
  await expect(page.getByTestId("demo-label")).toBeVisible();
  await expect(page.getByTestId("pricing-reason")).toContainText("Bu partda AI tekshiruv pullik");
  await expect(page.getByTestId("plan-price")).toContainText("19 000 so‘m");
  await expect(page.getByTestId("plan-price")).toContainText("30 kun");
  await expect(page.getByTestId("plan")).toContainText("10 ta AI tekshiruv");
  await expect(page.getByTestId("plan")).toContainText("2 ta to‘liq mock");
  await expect(page.getByTestId("plan-ends")).toContainText("30 kun ichida ishlating");
  await expect(page.getByRole("radio")).toHaveCount(0);
  const buy = page.getByRole("link", { name: "Telegram orqali sotib olish" });
  await expect(buy).toHaveAttribute("href", "https://t.me/Cefrobot?start=oylik-demo");
  expect(await blackControls(page)).toBe(1);
  expect(await noSmallText(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("lessons are free for everyone: the plan never sells them, and an old \"free days are over\" link says nothing untrue", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  for (const reason of ["", "&sabab=mock", "&sabab=balans", "&sabab=darslar"]) {
    await page.goto(`/pricing?mock=1${reason}`);
    await expect(page.getByTestId("mock-pack")).toBeVisible();
    await expect(page.getByTestId("plan")).toBeVisible();
    await expect(page).toHaveTitle(/^Narxlar/);
    await expect(page.locator("main")).not.toContainText(/darslar 30 kun|Bepul kirish tugadi/i);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(await blackControls(page)).toBe(1);
  }
});

test("the other reasons and the status line", async ({ page }) => {
  await page.goto("/pricing?mock=1&sabab=mock");
  await expect(page.getByTestId("pricing-reason")).toContainText("Mock qolmadi");
  await page.goto("/pricing?mock=1&sabab=balans&holat=trial");
  await expect(page.getByTestId("pricing-reason")).toContainText("Bu partda AI tekshiruv pullik");
  await expect(page.getByTestId("plan-status")).toContainText("Bepul kirish: yana 7 kun");
  await page.goto("/pricing?mock=1&holat=plan");
  await expect(page.getByTestId("pricing-reason")).toHaveCount(0);
  await expect(page.getByTestId("plan-status")).toContainText("10-yanvargacha faol");
});

test("not signed in: the black button is sign-up, no bot link", async ({ page }) => {
  await page.goto("/pricing?mock=1&mehmon=1");
  await expect(page.getByRole("link", { name: "Hisob ochish" }).first()).toBeVisible();
  await expect(page.locator('main a[href^="https://t.me"]')).toHaveCount(0);
  expect(await blackControls(page)).toBe(1);
});

test("1440 px: still one black button and no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/pricing?mock=1");
  expect(await blackControls(page)).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("Darslar tab: free days left, ended, and the free mock for finishing a part", async ({ page }) => {
  await page.goto("/lessons?mock=1&holat=trial");
  await expect(page.getByTestId("plan-banner")).toContainText("Bepul kirish: yana 7 kun");
  await page.goto("/lessons?mock=1&holat=locked&sovga=1");
  await expect(page.getByTestId("plan-banner")).toContainText("Bepul kirish tugadi");
  await expect(page.getByTestId("free-mock")).toContainText("Bepul mock ochildi");
  await page.getByRole("link", { name: "Obunani ko‘rish" }).click();
  await expect(page).toHaveURL(/\/pricing\?manba=darslar-banner&mock=1$/);
  await page.goto("/lessons?mock=1");
  await expect(page.getByTestId("plan-banner")).toHaveCount(0);
});

test("entry points: footer 'Narxlar' (not inside a lesson), the result page's 'Yana mock'", async ({ page }) => {
  await page.goto("/practice?mock=1");
  await page.getByRole("link", { name: "Narxlar" }).click();
  await expect(page).toHaveURL(/\/pricing\?manba=footer&mock=1$/);
  await page.goto("/lessons/part2?mock=1");
  await expect(page.getByRole("link", { name: "Mualliflik" })).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Narxlar" })).toHaveCount(0);
  await page.goto("/practice/mock/demo-mock?mock=1");
  await page.getByRole("link", { name: "Yana mock" }).click();
  await expect(page).toHaveURL(/\/pricing\?manba=mock-natija&mock=1$/);
});
