import { expect, test, type Page } from "@playwright/test";

/*
 * Problems seen in students' recordings (13–20 Dec), on a phone-sized screen in mock mode: a blocked microphone that the
 * lesson did not name, a "To’xtatish" that never ended, and a whole sentence typed into a field.
 */
test.use({ viewport: { width: 360, height: 800 }, reducedMotion: "reduce" });

/** A fake recognition: `refused` (the microphone is blocked) or `hangs` (hears words, never reports its end). */
async function fakeSpeech(page: Page, mode: "refused" | "hangs") {
  await page.addInitScript((m) => {
    class Fake {
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        setTimeout(() => {
          if (m === "refused") {
            this.onerror?.({ error: "not-allowed" });
            this.onend?.();
          } else this.onresult?.({ results: [[{ transcript: "hello there" }]] });
        }, 20);
      }
      stop() {}
      abort() {}
    }
    Object.defineProperty(window, "SpeechRecognition", { configurable: true, get: () => Fake });
    Object.defineProperty(window, "webkitSpeechRecognition", { configurable: true, get: () => undefined });
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = "nextjs-portal { display: none !important; }";
      document.head.append(style);
    });
  }, mode);
}
const next = (page: Page) => page.getByTestId("lesson-next").click();

test("Part 1.1 lesson 4: a typed whole sentence is not doubled, and a blocked microphone is named on every take", async ({ page }) => {
  await fakeSpeech(page, "refused");
  await page.goto("/learn/part-1-1-lesson-4?mock=1");
  await next(page);
  await page.getByTestId("p11-use-example").click();
  await page.getByTestId("p11-slot-flat").fill("I live in a flat");
  await expect(page.getByTestId("p11-preview")).toContainText("I live in a flat in Tashkent");
  await expect(page.getByTestId("p11-preview")).not.toContainText("I live in a I live in a");
  await page.getByTestId("p11-built-ok").click();
  await next(page);
  await page.getByTestId("p11-start").click();
  await page.getByTestId("p11-take-stop").click({ timeout: 10_000 });
  const why = page.getByTestId("selfcheck-why");
  await expect(why).toHaveAttribute("data-reason", "mic-blocked");
  await expect(why).toContainText("Ruxsat berish");
  await page.getByTestId("p11-selfcheck-confirm").click();
  await next(page);
  await page.getByTestId("p11-start").click();
  await page.getByTestId("p11-take-stop").click({ timeout: 10_000 });
  await expect(why).toHaveAttribute("data-reason", "mic-blocked"); // the second take in a row too
});

test("Part 2: “To’xtatish” ends the reading even when the phone never reports the end", async ({ page }) => {
  await fakeSpeech(page, "hangs");
  await page.goto("/learn/part-2-lesson-4?mock=1");
  await next(page);
  await page.getByTestId("detail-university").fill("Westminster");
  await next(page);
  await page.getByTestId("round-say").click();
  await expect(page.getByTestId("round-recording")).toBeVisible();
  await page.waitForTimeout(200);
  await page.getByTestId("round-stop").click();
  await expect(page.getByTestId("round-recording")).toHaveCount(0, { timeout: 4_000 });
  await expect(page.getByTestId("round-say")).toBeVisible();
});
