import { expect, test, type Page } from "@playwright/test";
import { audit } from "./audit";

/*
 * Teacher v1 (docs/v1-plan.md, step 6) in mock mode at 390 px: T6 the student's mock (four part cards with player, transcript
 * with its sentence view, CEFRO's band, grey Agree / Darajani tanlang per part, no black button on the page), the teacher's player
 * (speed 1x / 1.25x / 1.5x, play only, no download), a Part 3 attempt page, T3's last mock and join link, the join link
 * itself, and the one-time "Yozuvlarni ham ulashasizmi?" card. Nothing is sent (no API call); every page is a ?mock=1 address.
 */

test.use({ viewport: { width: 390, height: 844 } });

const T6 = "/teacher/classes/demo-class/mocks/aziza-mock?mock=1&as=teacher";

function watchApi(page: Page) {
  const calls: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/")) calls.push(url.pathname);
  });
  return calls;
}

async function mockLinksOnly(page: Page) {
  const hrefs = await page.locator("a[href^='/']").evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
  for (const href of hrefs) expect(new URL(href, "http://x").searchParams.get("mock"), href).toBe("1");
}

test("T6: estimated level, date and status; four part cards; grey Agree / Darajani tanlang per part; no black button; 390 px", async ({ page }) => {
  const calls = watchApi(page);
  await page.goto("/teacher/classes/demo-class/students/s1?mock=1&as=teacher");
  await expect(page.getByTestId("student-mocks")).toBeVisible();
  await audit(page, 1); // Oxirgi mockni ochish is the one black button
  await page.getByRole("link", { name: "Oxirgi mockni ochish" }).click();
  await expect(page).toHaveURL(/\/mocks\/aziza-mock\?mock=1&as=teacher$/);

  const header = page.getByTestId("teacher-mock-header");
  await expect(header).toContainText(/Mock imtihon · \d\d\.\d\d\.\d\d/);
  await expect(page.getByTestId("mock-status")).toHaveText("Tugallangan");
  await expect(page.getByTestId("mock-estimate")).toHaveText(/^(Below B1|B1|B2|C1)$/);
  await expect(page.getByTestId("mock-part")).toHaveCount(4);
  await expect(page.getByTestId("teacher-player")).toHaveCount(4);
  for (const part of ["1.1", "1.2", "2", "3"]) {
    const card = page.locator(`[data-testid=mock-part][data-part="${part}"]`);
    await expect(card.getByTestId("part-cefro")).toContainText(/Ball \d · /);
    await expect(card.getByTestId("transcript-fixes")).toBeVisible();
  }
  await audit(page, 0);
  await mockLinksOnly(page);

  // The sentence view works inside a part card: tap an underlined sentence, You said / Better / Why open under it.
  // (The demo answers of some parts hold no mistake the mock evaluator can mark: take the first card that does.)
  const withFixes = page.locator("[data-testid=mock-part]").filter({ has: page.getByTestId("fix-sentence") }).first();
  await expect(withFixes).toBeVisible();
  await withFixes.getByTestId("fix-sentence").first().click();
  await expect(withFixes.getByTestId("fix-panel")).toBeVisible();
  await expect(withFixes.getByTestId("fix-detail").first()).toContainText("Siz aytdingiz");
  await audit(page, 0);
  const part2 = page.locator('[data-testid=mock-part][data-part="2"]');

  // Agree / Darajani tanlang: the same grey pill, side by side, in every part card and for the whole mock.
  const pills = page.getByRole("button", { name: /^(Roziman|Darajani tanlang)$/ });
  await expect(pills).toHaveCount(10);
  const boxes = await pills.evaluateAll((els) => els.map((el) => ({ w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, bg: getComputedStyle(el).backgroundColor, y: el.getBoundingClientRect().y })));
  for (let i = 0; i < boxes.length; i += 2) {
    expect(Math.abs(boxes[i].w - boxes[i + 1].w)).toBeLessThan(1);
    expect(Math.abs(boxes[i].h - boxes[i + 1].h)).toBeLessThan(1);
    expect(Math.abs(boxes[i].y - boxes[i + 1].y)).toBeLessThan(1);
    expect(boxes[i].bg).toBe(boxes[i + 1].bg);
  }
  expect(new Set(boxes.map((b) => b.bg)).size).toBe(1);

  const progress = page.getByTestId("review-progress");
  const before = await progress.textContent();
  await part2.getByRole("button", { name: "Roziman" }).click();
  await expect(part2.getByTestId("your-rating")).toHaveText("Siz: Roziman");
  // The summary counts the rating at once, without a reload (unless Part 2 was already rated in the demo).
  await expect(progress).toHaveText(/^(\d qismdan \d tasi baholandi|Barcha \d qism baholandi)$/);
  const was = before?.match(/^(\d) qismdan (\d) tasi baholandi$/);
  if (was && was[1] === "0") await expect(progress).toHaveText(`${was[2]} qismdan 1 tasi baholandi`);
  await part2.getByRole("button", { name: "O’zgarish" }).click();
  await part2.getByRole("button", { name: /^Ball 4 · Higher B2$/ }).click();
  await expect(part2.getByTestId("your-rating")).toHaveText("Siz: Higher B2 (Ball 4)");

  const level = page.getByTestId("mock-level-view");
  await level.getByRole("button", { name: "Darajani tanlang" }).click();
  await level.getByRole("button", { name: "C1", exact: true }).click();
  await expect(page.getByTestId("your-mock-rating")).toHaveText("Siz: C1");
  await audit(page, 0);
  await expect(page.locator("a[download], [download]")).toHaveCount(0);
  expect(calls).toEqual([]); // demo: nothing is sent
});

