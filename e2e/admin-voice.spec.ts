import { expect, test } from "@playwright/test";

/** Admin → Voice (owner only): the screen the owner films. The student's microphone, then the chosen file, move one wave. */

const run = process.env.E2E_RUN_ID ?? String(Date.now());
const PASSWORD = "correct horse battery staple";

/** Three seconds of a plain tone as a WAV file, so no audio file is kept in the repository. */
function tone(seconds = 3, rate = 8000): Buffer {
  const data = Buffer.alloc(seconds * rate * 2);
  for (let i = 0; i < seconds * rate; i++) data.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 220) * 20000), i * 2);
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

for (const who of ["a student", "the owner"] as const) {
  test(`Admin → Voice for ${who}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 390, height: 844 });
    if (who === "a student") expect((await page.goto("/admin/voice"))?.status()).toBe(404); // a visitor
    await page.goto("/register");
    await page.getByLabel("Email").fill(who === "the owner" ? `voice-owner-${run}@example.com` : `voice-student-${run}@example.com`);
    await page.getByLabel("Parol").fill(PASSWORD);
    await page.getByRole("button", { name: "Hisob ochish" }).click();
    await expect(page).toHaveURL(/\/welcome$/);
    const response = await page.goto("/admin/voice");
    if (who === "a student") {
      expect(response?.status()).toBe(404);
      return;
    }
    const stage = page.getByTestId("voice-stage");
    const mic = page.getByTestId("voice-mic");
    const shot = async (name: string) => {
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
    };
    await expect(stage).toHaveAttribute("data-phase", "idle");
    await page.getByTestId("voice-setup-open").click();
    for (const [i, words] of ["Zo’r gapirdingiz, lekin uchinchi savol qani? Uni ham imtihonchi kutyapti!", "Mana endi boshqa gap!"].entries()) {
      await page.getByTestId("voice-file").setInputFiles({ name: `javob-${i + 1}.wav`, mimeType: "audio/wav", buffer: tone(4) });
      await page.getByLabel(`Words of answer ${i + 1}`).fill(words);
    }
    await page.getByTestId("voice-setup").evaluate((el) => el.scrollTo(0, 0));
    await shot("1-setup");
    await page.getByTestId("voice-ready").click();
    await shot("2-ready");

    const swing = () =>
      page.getByTestId("voice-wave").locator("path").last().evaluate((el) => {
        const ys = [...el.getAttribute("d")!.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
        return Math.max(...ys) - Math.min(...ys);
      });

    // Hold, speak, let go: a voice message, then Cefro's first answer with its words.
    await mic.hover();
    await page.mouse.down();
    await expect(stage).toHaveAttribute("data-phase", "listening");
    await expect.poll(swing, { intervals: [50] }).toBeGreaterThan(20); // the fake microphone beeps
    await page.waitForTimeout(1500);
    await shot("3-listening");
    await page.mouse.up();
    await expect(stage).toHaveAttribute("data-phase", "thinking");
    await shot("4-thinking");
    await expect(page.getByTestId("voice-student")).toHaveCount(1);
    await expect(stage).toHaveAttribute("data-phase", "speaking");
    await expect(page.getByTestId("voice-cefro")).toContainText("uchinchi savol qani?");
    await expect.poll(swing, { intervals: [50] }).toBeGreaterThan(60);
    await page.waitForTimeout(1200);
    await shot("5-speaking");

    // Pressing while Cefro speaks stops him; a short tap keeps listening until the next tap.
    await mic.click();
    await expect(stage).toHaveAttribute("data-phase", "listening");
    await page.waitForTimeout(700);
    await expect(stage).toHaveAttribute("data-phase", "listening");
    await mic.click();
    await expect(page.getByTestId("voice-cefro")).toHaveCount(2);
    await expect(page.getByTestId("voice-cefro").last()).toContainText("Mana endi boshqa gap!");
    await expect(stage).toHaveAttribute("data-phase", "idle"); // the answer ended by itself
    await shot("6-two-turns");

    // The keyboard holds the button too, and "again" clears the talk.
    await mic.focus();
    await page.keyboard.down("Space");
    await expect(stage).toHaveAttribute("data-phase", "listening");
    await page.waitForTimeout(600);
    await page.keyboard.up("Space");
    await expect(stage).toHaveAttribute("data-phase", "thinking");
    await page.getByTestId("voice-restart").click();
    await expect(page.getByTestId("voice-student")).toHaveCount(0);
    await page.waitForTimeout(1500);
    await expect(stage).toHaveAttribute("data-phase", "idle"); // the cancelled answer does not come

    // An answer recorded on the page itself; hands-free starts with one tap.
    await page.getByTestId("voice-setup-open").click();
    await page.getByTestId("voice-record").click();
    await page.waitForTimeout(1200);
    await page.getByTestId("voice-record").click();
    await expect(page.getByTestId("voice-reply")).toHaveCount(3);
    await page.getByText("Hands-free", { exact: true }).click();
    await page.getByTestId("voice-ready").click();
    await expect(stage).toHaveAttribute("data-mode", "auto");
    await mic.click();
    await expect(stage).toHaveAttribute("data-phase", "listening");
    await page.waitForTimeout(600);
    await expect(stage).toHaveAttribute("data-phase", "listening");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
