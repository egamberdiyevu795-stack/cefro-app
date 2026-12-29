import { expect, test, type Page } from "@playwright/test";
import { shortPartIntros } from "./short-intro";

/** Cefro bilan suhbat (/practice/talk): a real page of the student app, open to the owner only for now. The AI is the development mock. */

const run = process.env.E2E_RUN_ID ?? String(Date.now());
const PASSWORD = "correct horse battery staple";
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};

async function register(page: Page, address: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/register");
  await page.getByLabel("Email").fill(address);
  await page.getByLabel("Parol").fill(PASSWORD);
  await page.getByRole("button", { name: "Hisob ochish" }).click();
  await expect(page).toHaveURL(/\/welcome$/);
}
/** How flat the dot is, 0–1: he flattens with his own voice. */
const flat = (page: Page) => page.getByTestId("cefro-dot").locator("[data-dot]").evaluate((el) => 1 - Number(/scale\([\d.-]+ ([\d.-]+)\)/.exec(el.getAttribute("transform")!)?.[1] ?? 1));
const ringing = (page: Page) => page.getByTestId("cefro-dot").locator("[data-ring]").evaluateAll((all) => all.some((el) => Number(el.getAttribute("opacity")) > 0.05));

test("a visitor and a student: no card, no page, no answers", async ({ page }) => {
  expect((await page.goto("/practice/talk"))?.status()).toBe(404);
  await register(page, `voice-student-${run}@example.com`);
  for (const path of ["/dashboard", "/practice"]) {
    await page.goto(path);
    await expect(page.getByRole("navigation", { name: "Asosiy" }).first()).toBeVisible();
    await expect(page.getByTestId("voice-chat-fab")).toHaveCount(0);
  }
  expect((await page.goto("/practice/talk"))?.status()).toBe(404);
  expect((await page.goto("/practice/talk?mock=demo-mock"))?.status()).toBe(404);
  expect((await page.request.post("/api/voice-chat", { multipart: { audio: { name: "a", mimeType: "audio/webm", buffer: Buffer.alloc(200) } } })).status()).toBe(404);
  expect((await page.request.get("/api/voice-chat")).status()).toBe(404);
});

