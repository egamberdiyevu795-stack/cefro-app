import { expect, test, type Page } from "@playwright/test";

/*
 * Part 2 listening (plan items 31 and 32): "Shartli gapni sekin tinglash" is gone; tapping a key phrase plays it at 0.75x;
 * "Tinglash" plays the whole text at normal speed (1x); the sound switch never silences a sound the student starts.
 * The browser's voice is replaced by a recorder, so the test sees what would be said and how fast.
 */
test.use({ viewport: { width: 360, height: 740 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.SpeechRecognition;
    delete w.webkitSpeechRecognition;
    w.__said = [] as Array<{ text: string; rate: number }>;
    class FakeUtterance {
      text: string;
      rate = 1;
      lang = "";
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onboundary: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    w.SpeechSynthesisUtterance = FakeUtterance;
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        cancel() {},
        speak(u: FakeUtterance) {
          (w.__said as Array<{ text: string; rate: number }>).push({ text: u.text, rate: u.rate });
          u.onstart?.();
          window.setTimeout(() => u.onend?.(), 50);
        },
      },
    });
  });
});

const said = (page: Page) => page.evaluate(() => (window as unknown as { __said: Array<{ text: string; rate: number }> }).__said);

async function openMiddle1(page: Page) {
  await page.goto("/learn/part-2-lesson-3a?mock=1");
  await expect(page.getByTestId("lesson-player")).toBeVisible();
  await page.getByTestId("lesson-next").click();
  await page.getByTestId("grade-9th").click();
  await page.getByTestId("hours-2").click();
  await page.getByTestId("lesson-next").click();
  await expect(page.getByTestId("round-1")).toBeVisible();
}

test("round 1: no slow-listening button; a key phrase plays at 0.75x; Tinglash plays the whole text at 1x", async ({ page }) => {
  await openMiddle1(page);
  await expect(page.getByText("Shartli gapni sekin tinglash")).toHaveCount(0);
  await expect(page.getByTestId("round-slow")).toHaveCount(0);

  // The bottom bar keeps two buttons, "Tinglash" and the primary "O’qish"/"Aytdim", on a 360px screen.
  const phrase = page.getByTestId("key-phrase").first();
  const phraseText = (await phrase.innerText()).replace(/\s+/g, " ").trim();
  await phrase.click();
  await expect.poll(async () => (await said(page)).length).toBe(1);
  expect((await said(page))[0]).toEqual({ text: phraseText.replace(/[^\p{L}\p{N}]+$/u, ""), rate: 0.75 });

  // Item 31: each key-phrase tap is counted for the log (Tinglash is not a phrase tap).
  await expect(page.getByTestId("round-1")).toHaveAttribute("data-phrase-taps", "1");
  await page.getByTestId("key-phrase").nth(1).click();
  await expect(page.getByTestId("round-1")).toHaveAttribute("data-phrase-taps", "2");
  await expect.poll(async () => (await said(page)).length).toBe(2);
  await page.getByRole("button", { name: "Tinglash" }).click();
  await expect(page.getByTestId("round-1")).toHaveAttribute("data-phrase-taps", "2");
  await expect.poll(async () => (await said(page)).length).toBe(3);
  const whole = (await said(page))[2];
  expect(whole.rate).toBe(1);
  expect(whole.text.startsWith("Back in 9th grade, my teacher advised me to learn a foreign language.")).toBe(true);
  expect(whole.text.endsWith("I studied for 2 hours every day.")).toBe(true);
});

test("item 32: the sound switch shows its state and silences only automatic sounds, never Tinglash or a key-phrase tap", async ({ page }) => {
  await openMiddle1(page);
  const mute = page.getByTestId("lesson-mute");
  await expect(mute).toHaveAttribute("aria-pressed", "false");
  await expect(mute).toHaveAccessibleName("Ovozni o’chirish");
  const iconOn = await mute.innerHTML();

  await mute.click();
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  await expect(mute).toHaveAccessibleName("Ovozni yoqish");
  // The icon itself changes (speaker with waves → speaker crossed out), not only the label.
  expect(await mute.innerHTML()).not.toBe(iconOn);

  // Muted: what the student starts still speaks.
  await page.getByTestId("key-phrase").first().click();
  await expect.poll(async () => (await said(page)).length).toBe(1);
  await page.getByRole("button", { name: "Tinglash" }).click();
  await expect.poll(async () => (await said(page)).length).toBe(2);

  await mute.click();
  await expect(mute).toHaveAttribute("aria-pressed", "false");
  expect(await mute.innerHTML()).toBe(iconOn);
});
