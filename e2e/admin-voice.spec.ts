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
    await expect(stage).toHaveAttribute("data-phase", "idle");
    await page.getByTestId("voice-file").setInputFiles({ name: "javob.wav", mimeType: "audio/wav", buffer: tone() });
    await expect(stage).toContainText("javob.wav");
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/1-idle.png` });

    const swing = () =>
      page.getByTestId("voice-wave").locator("path").last().evaluate((el) => {
        const ys = [...el.getAttribute("d")!.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
        return Math.max(...ys) - Math.min(...ys);
      });
    await page.getByTestId("voice-start").click();
    await expect(stage).toHaveAttribute("data-phase", "listening");
    await expect(page.getByTestId("voice-line")).toHaveText(/^Yozilmoqda… 0:0\d \/ 2:00$/);
    await expect(page.getByText("javob.wav")).toHaveCount(0); // nothing of the setup in the video
    await expect.poll(swing, { intervals: [50] }).toBeGreaterThan(20); // the fake microphone beeps
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/2-listening.png` });

    await page.getByTestId("voice-stop").click();
    await expect(stage).toHaveAttribute("data-phase", "speaking");
    await expect.poll(swing, { intervals: [50] }).toBeGreaterThan(60);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/3-speaking.png` });
    await expect(stage).toHaveAttribute("data-phase", "idle"); // the file ended by itself

    await page.getByTestId("voice-start").click(); // a second take works too
    await expect(stage).toHaveAttribute("data-phase", "listening");
    await page.getByTestId("voice-stop").click();
    await expect(stage).toHaveAttribute("data-phase", "speaking");
    await page.getByTestId("voice-stop").click();
    await expect(stage).toHaveAttribute("data-phase", "idle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
