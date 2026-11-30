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

test("390 px: the demo label, the list with Tezkor selected, one black (disabled) button and a grey note", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/pricing?mock=1");
  await expect(page.getByTestId("demo-label")).toBeVisible();
  await expect(page.getByTestId("pricing-eyebrow")).toHaveText("Part 2 darslari — bepul.");
  await expect(page.getByTestId("offer-pill")).toContainText("31 dekabr");
  await expect(page.getByRole("radio")).toHaveCount(3);
  await expect(page.getByRole("radio", { name: /5 ta mock/ })).toBeChecked();
  await expect(page.getByText("Tavsiya")).toHaveCount(1);
  await expect(page.getByTestId("package-tezkor")).toContainText("keyinchalik 50 000 so’m");
  await expect(page.locator("main s")).toHaveCount(3);
  await expect(page.getByTestId("buy-button")).toBeDisabled();
  await expect(page.getByTestId("buy-note")).toBeVisible();
  expect(await blackControls(page)).toBe(1);
  expect(await noSmallText(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByTestId("compare")).not.toHaveAttribute("open", "");
  await page.locator("summary").click();
  await expect(page.getByTestId("compare")).toHaveAttribute("open", "");
  await expect(page.locator("main a[href^='http']")).toHaveCount(0);
});

test("choosing another package moves the selection; the keyboard works", async ({ page }) => {
  await page.goto("/pricing?mock=1");
  await page.getByTestId("package-sinov").click();
  await expect(page.getByRole("radio", { name: /1 ta mock/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /5 ta mock/ })).not.toBeChecked();
  await page.getByRole("radio", { name: /1 ta mock/ }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: /5 ta mock/ })).toBeChecked();
});

test("after the offer ends: no pill, nothing crossed out, the later prices are the prices", async ({ page }) => {
  await page.goto("/pricing?mock=1&now=2027-01-02");
  await expect(page.getByTestId("offer-pill")).toHaveCount(0);
  await expect(page.locator("main s")).toHaveCount(0);
  await expect(page.getByText("keyinchalik")).toHaveCount(0);
  await expect(page.getByTestId("package-tezkor")).toContainText("50 000 so’m");
});

test("after the first purchase Sinov is hidden", async ({ page }) => {
  await page.goto("/pricing?mock=1&purchased=1");
  await expect(page.getByRole("radio")).toHaveCount(2);
  await expect(page.getByTestId("package-sinov")).toHaveCount(0);
  await expect(page.getByRole("radio", { name: /5 ta mock/ })).toBeChecked();
});

test("1440 px: the three packages sit side by side, still one black button", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/pricing?mock=1");
  const boxes = await Promise.all(["sinov", "tezkor", "jiddiy"].map((id) => page.getByTestId(`package-${id}`).boundingBox()));
  expect(boxes.every(Boolean)).toBe(true);
  expect(new Set(boxes.map((b) => Math.round(b!.y))).size).toBe(1);
  expect(boxes[0]!.x).toBeLessThan(boxes[1]!.x);
  expect(boxes[1]!.x).toBeLessThan(boxes[2]!.x);
  expect(await blackControls(page)).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("1023 px is still the single list (stacked)", async ({ page }) => {
  await page.setViewportSize({ width: 1023, height: 900 });
  await page.goto("/pricing?mock=1");
  const a = await page.getByTestId("package-sinov").boundingBox();
  const b = await page.getByTestId("package-tezkor").boundingBox();
  expect(b!.y).toBeGreaterThan(a!.y);
});

test("entry points: footer 'Narxlar' (not inside a lesson), the result page's 'Yana mock'", async ({ page }) => {
  await page.goto("/practice?mock=1");
  await page.getByRole("link", { name: "Narxlar" }).click();
  await expect(page).toHaveURL(/\/pricing\?mock=1$/);
  await page.goto("/lessons/part2?mock=1");
  await expect(page.getByRole("link", { name: "Credits" })).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Narxlar" })).toHaveCount(0);
  await page.goto("/practice/mock/demo-mock?mock=1");
  await page.getByRole("link", { name: "Yana mock" }).click();
  await expect(page).toHaveURL(/\/pricing\?mock=1$/);
});
