import { expect, test, type Page } from "@playwright/test";

/*
 * STT-1: the free speech check on a weak connection. A fake SpeechRecognition whose runs can "drop" (error "network"):
 * the first drop restarts by itself and keeps the words heard; a second drop shows the plain message with "Qayta urinish"
 * and the self-check; that try does not count; the check is never switched off; offline says so before recording.
 */
test.use({ viewport: { width: 360, height: 780 }, reducedMotion: "reduce" });

declare global {
  interface Window {
    __plan: Array<"ok" | "drop">;
    __starts: number;
    __heard: string;
    __partial: string;
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__plan = [];
    window.__starts = 0;
    window.__heard = "";
    window.__partial = "";
    class FakeRecognition {
      lang = "";
      continuous = false;
      interimResults = false;
      onresult: ((e: { results: Array<Array<{ transcript: string }>> }) => void) | null = null;
      onerror: ((e: { error?: string }) => void) | null = null;
      onend: (() => void) | null = null;
      dropping = false;
      start() {
        window.__starts += 1;
        if (window.__plan.shift() === "drop") {
          this.dropping = true;
          setTimeout(() => {
            if (window.__partial) this.onresult?.({ results: [[{ transcript: window.__partial }]] });
            this.onerror?.({ error: "network" });
            this.onend?.();
          }, 30);
        }
      }
      stop() {
        if (this.dropping) return;
        this.onresult?.({ results: [[{ transcript: window.__heard }]] });
        this.onend?.();
      }
    }
    (window as unknown as Record<string, unknown>).__recOn = true;
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      get: () => ((window as unknown as Record<string, unknown>).__recOn ? FakeRecognition : undefined),
    });
    // Chromium has its own webkitSpeechRecognition: hidden, so only the fake answers.
    Object.defineProperty(window, "webkitSpeechRecognition", { configurable: true, get: () => undefined });
  });
});

const plan = (page: Page, p: Array<"ok" | "drop">) => page.evaluate((x) => (window.__plan = x), p);
const heard = (page: Page, text: string, partial = "") =>
  page.evaluate(([t, q]) => {
    window.__heard = t;
    window.__partial = q;
  }, [text, partial]);

const S1 = "When I saw my result, I could not believe my eyes, because it was the score I had dreamed of.";
const REST =
  "I was so happy that I could not sleep that night. Thanks to this result, I was accepted to Westminster. That is why this was the happiest day of my life.";
const END = `${S1} ${REST}`;

async function openRound1(page: Page) {
  await page.goto("/learn/part-2-lesson-4?mock=1");
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  await page.getByTestId("lesson-next").click();
  await page.getByTestId("detail-university").fill("Westminster");
  await page.getByTestId("lesson-next").click();
  await expect(page.getByTestId("round-1")).toBeVisible();
}

test("one drop restarts the check by itself and keeps the words heard", async ({ page }) => {
  await openRound1(page);
  await plan(page, ["drop", "ok"]);
  await heard(page, REST, S1); // the first run heard the first sentence, the restarted run the rest
  await page.getByTestId("round-say").click();
  await expect.poll(() => page.evaluate(() => window.__starts)).toBe(2);
  await expect(page.getByTestId("round-network")).toHaveCount(0);
  await page.getByTestId("round-stop").click();
  await expect(page.getByTestId("round-reads")).toContainText("O’qish 2/3"); // one of the three reads of round 1 is done
  // all of round 1 was heard: S1 from before the drop + the rest
});

test("a second drop: plain message, Qayta urinish first, self-check second; the try does not count; the check stays on", async ({ page }) => {
  await openRound1(page);
  await heard(page, END);
  for (let i = 0; i < 3; i++) {
    await page.getByTestId("round-say").click();
    await page.getByTestId("round-stop").click();
  } // round 1 is read three times (item 37)
  await expect(page.getByTestId("round-2")).toBeVisible();
  await expect(page.getByTestId("round-tries")).toContainText("Urinish 1/3");

  await plan(page, ["drop", "drop"]);
  await page.getByTestId("round-say").click();
  const panel = page.getByTestId("round-network");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute("data-kind", "network");
  // Uzbek copy is a placeholder (U-16); the actions are fixed.
  await expect(panel).toContainText("Internet sust, ovoz tekshiruvi to’xtadi");
  const buttons = panel.getByRole("button");
  await expect(buttons.nth(0)).toHaveText("Qayta urinish");
  await expect(buttons).toHaveCount(2);
  await expect(page.getByTestId("round-tries")).toContainText("Urinish 1/3"); // not counted
  await expect(page.getByTestId("round-next-try")).toHaveCount(0);
  await expect(page.getByTestId("round-tap-list")).toHaveCount(0); // checking not switched off

  // Retry with a good connection: the same try passes, and it is still try 1 of 3.
  await heard(page, END);
  await page.getByTestId("round-network-retry").click();
  await page.getByTestId("round-stop").click();
  await expect(page.getByTestId("key-count")).toHaveText("4/4 gap aytildi");
  await expect(page.getByTestId("round-tries")).toContainText("Urinish 1/3");
});

