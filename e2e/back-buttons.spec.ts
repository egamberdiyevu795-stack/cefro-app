import { expect, test, type Page } from "@playwright/test";
import { shortPartIntros } from "./short-intro";

/*
 * Going back (features/shell/BackLink.tsx, nav-trail.ts, LeaveGuard.tsx): the back control returns to the page the student came
 * from and says its name; the phone's back button never leads back into the page just left; an answer being recorded is never
 * lost to a tap. Mock mode, 390 px.
 */

test.use({ viewport: { width: 390, height: 844 } });
test.beforeEach(async ({ context }) => shortPartIntros(context));

const back = (page: Page) => page.getByTestId("back-link");

for (const [from, link, label] of [
  ["/profile?mock=1", 'main a[href*="/pricing"]', "Hisob"],
  ["/history?mock=1", 'main a[href*="/result"]', "Tarix"],
  ["/dashboard?mock=1", 'main a[href*="/result"]', "Bosh sahifa"],
  ["/practice?mock=1", 'main a[href*="/practice/mock"]', "Mashq"],
] as const) {
  test(`opened from ${label}: back says ${label}, returns there, and leaves nothing to fall back into`, async ({ page }) => {
    await page.goto("/lessons?mock=1");
    await page.goto(from);
    await page.locator(link).first().click();
    await expect(back(page)).toHaveText(label);
    expect((await back(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await back(page).click();
    await expect(page).toHaveURL(new RegExp(`${from.replace("?", "\\?")}$`));
    await page.goBack();
    await expect(page).toHaveURL(/\/lessons\?mock=1$/); // not the page just left
  });
}

test("opened from a link outside the app: back opens the page above", async ({ page }) => {
  await page.goto("/result?demo=demo-6&mock=1");
  await expect(back(page)).toHaveText("Tarix");
  await back(page).click();
  await expect(page).toHaveURL(/\/history\?mock=1$/);
});

test("the lesson lists: Part 1.2 → Part 1 → Darslar, Part 2 → Darslar", async ({ page }) => {
  await page.goto("/learn?part=1.2&mock=1");
  await page.getByTestId("map-back").click();
  await expect(page).toHaveURL(/\/learn\?part=1&mock=1$/);
  await page.getByTestId("part1-back").click();
  await expect(page).toHaveURL(/\/lessons\?mock=1$/);
  await page.goto("/learn?mock=1");
  await page.getByTestId("map-back").click();
  await expect(page).toHaveURL(/\/lessons\?mock=1$/);
});

test("✕ in the middle of a lesson returns to the list, and the phone's back does not reopen the lesson", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); // the messages arrive at once
  await page.goto("/lessons?mock=1");
  await page.goto("/learn?mock=1");
  await page.locator('a[href*="part-2-lesson-0"]').first().click();
  await page.getByTestId("lesson-next").click();
  await page.getByTestId("lesson-next").click();
  await page.getByTestId("lesson-exit").click();
  await page.getByTestId("exit-leave").click();
  await expect(page.getByTestId("lessons-map")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/lessons\?mock=1$/);
});

test("while an answer is recorded: back, a bottom tab and the phone's back all ask first; staying keeps recording", async ({ page }) => {
  await page.goto("/practice?mock=1");
  await page.goto("/practice/speaking/b2-part2-a-tradition?mock=1");
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await page.getByRole("button", { name: "Hozir gapirishni boshlash" }).click();
  const finish = page.getByRole("button", { name: "Tugatish", exact: true });
  await expect(finish).toBeVisible();
  const tab = page.getByRole("navigation", { name: "Asosiy" }).getByRole("link", { name: "Tarix" });
  for (const leave of [() => back(page).click(), () => tab.click(), () => page.goBack()]) {
    await leave();
    await expect(page.getByTestId("exit-dialog")).toBeVisible();
    await page.getByTestId("exit-stay").click();
    await expect(page.getByTestId("exit-dialog")).toHaveCount(0);
    await expect(finish).toBeVisible();
  }
  await page.goBack();
  await page.getByTestId("exit-leave").click();
  await expect(page).toHaveURL(/\/practice\?mock=1$/);
});

/* Real mode, a visitor who has not seen the one-time intro (26 Dec: its ✕ opened Part 2's list whatever the part). */
for (const [part, list, step] of [
  ["1.1", "/learn?part=1.1", "part-1-1-lesson-0"],
  ["1.2", "/learn?part=1.2", "part-1-2-lesson-0"],
  ["2", "/learn", "part-2-lesson-0"],
  ["3", "/learn/part-3", "part-3-lesson-0"],
] as const) {
  test(`Part ${part}: ✕ on the intro returns to Part ${part}'s lessons`, async ({ page }) => {
    await page.goto(list);
    await page.getByTestId(`map-${step}`).click();
    await expect(page).toHaveURL(/\/learn\/intro\?next=/);
    await page.getByTestId("lesson-exit").click();
    await expect(page.getByRole("heading", { name: `Part ${part} darslari` })).toBeVisible();
  });
}

test("a lesson recommended by a result opens without the intro, and its ✕ returns to the same highlighted list", async ({ page }) => {
  await page.goto("/learn?part=1.2&dars=part-1-2-lesson-1");
  await page.getByTestId("map-part-1-2-lesson-0").click(); // the one a visitor may open without Telegram
  await expect(page).toHaveURL(/\/learn\/part-1-2-lesson-0\?natija=1$/);
  await page.getByTestId("lesson-exit").click();
  await expect(page).toHaveURL(/part=1\.2&dars=part-1-2-lesson-1$/);
});

test("Part 3's lesson opened from a link: ✕ opens Part 3's lessons, not Part 2's", async ({ page }) => {
  await page.goto("/learn/part-3-lesson-1?mock=1");
  await page.getByTestId("lesson-exit").click();
  await expect(page).toHaveURL(/\/learn\/part-3\?mock=1$/);
});
