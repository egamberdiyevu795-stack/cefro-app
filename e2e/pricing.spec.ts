import { expect, test, type Page } from "@playwright/test";

/** The paywall in mock mode (a Preview with no variables): states, one black button, layout at 390 and 1440 px, entry points. */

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

test("390 px: the demo label, the trial block, Paketlar with 5 ta mock selected, one black Telegram button", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/pricing?mock=1");
  await expect(page.getByTestId("demo-label")).toBeVisible();
  await expect(page.getByTestId("pricing-eyebrow")).toHaveText("Part 2 darslari — bepul.");
  await expect(page.getByTestId("offer-pill")).toContainText("31 dekabr");
  await expect(page.getByTestId("trial-block")).toContainText("Birinchi marta? Sinab ko’ring");
  await expect(page.getByTestId("package-sinov")).toContainText("Faqat bir marta");
  await expect(page.getByTestId("package-sinov")).toContainText("4 900 so’m");
  await expect(page.getByTestId("package-group")).toContainText("Paketlar");
  await expect(page.getByRole("radio")).toHaveCount(4);
  await expect(page.getByTestId("package-tezkor").getByRole("radio")).toBeChecked();
  await expect(page.getByText("Tavsiya")).toHaveCount(1);
  await expect(page.getByTestId("package-bitta")).toContainText("Har bir mock 9 900 so’m");
  await expect(page.getByTestId("package-tezkor")).toContainText("keyinchalik 50 000 so’m");
  await expect(page.getByTestId("package-jiddiy")).toContainText("Har bir mock 6 990 so’m");
  // Crossed out: only 5 and 10 ta mock (none for the trial or 1 ta mock).
  await expect(page.locator("main s")).toHaveCount(2);
  const buy = page.getByRole("link", { name: "Telegram orqali sotib olish" });
  await expect(buy).toHaveAttribute("href", "https://t.me/Cefrobot?start=tezkor-demo");
  expect(await blackControls(page)).toBe(1);
  expect(await noSmallText(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByTestId("compare")).not.toHaveAttribute("open", "");
  await page.locator("summary").click();
  await expect(page.getByTestId("compare")).toHaveAttribute("open", "");
});

test("one radio group across both blocks: choosing moves the selection and the link; the keyboard works", async ({ page }) => {
  await page.goto("/pricing?mock=1");
  await page.getByTestId("package-sinov").click();
  await expect(page.getByTestId("package-sinov").getByRole("radio")).toBeChecked();
  await expect(page.getByTestId("package-tezkor").getByRole("radio")).not.toBeChecked();
  await expect(page.getByRole("link", { name: "Telegram orqali sotib olish" })).toHaveAttribute("href", "https://t.me/Cefrobot?start=sinov-demo");
  await page.getByTestId("package-sinov").getByRole("radio").focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("package-bitta").getByRole("radio")).toBeChecked();
});

test("after the offer ends: no pill, nothing crossed out, the later prices are the prices", async ({ page }) => {
  await page.goto("/pricing?mock=1&now=2027-01-02");
  await expect(page.getByTestId("offer-pill")).toHaveCount(0);
  await expect(page.locator("main s")).toHaveCount(0);
  await expect(page.getByText("keyinchalik")).toHaveCount(0);
  await expect(page.getByTestId("package-tezkor")).toContainText("50 000 so’m");
});

test("after the first purchase the trial block is hidden", async ({ page }) => {
  await page.goto("/pricing?mock=1&purchased=1");
  await expect(page.getByRole("radio")).toHaveCount(3);
  await expect(page.getByTestId("trial-block")).toHaveCount(0);
  await expect(page.getByTestId("package-tezkor").getByRole("radio")).toBeChecked();
});

test("1440 px: the three packages sit side by side under the trial block, still one black button", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/pricing?mock=1");
  const boxes = await Promise.all(["bitta", "tezkor", "jiddiy"].map((id) => page.getByTestId(`package-${id}`).boundingBox()));
  expect(boxes.every(Boolean)).toBe(true);
  expect(new Set(boxes.map((b) => Math.round(b!.y))).size).toBe(1);
  expect(boxes[0]!.x).toBeLessThan(boxes[1]!.x);
  expect(boxes[1]!.x).toBeLessThan(boxes[2]!.x);
  const trial = await page.getByTestId("package-sinov").boundingBox();
  expect(trial!.y).toBeLessThan(boxes[0]!.y);
  expect(await blackControls(page)).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("1023 px is still the single list (stacked)", async ({ page }) => {
  await page.setViewportSize({ width: 1023, height: 900 });
  await page.goto("/pricing?mock=1");
  const a = await page.getByTestId("package-bitta").boundingBox();
  const b = await page.getByTestId("package-tezkor").boundingBox();
  expect(b!.y).toBeGreaterThan(a!.y);
});

test("entry points: footer 'Narxlar' (not inside a lesson), the result page's 'Yana mock'", async ({ page }) => {
  await page.goto("/practice?mock=1");
  await page.getByRole("link", { name: "Narxlar" }).click();
  await expect(page).toHaveURL(/\/pricing\?mock=1$/);
  await page.goto("/lessons/part2?mock=1");
  await expect(page.getByRole("link", { name: "Mualliflik" })).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Narxlar" })).toHaveCount(0);
  await page.goto("/practice/mock/demo-mock?mock=1");
  await page.getByRole("link", { name: "Yana mock" }).click();
  await expect(page).toHaveURL(/\/pricing\?mock=1$/);
});