test("the self-check is the second way out after a network stop", async ({ page }) => {
  await openRound1(page);
  await plan(page, ["drop", "drop"]);
  await page.getByTestId("round-say").click();
  await page.getByTestId("round-network-selfcheck").click();
  await expect(page.getByTestId("round-tap-list")).toBeVisible();
});

test("offline: says so before recording instead of starting", async ({ page, context }) => {
  await openRound1(page);
  await context.setOffline(true);
  await page.getByTestId("round-say").click();
  const panel = page.getByTestId("round-network");
  await expect(panel).toHaveAttribute("data-kind", "offline");
  expect(await page.evaluate(() => window.__starts)).toBe(0);
  await context.setOffline(false);
  await heard(page, END);
  await page.getByTestId("round-network-retry").click();
  await page.getByTestId("round-stop").click();
  await expect(page.getByTestId("round-reads")).toContainText("O’qish 2/3"); // the first of three reads of round 1 was heard
});

test("Part 1.2 timed read: two drops send the student to the self-check with the message and Qayta urinish; the check is not switched off", async ({ page }) => {
  test.setTimeout(120_000);
  const next = () => page.getByTestId("lesson-next").click();
  await page.goto("/learn/part-1-2-lesson-2?mock=1");
  // The rounds go by tapping (no recognition); it comes back for the timed read.
  await page.evaluate(() => ((window as unknown as Record<string, unknown>).__recOn = false));
  // 2.1: the better-words task (7 words), 2.2 the skeleton, 2.3 the model and its two examples (one tap each).
  for (let i = 0; i < 7; i++) await page.getByTestId("p12-bw-option-right").click();
  await next();
  await next();
  await page.getByTestId("p12-next-example").click();
  await page.getByTestId("p12-next-example").click();
  await next();
  // Rounds (tap or speech, whichever this lesson offers; 3 runs per level), then the timed read.
  for (let guard = 0; guard < 40; guard++) {
    if ((await page.getByTestId("lesson-player").getAttribute("data-screen")) === "p12-2-5") break;
    const tap = page.getByTestId("p12-round-tap");
    if (await tap.count()) await tap.click();
    const again = page.getByTestId("p12-round-again");
    if (await again.count()) {
      await again.click();
      if (await tap.count()) await tap.click();
    }
    if ((await page.getByTestId("lesson-player").getAttribute("data-screen")) === "p12-2-4-r3")
      await page.evaluate(() => ((window as unknown as Record<string, unknown>).__recOn = true));
    const nx = page.getByTestId("lesson-next");
    if (await nx.count()) await nx.click();
    else await page.waitForTimeout(300);
  }
  await expect(page.getByTestId("lesson-player")).toHaveAttribute("data-screen", "p12-2-5");
  await plan(page, ["drop", "drop"]);
  await page.getByTestId("p12-timer-start").click();
  await expect.poll(() => page.evaluate(() => window.__starts)).toBeGreaterThanOrEqual(2);
  await page.getByTestId("p12-timer-stop").click();
  const panel = page.getByTestId("p12-network");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("Internet sust, ovoz tekshiruvi to’xtadi");
  await expect(panel.getByRole("button").first()).toHaveText("Qayta urinish");
  await expect(page.getByTestId("p12-selfcheck")).toBeVisible(); // the self-check is the way on
  await panel.getByRole("button").first().click();
  await expect(page.getByTestId("p12-timer-start")).toBeVisible(); // another go; the check is still on
  await plan(page, ["ok"]);
  await heard(page, "In contrast, the first picture shows a park. The difference is that the second is a gym.");
  await page.getByTestId("p12-timer-start").click();
  await page.getByTestId("p12-timer-stop").click();
  await expect(page.getByTestId("p12-result")).toBeVisible();
});
