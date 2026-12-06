import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 360, height: 800 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
  });
});

const next = (page: Page) => page.getByTestId("lesson-next").click();
const noHorizontalOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

test("Part 2 Ko’prik topish teaches the bridge, checks speech with self-check fallback, and branches on the result", async ({ page }) => {
  await page.clock.install();
  // P2-B3: no console.error on the bridge screens (the dev overlay counts them as "Issues").
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/learn/part-2-lesson-bridge?mock=1");
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-step", "part-2-lesson-bridge");

  await expect(page.getByText("Ko’prikni qanday topaman?")).toBeVisible();
  await next(page);
  await expect(page.getByTestId("bridge-map")).toContainText("my friend [friend1]");
  await page.getByTestId("detail-friend1").fill("Aziz");
  await noHorizontalOverflow(page);
  await next(page);

  await page.getByTestId("option-bridge-secret-pair-a").click();
  await next(page);
  await expect(page.getByTestId("folded-middle")).toContainText("O’RTASI — o’zgarmaydi");
  await page.getByTestId("folded-middle").locator("summary").click();
  await expect(page.getByTestId("folded-middle")).toContainText("Back in 9th grade");
  await next(page);

  await page.getByTestId("option-bridge-disagreement-pair-a").click();
  await expect(page.getByTestId("detail-medicine")).toHaveAttribute("aria-label", "Ota-onangiz sizni nima o’qishingizni xohlagan edi? (inglizcha)");
  await page.getByTestId("detail-medicine").fill("medicine");
  await noHorizontalOverflow(page);
  await next(page);
  await page.getByTestId("option-bridge-disagreement-start-a").click();
  await next(page);
  await page.getByTestId("option-bridge-disagreement-end-a").click();
  await next(page);
  await page.getByTestId("bridge-record-start").click();
  await page.getByTestId("bridge-record-stop").click();
  await page.getByTestId("bridge-tick-start").check();
  await page.getByTestId("bridge-tick-end").check();
  await page.getByTestId("bridge-selfcheck-confirm").click();
  await expect(page.getByTestId("bridge-result")).toContainText("disagreement");
  await expect(page.getByTestId("bridge-time")).toHaveCount(0); // stopped at once: no "Vaqt · 0s" (P2-B3)
  await next(page);

  await page.getByTestId("bridge-map-peek").click();
  await expect(page.getByTestId("bridge-map")).toBeVisible();
  await expect(page.getByTestId("prep")).toBeVisible();
  await expect(page.getByText("Yordam", { exact: true })).toHaveCount(0);
  await expect(page.getByTestId("bridge-map")).toContainText("my English teacher");
  await page.getByTestId("prep-start").click();
  await expect(page.getByTestId("prep-clock")).toContainText("1:00");
  await page.clock.runFor(60_000);
  await page.getByTestId("bridge-record-start").click();
  await page.getByTestId("bridge-record-stop").click();
  await page.getByTestId("bridge-tick-start").check();
  await page.getByTestId("bridge-selfcheck-confirm").click();
  await expect(page.getByTestId("bridge-result")).toContainText("BOSHIda");
  await next(page);
  await expect(page.getByText("Mana bitta misol:")).toBeVisible();
  // P2-U1: each card names its part, and each phrase button says which phrase it plays.
  await expect(page.getByTestId("audio-card").nth(0)).toContainText("BOSHI");
  await expect(page.getByTestId("audio-card").nth(1)).toContainText("OXIRI");
  await expect(page.getByTestId("audio-card").nth(1).getByRole("button", { name: /apologised/ })).toBeVisible();
  await expect(page.getByTestId("audio-card").nth(1).getByRole("button", { name: /forgave/ })).toBeVisible();
  await expect(page.getByText("Since then, our friendship has become even stronger.")).toBeVisible();
  await noHorizontalOverflow(page);
  await next(page);
  await expect(page.getByText("Tayyorlanish vaqtida 20 soniyada ko’prik topilmasa, majburlamang.", { exact: false })).toBeVisible();
  await next(page);
  await expect(page.getByText("Ko’prik topish usulini o’rgandingiz. Hali to’liq chiqmadi", { exact: false })).toBeVisible();
  await expect(page.getByTestId("lesson-retry")).toHaveText("Yana urinish");
  await expect(page.getByRole("link", { name: "7-darsga o’tish" })).toBeVisible();

  expect(errors).toEqual([]);
  await page.getByTestId("lesson-retry").click();
  await expect(page.getByTestId("prep")).toBeVisible();

  await page.getByTestId("prep-start").click();
  await page.clock.runFor(60_000);
  await page.getByTestId("bridge-record-start").click();
  await page.getByTestId("bridge-record-stop").click();
  await page.getByTestId("bridge-tick-start").check();
  await page.getByTestId("bridge-tick-end").check();
  await page.getByTestId("bridge-selfcheck-confirm").click();
  await next(page);
  await expect(page.getByText("Mana bitta misol:")).toBeVisible();
  await next(page);
  await next(page);
  await expect(page.getByText("✓ Tabriklayman! Endi ko’prikni o’zingiz topa olasiz.")).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("cefro-lessons:demo") ?? "{}");
    return data.finishedAnswers?.["part-2-lesson-bridge"]?.["bridge-forgive-attempt"];
  })).toBe("yes-yes");
  await page.reload();
  await expect(page.getByText("✓ Tabriklayman! Endi ko’prikni o’zingiz topa olasiz.")).toBeVisible();
});