test("the owner talks to Cefro from the ordinary app", async ({ page }) => {
  test.setTimeout(240_000);
  await register(page, `voice-owner-${run}@example.com`);
  await page.goto("/dashboard");
  await expect(page.getByTestId("voice-chat-fab")).toBeVisible();
  await page.goto("/practice");
  await shot(page, "1-mashq");
  await page.getByTestId("voice-chat-fab").click();
  await expect(page).toHaveURL(/\/practice\/talk$/);
  const chat = page.getByTestId("voice-chat");
  const mic = page.getByTestId("voice-mic");
  await expect(chat).toHaveAttribute("data-phase", "idle");
  const first = await page.getByTestId("voice-question").innerText();
  await page.getByTestId("voice-other").click();
  expect(await page.getByTestId("voice-question").innerText()).not.toBe(first);
  await shot(page, "2-ready");

  // Hold, speak, let go: the server hears the recording and answers aloud.
  await mic.hover();
  await page.mouse.down();
  await expect(chat).toHaveAttribute("data-phase", "listening");
  await expect(page.getByTestId("cefro-dot").locator("[data-hand]")).toHaveAttribute("opacity", "1");
  expect(await ringing(page)).toBe(false);
  await page.waitForTimeout(1500);
  await shot(page, "3-listening");
  await page.mouse.up();
  await expect(page.getByTestId("voice-student")).toContainText("My friend gave me advice number 1"); // what he heard
  await expect(chat).toHaveAttribute("data-phase", "speaking");
  await expect(page.getByTestId("voice-cefro")).toContainText("Sinov javobi 1.");
  await expect(page.getByTestId("voice-cefro")).not.toContainText("<"); // the voice's tags are not read
  await expect.poll(() => flat(page), { intervals: [50] }).toBeGreaterThan(0.12);
  await shot(page, "4-speaking");

  // Pressing while he speaks stops him; a short tap keeps listening until the next tap; he remembers the talk.
  await mic.click();
  await expect(chat).toHaveAttribute("data-phase", "listening");
  await page.waitForTimeout(900);
  await mic.click();
  await expect(page.getByTestId("voice-cefro").last()).toContainText("Sinov javobi 2.");
  await expect(chat).toHaveAttribute("data-phase", "idle"); // his voice ended by itself

  // The keyboard holds the button too, and "Boshidan" cancels the answer on its way.
  await mic.focus();
  await page.keyboard.down("Space");
  await expect(chat).toHaveAttribute("data-phase", "listening");
  await page.waitForTimeout(600);
  await page.keyboard.up("Space");
  await page.getByTestId("voice-restart").click();
  await page.waitForTimeout(2000);
  await expect(chat).toHaveAttribute("data-phase", "idle");
  await expect(page.getByTestId("voice-student")).toHaveCount(0);
  await expect(page.getByTestId("voice-cefro")).toHaveCount(0);

  // The line fails: said plainly, and the next try works.
  await page.route("**/api/voice-chat", (route) => route.abort());
  await mic.click();
  await page.waitForTimeout(700);
  await mic.click();
  await expect(page.getByTestId("voice-line")).toContainText("Cefro javob bera olmadi");
  await page.unroute("**/api/voice-chat");

  // A limit is told when the page opens, before anybody speaks for nothing.
  await page.route("**/api/voice-chat*", (route) => route.fulfill({ status: 429, json: { error: { code: "voice_day_limit", message: "Bugungi suhbatlar tugadi. Ertaga davom etamiz." } } }));
  await page.reload();
  await expect(page.getByTestId("voice-line")).toContainText("Bugungi suhbatlar tugadi");
  await expect(mic).toBeDisabled();
  await shot(page, "8-limit");
  await page.unroute("**/api/voice-chat*");
  await page.reload();
  await expect(mic).toBeEnabled();

  // Hands-free: after his answer he listens again by himself.
  await page.getByTestId("voice-hands").click();
  await expect(chat).toHaveAttribute("data-hands", "true");
  await mic.click();
  await page.waitForTimeout(800);
  await mic.click();
  await expect(chat).toHaveAttribute("data-phase", "speaking");
  await expect(chat).toHaveAttribute("data-phase", "listening", { timeout: 15_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("the coach after a mock: he speaks first, the student tries again, and it ends with the lesson", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Email").fill(`voice-owner-${run}@example.com`);
  await page.getByLabel("Parol").fill(PASSWORD);
  await page.getByRole("button", { name: "Kirish", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  expect((await page.goto("/practice/talk?mock=not-a-mock"))?.status()).toBe(404);
  await page.goto("/practice/talk?mock=demo-mock"); // the made-up mock
  const chat = page.getByTestId("voice-chat");
  const mic = page.getByTestId("voice-mic");
  await expect(page.getByTestId("voice-question")).toContainText("Mockdagi savolingiz");
  await expect(mic).toHaveCount(0);
  await shot(page, "5-coach-start");
  await page.getByTestId("voice-begin").click();
  await expect(chat).toHaveAttribute("data-phase", "speaking");
  await expect(page.getByTestId("voice-cefro")).toContainText("Sinov murabbiyi");
  await expect(page.getByTestId("voice-student")).toHaveCount(0); // nobody has spoken yet
  await shot(page, "6-coach-speaking");
  for (let n = 1; n <= 6; n++) {
    await mic.click();
    await expect(chat).toHaveAttribute("data-phase", "listening");
    await page.waitForTimeout(500);
    await mic.click();
    await expect(page.getByTestId("voice-cefro")).toHaveCount(n + 1, { timeout: 15_000 });
  }
  const over = page.getByTestId("voice-over");
  await expect(over).toBeVisible({ timeout: 15_000 }); // the sixth try was the last
  await expect(mic).toHaveCount(0);
  await expect(over.getByRole("link")).toHaveCount(2);
  await expect(over.getByRole("link").first()).toHaveAttribute("href", /^\/learn/);
  await shot(page, "7-coach-over");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("the coach after one part on its own: the card is under the score, and the talk is about that answer", async ({ page, context }) => {
  test.setTimeout(240_000);
  await shortPartIntros(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Email").fill(`voice-owner-${run}@example.com`);
  await page.getByLabel("Parol").fill(PASSWORD);
  await page.getByRole("button", { name: "Kirish", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto("/practice/speaking/b2-part2-advice-from-someone");
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await page.getByRole("button", { name: "Hozir gapirishni boshlash" }).click();
  await expect(page.getByRole("button", { name: "Tugatish", exact: true })).toBeVisible();
  await page.waitForTimeout(2000);
  await page.getByRole("button", { name: "Tugatish", exact: true }).click();
  await page.getByRole("button", { name: "Baribir tugatish" }).click();
  await expect(page.getByRole("heading", { name: /^Part 2 · Ball [0-5] · / })).toBeVisible({ timeout: 60_000 });
  const id = page.url().split("/result/")[1].split(/[?#]/)[0];
  // Without a reload, on the page the student lands on.
  const card = page.getByTestId("voice-chat-card");
  await expect(card).toBeVisible();
  await shot(page, "9-result");
  await card.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/practice/talk\\?mock=answer-${id}`));
  await expect(page.getByTestId("voice-question")).toContainText("Savolingiz · Part 2");
  await page.getByTestId("voice-begin").click();
  await expect(page.getByTestId("voice-cefro")).toContainText("Sinov murabbiyi");
  await shot(page, "10-answer-coach");
});

test("a phone call in the middle of a talk: it stops, says so, and the next press works with sound again", async ({ page }) => {
  test.setTimeout(180_000);
  // Keep the page's speakers and microphones within reach, as a call reaches them on a phone.
  await page.addInitScript(() => {
    const w = window as unknown as { __speakers: AudioContext[]; __mics: MediaStream[] };
    w.__speakers = [];
    w.__mics = [];
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor(options?: AudioContextOptions) {
        super(options);
        w.__speakers.push(this);
      }
    };
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => {
      const stream = await ask(c);
      w.__mics.push(stream);
      return stream;
    };
  });
  await register(page, `voice-call-owner-${run}@example.com`);
  await page.goto("/practice/talk");
  const chat = page.getByTestId("voice-chat");
  const mic = page.getByTestId("voice-mic");
  await expect(chat).toHaveAttribute("data-phase", "idle");

  await mic.hover();
  await page.mouse.down();
  await expect(chat).toHaveAttribute("data-phase", "listening");
  await page.waitForTimeout(800);

  // The call: the phone takes the sound (closed for good on some phones) and ends the microphone track.
  await page.evaluate(async () => {
    const w = window as unknown as { __speakers: AudioContext[]; __mics: MediaStream[] };
    for (const track of w.__mics.flatMap((s) => s.getAudioTracks())) {
      track.stop(); // ended, as a call leaves it on some phones (stop() itself sends no event, so the call's is sent too)
      track.dispatchEvent(new Event("ended"));
    }
    await Promise.all(w.__speakers.map((s) => s.close()));
  });
  await page.mouse.up();
  await expect(chat).toHaveAttribute("data-phase", "idle");
  await expect(page.getByTestId("voice-line")).toContainText("Suhbat to’xtab qoldi");
  await expect(page.getByTestId("voice-student")).toHaveCount(0); // the cut turn is not left half-way on the screen

  // Back from the call: the next press makes a new speaker and a new microphone, and Cefro is heard.
  await page.mouse.down();
  await expect(chat).toHaveAttribute("data-phase", "listening");
  await page.waitForTimeout(1500);
  await page.mouse.up();
  await expect(chat).toHaveAttribute("data-phase", "speaking");
  await expect.poll(() => flat(page), { intervals: [50] }).toBeGreaterThan(0.12);
  const after = await page.evaluate(() => {
    const w = window as unknown as { __speakers: AudioContext[]; __mics: MediaStream[] };
    return { speakers: w.__speakers.length, running: w.__speakers.at(-1)?.state, mics: w.__mics.length };
  });
  expect(after).toEqual({ speakers: 2, running: "running", mics: 2 });
});

test("a short laptop screen: the question folds once the talk starts, and scrolling up to read is not pulled back down", async ({ page }) => {
  test.setTimeout(180_000);
  await register(page, `voice-desk-owner-${run}@example.com`);
  await page.setViewportSize({ width: 1366, height: 608 }); // the owner's laptop, 26 Dec
  await page.goto("/practice/talk");
  const chat = page.getByTestId("voice-chat");
  const mic = page.getByTestId("voice-mic");
  const list = page.getByTestId("voice-messages");
  await expect(page.getByTestId("voice-question-toggle")).toBeDisabled(); // open before the talk, nothing to fold

  const turn = async (ms: number) => {
    await mic.hover();
    await page.mouse.down();
    await expect(chat).toHaveAttribute("data-phase", "listening");
    await page.waitForTimeout(ms);
    await page.mouse.up();
  };
  await turn(1500);
  await expect(page.getByTestId("voice-question-toggle")).toHaveAttribute("aria-expanded", "false");
  expect((await page.getByTestId("voice-question").boundingBox())!.height).toBeLessThan(140);
  await expect(page.getByTestId("voice-cefro").last()).toBeInViewport({ ratio: 1 });
  await expect(chat).toHaveAttribute("data-phase", "idle", { timeout: 60_000 });
  await turn(1200);
  await expect(chat).toHaveAttribute("data-phase", "speaking");
  await shot(page, "desk-1-folded");

  // While he speaks, the student scrolls up to read: the page stays there, word after word.
  await list.evaluate((el) => (el.scrollTop = 0));
  await list.dispatchEvent("scroll");
  await page.waitForTimeout(1500);
  expect(await list.evaluate((el) => el.scrollTop)).toBeLessThan(5);

  // The question opens again with a tap.
  await page.getByTestId("voice-question-toggle").click();
  await expect(page.getByTestId("voice-question-toggle")).toHaveAttribute("aria-expanded", "true");
});