test("T6 at 390 px: a mock that was not finished says so, keeps its parts and has no black button", async ({ page }) => {
  await page.goto("/teacher/classes/demo-class/mocks/bekzod-mock?mock=1&as=teacher");
  await expect(page.getByTestId("mock-status")).toHaveText("Tugallanmagan");
  await expect(page.getByTestId("teacher-mock-header")).toContainText("24 soat");
  await expect(page.getByTestId("mock-estimate")).toHaveText("Taxminiy baho hali tayyor emas");
  await expect(page.locator("[data-testid=mock-part][data-state=not_done]")).toHaveCount(2);
  await expect(page.getByTestId("teacher-player")).toHaveCount(2);
  await audit(page, 0);
});

test("the teacher's player: speed 1x / 1.25x / 1.5x change the playback rate, play only (no download), at 390 px", async ({ page }) => {
  await page.goto(T6);
  const player = page.getByTestId("teacher-player").nth(2); // Part 2
  const audio = player.locator("audio");
  await expect(audio).toHaveAttribute("controlsList", /nodownload/);
  await expect(audio).not.toHaveAttribute("download", /.*/);
  await expect(player.getByRole("group", { name: "Ijro tezligi" }).getByRole("button")).toHaveText(["1x", "1.25x", "1.5x"]);
  await expect(player.getByRole("button", { name: "1x" })).toHaveAttribute("aria-pressed", "true");

  // A tap target is at least 36 px tall and the chips fit the phone.
  for (const chip of await player.getByRole("button").all()) expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(36);

  for (const [name, rate] of [["1.25x", 1.25], ["1.5x", 1.5], ["1x", 1]] as const) {
    await player.getByRole("button", { name, exact: true }).click();
    await expect(player.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
    expect(await audio.evaluate((a: HTMLAudioElement) => a.playbackRate)).toBe(rate);
  }
  // It really plays the demo recording at the chosen speed.
  await player.getByRole("button", { name: "1.5x" }).click();
  await audio.evaluate(async (a: HTMLAudioElement) => {
    await a.play();
  });
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(0.2);
  expect(await audio.evaluate((a: HTMLAudioElement) => a.playbackRate)).toBe(1.5);
  await audio.evaluate((a: HTMLAudioElement) => a.pause());

  // The page offers no way to save the audio: no link to it, and the browser's own menu entry is switched off.
  await expect(page.getByRole("link", { name: /download/i })).toHaveCount(0);
  const allowed = await page.evaluate(() => (document.querySelector("audio") as unknown as { controlsList: DOMTokenList }).controlsList.contains("nodownload"));
  expect(allowed).toBe(true);
  const contextMenuPrevented = await audio.evaluate((a) => {
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    a.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(contextMenuPrevented).toBe(true);
  await audit(page, 0);
});

test("a recording deleted after 30 days: the note, no player (T5)", async ({ page }) => {
  await page.goto("/teacher/classes/demo-class/attempts/madina-1?mock=1&as=teacher");
  await expect(page.getByTestId("teacher-audio-deleted")).toContainText(/Yozuv \d\d\.\d\d\.\d\d da, baholangandan 30 kun keyin o’chirildi/);
  await expect(page.locator("audio")).toHaveCount(0);
  await audit(page, 0);
});

test("a Part 3 attempt has its own teacher page: points, fix, player, grey Agree / Darajani tanlang, no black button", async ({ page }) => {
  await page.goto("/teacher/classes/demo-class/students/s1?mock=1&as=teacher");
  await page.getByTestId("student-attempts").getByRole("link").filter({ hasText: /Cars|city/i }).first().click();
  await expect(page.getByTestId("app-verdict")).toHaveText(/^CEFRO: Part 3 · Ball \d · /);
  await expect(page.getByTestId("points-card")).toBeVisible();
  await expect(page.getByTestId("teacher-player")).toBeVisible();
  await expect(page.getByText("Shu maqsad bilan qayta urinish")).toHaveCount(0);
  await expect(page.getByTestId("transcript-fixes")).toBeVisible();
  await audit(page, 0);
  await page.getByRole("button", { name: "Darajani tanlang" }).click();
  await page.getByRole("button", { name: /^Ball 5 · / }).click();
  await expect(page.getByTestId("your-rating")).toContainText("Ball 5");
  await mockLinksOnly(page);
});

test("T3: each student's last mock (level, date); the join link and Qo’shilish kodini nusxalash are grey; Imtihon noutbukini boshlash is the black one", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const calls = watchApi(page);
  await page.goto("/teacher/classes/demo-class?mock=1&as=teacher");
  await expect(page.getByTestId("last-mock")).toHaveCount(6);
  await expect(page.getByTestId("student-row").filter({ hasText: "Aziza" }).getByTestId("last-mock")).toHaveText(/Oxirgi mock: (Below B1|B1|B2|C1) · \d\d\.\d\d\.\d\d/);
  await expect(page.getByTestId("student-row").filter({ hasText: "Bekzod" }).getByTestId("last-mock")).toHaveText(/Tugallanmagan · \d\d\.\d\d\.\d\d/);
  await expect(page.getByTestId("student-row").filter({ hasText: "Dilnoza" }).getByTestId("last-mock")).toHaveText("Oxirgi mock: —");
  await expect(page.getByTestId("student-row").filter({ hasText: "Sardor" }).getByTestId("scope-note")).toHaveText("Faqat Part 2 ni ulashadi");
  await expect(page.getByTestId("class-mocks")).toBeVisible(); // step 7
  await audit(page, 1);
  await page.getByRole("button", { name: "Qo’shilish havolasini nusxalash" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Havola nusxalandi" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/join\/DEMO42\?mock=1$/);
  await expect(page.getByRole("button", { name: "Qo’shilish kodini nusxalash" })).not.toHaveClass(/bg-primary/);
  await expect(page.getByRole("link", { name: "Imtihon noutbukini boshlash" })).toHaveClass(/bg-primary/);
  expect(calls).toEqual([]);
});

test("the join link opens the normal Join + Share screens and shares nothing", async ({ page }) => {
  const calls = watchApi(page);
  await page.goto("/join/demo42?mock=1");
  await expect(page).toHaveURL(/\/profile\/classes\/join\?code=DEMO42&mock=1$/);
  await expect(page.getByRole("heading", { name: "Namuna ustoz · Namuna sinf" })).toBeVisible();
  const willSee = page.getByTestId("will-see");
  await expect(willSee).toContainText("Bundan keyin mashq qiladigan har bir qism: 1.1, 1.2, 2 va 3");
  await expect(willSee).toContainText("Bundan keyingi har bir mockingiz");
  await expect(willSee).toContainText("Yozuvlaringiz (30 kundan keyin o’chiriladi)");
  await expect(page.getByText("Ko’rmaydi", { exact: true })).toBeVisible();
  await expect(page.getByText("Oldingi urinishlar, email, imtihon sanasi.")).toBeVisible();
  await expect(page.getByTestId("shared")).toHaveCount(0); // opening the link shared nothing: the Share tap is still ahead
  await audit(page, 1);
  expect(calls).toEqual([]);
});

test("an old membership gets one 'Yozuvlarni ham ulashasizmi?' card with two grey buttons; Not now changes nothing", async ({ page }) => {
  const calls = watchApi(page);
  await page.goto("/profile?mock=1&joined=DEMO42&legacy=1");
  const card = page.getByTestId("share-more");
  await expect(card).toContainText("Yozuvlarni ham ulashasizmi?");
  await expect(card).toContainText("Undan oldingisi ulashilmaydi.");
  await audit(page, 0); // Account is settings: no black button at all
  await card.getByRole("button", { name: "Hozir emas" }).click();
  await expect(page.getByTestId("share-more-done")).toContainText("Hech narsa o’zgarmadi");
  await expect(card).toHaveCount(0);
  expect(calls).toEqual([]);

  await page.goto("/profile?mock=1&joined=DEMO42&legacy=1");
  await page.getByTestId("share-more").getByRole("button", { name: "Yozuvlarni ham ulashish" }).click();
  await expect(page.getByTestId("share-more-done")).toContainText("endi bundan keyingi barcha qismlar, mocklaringiz va yozuvlaringizni ham ko’radi");
  expect(calls).toEqual([]);
});

test("T6: Part 3's card shows the same transcript view as the T5 Part 3 page (the dotted underline for copied words is unit-tested: the demo answers copy nothing)", async ({ page }) => {
  await page.goto(T6);
  const card = page.locator('[data-testid=mock-part][data-part="3"]');
  await expect(card.getByTestId("transcript-fixes")).toBeVisible();
  const marks = await card.locator("mark").count();
  await page.goto("/teacher/classes/demo-class/attempts/aziza-p3?mock=1&as=teacher");
  expect(await page.locator("mark").count()).toBe(marks);
});

test("demo: 'Ustozingiz' beside CEFRO's band on a single-part result (teacher=1), never instead of it; absent without the switch", async ({ page }) => {
  for (const url of ["/result?mock=1&demo=demo-6", "/result/part3?mock=1&demo=" + encodeURIComponent((await part3Key(page)) ?? "")]) {
    await page.goto(`${url}&teacher=1`);
    const line = page.getByTestId("your-teacher");
    await expect(line).toHaveText(/^CEFRO: .+ · Ustozingiz: (Below B1|B1|B2|C1|Above B2)$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/\/\s*[56] ball/);
    await audit(page, 1);
    await page.goto(url);
    await expect(page.getByTestId("your-teacher")).toHaveCount(0);
  }
});

/** A Part 3 namunasi key, read from the demo dashboard's own link to a Part 3 result. */
async function part3Key(page: Page): Promise<string | null> {
  await page.goto("/practice/mock/demo-mock?mock=1");
  const href = await page.locator("a[href*='/result/part3']").first().getAttribute("href");
  return href ? new URL(href, "http://x").searchParams.get("demo") : null;
}
