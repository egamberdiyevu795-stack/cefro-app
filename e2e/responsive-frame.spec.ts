import { expect, test, type Page } from "@playwright/test";

/*
 * The app frame on every screen size (docs/design-system.md, "Layout"): the icon rail on the left from 768 px, a fixed
 * bottom bar only on phones. 900 px is a common laptop at 150% zoom (or a half-screen window): it must get the rail, not
 * the phone layout. Also: a signed-out student on Home sees "Siz tizimga kirmagansiz" (mock mode is the demo account).
 */

const PREVIEW = process.env.E2E_PREVIEW === "1";

async function navPlacement(page: Page) {
  return page.getByRole("navigation", { name: "Asosiy" }).evaluate((nav) => {
    const box = nav.getBoundingClientRect();
    const main = document.querySelector("main")!.getBoundingClientRect();
    return { position: getComputedStyle(nav).position, left: box.right <= main.left, bottom: Math.round(box.bottom) === window.innerHeight };
  });
}

for (const url of ["/dashboard?mock=1", "/practice?mock=1", "/history?mock=1"]) {
  test(`${url}: icon rail at 900 px and 1440 px, bottom bar at 390 px`, async ({ page }) => {
    for (const width of [900, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(url);
      const nav = await navPlacement(page);
      expect(nav.position).toBe("static");
      expect(nav.left).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(url);
    const phone = await navPlacement(page);
    expect(phone.position).toBe("fixed");
    expect(phone.bottom).toBe(true);
  });
}

test("Home: a signed-out browser sees 'Siz tizimga kirmagansiz' with Hisob ochish and Sign in; mock mode does not", async ({ page }) => {
  await page.goto("/dashboard?mock=1");
  await expect(page.getByTestId("guest-card")).toHaveCount(0);
  test.skip(PREVIEW, "on a Preview with no variables the real pages are refused");
  await page.goto("/dashboard");
  const card = page.getByTestId("guest-card");
  await expect(card).toBeVisible();
  await expect(card.getByRole("link", { name: "Hisob ochish" })).toHaveAttribute("href", "/register?next=%2Fdashboard");
  await expect(card.getByRole("link", { name: "Kirish" })).toHaveAttribute("href", "/login?next=%2Fdashboard");
});

/*
 * The logo (docs/design-system.md, "Layout"): on the rail it is the mark alone, centred over the nav icons and fully
 * inside the frame; on phones the full logo sits on the left, in line with the page content. Never clipped by an edge.
 */
for (const url of ["/dashboard?mock=1", "/lessons?mock=1", "/result?mock=1"]) {
  test(`${url}: logo centred over the rail at 1366 px, left-aligned at 390 px`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(url);
    const desktop = await page.evaluate(() => {
      const logos = [...document.querySelectorAll<HTMLAnchorElement>("a")].filter((a) => a.textContent?.trim() === "CEFRO" && a.offsetParent);
      const logo = logos[0].getBoundingClientRect();
      const icon = document.querySelector("nav[aria-label='Asosiy'] a")!.getBoundingClientRect();
      const aside = document.querySelector("aside")!.getBoundingClientRect();
      return { count: logos.length, dx: Math.abs(logo.left + logo.width / 2 - (icon.left + icon.width / 2)), inside: logo.left >= aside.left && logo.right <= aside.right, above: logo.bottom <= icon.top };
    });
    expect(desktop).toEqual({ count: 1, dx: 0, inside: true, above: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(url);
    if (url.startsWith("/result")) {
      // A page inside a tab: on phones the way back takes the logo's place, in line with the page content.
      const back = (await page.getByTestId("back-link").boundingBox())!;
      const main = (await page.locator("main").boundingBox())!;
      expect(Math.round(back.x)).toBe(Math.round(main.x));
      expect(back.y + back.height).toBeLessThanOrEqual(main.y);
      expect(await page.locator("a:visible").filter({ hasText: /^CEFRO$/ }).count()).toBe(0);
      return;
    }
    const phone = await page.evaluate(() => {
      const logos = [...document.querySelectorAll<HTMLAnchorElement>("a")].filter((a) => a.textContent?.trim() === "CEFRO" && a.offsetParent);
      const logo = logos[0].getBoundingClientRect();
      const main = document.querySelector("main")!.getBoundingClientRect();
      return { count: logos.length, alignedLeft: Math.round(logo.left) === Math.round(main.left), aboveMain: logo.bottom <= main.top };
    });
    expect(phone).toEqual({ count: 1, alignedLeft: true, aboveMain: true });
  });
}
