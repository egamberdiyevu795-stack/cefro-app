import { expect, test, type Page } from "@playwright/test";
import { openTopics } from "./practice-page";
import { shortPartIntros } from "./short-intro";

// The Part 2 / Part 3 spoken introductions are shortened (e2e/short-intro.ts).
test.beforeEach(async ({ context }) => {
  await shortPartIntros(context);
});

const TASK_URL = "/practice/speaking/b2-part2-advice-from-someone";
const DEMO_TEXT = "Namuna natija. Javobingiz baholanmagan.";
const DEMO_MODE_TEXT = "Namuna rejimi. Javobingiz baholanmaydi.";

/** Brief → preparation → recording → Finish. A short test answer opens the early-finish warning: "Baribir tugatish". */
async function recordAndSubmit(page: Page, speakMs = 2500) {
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Hozir gapirishni boshlash" }).click();
  await expect(page.getByRole("button", { name: "Tugatish", exact: true })).toBeVisible();
  await page.waitForTimeout(speakMs);
  await page.getByRole("button", { name: "Tugatish", exact: true }).click();
  await page.getByRole("button", { name: "Baribir tugatish" }).click();
}

/**
 * The player must know the recording's real length (Chrome's MediaRecorder WebM has no duration in its header, which
 * showed as "0:00 / 0:00"), and the recording must be playable.
 */
async function expectPlayableAudio(page: Page, minMs: number) {
  const audio = page.locator("audio").first();
  await expect
    .poll(() => audio.evaluate((el: HTMLAudioElement) => (Number.isFinite(el.duration) ? el.duration : -1)), { timeout: 15_000 })
    .toBeGreaterThan(minMs / 1000 - 1);
  expect(await audio.evaluate((el: HTMLAudioElement) => el.error)).toBeNull();
  // Audio retention: the real deletion date, 30 days after scoring (dd.mm.yy, Uzbekistan time).
  await expect(page.getByTestId("audio-retention").first()).toHaveText(
    /^Yozuvingiz \d\d\.\d\d\.\d\d da, baholangandan 30 kun keyin o’chiriladi\. Matn va fikrlar saqlanadi\.$/,
  );
}

/** The new result page's headline, e.g. "Part 2 · Ball 2 · Higher B1" (built from the stored attempt). */
const resultHeading = (page: Page) => page.getByRole("heading", { name: /^Part 2 · Ball [0-5] · (Above B2|Higher B2|Lower B2|Higher B1|Lower B1|Below B1)$/ });

test("full loop on real attempts: record, upload, evaluate (mock providers), new result page, retry with goal, comparison, history", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));

  await page.goto("/practice");
  await openTopics(page, "2");
  await page.getByRole("link", { name: /Advice from someone/ }).click();
  await expect(page.getByRole("heading", { name: "Advice from someone" })).toBeVisible();
  await expect(page.getByTestId("demo-label")).toHaveCount(0); // the real brief: no demo label

  // Attempt 1: record → upload → Scoring… → the new result page at the attempt's own address, from the stored attempt.
  await recordAndSubmit(page);
  await expect(page.getByRole("heading", { name: "Baholanmoqda…" })).toBeVisible();
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });
  await expect(page).toHaveURL(/\/result\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("development-evaluator")).toContainText("Development evaluator");
  await expect(page.getByTestId("demo-label")).toHaveCount(0); // a real result is never labelled as a demo
  // The new page's cards, and nothing from the old report.
  await expect(page.getByTestId("report-problem")).toBeVisible();
  for (const name of [/^(Savollar|3 ta savolning hammasiga javob berdingiz)$/, /^Ko’nikmalar$/, /^Javobingiz$/]) await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText("The biggest thing to fix")).toHaveCount(0);
  await expect(page.getByText(/estimated level|\/10\b|Scores by criterion/)).toHaveCount(0);
  await expect(page.getByTestId("report-say").getByTestId("phrase").first()).toBeVisible();
  await expect(page.getByText("Bu urinishda talaffuz tekshirilmadi.").first()).toBeVisible();
  await expectPlayableAudio(page, 2500); // the stored recording, from the API
  await expect(page.getByRole("button", { name: /Shu maqsad bilan qayta urinish|Qayta topshirish|Qayta urinish/ })).toHaveClass(/bg-primary/);

  // Attempt 2: the retry carries the goal through every screen, and its result says whether it was met.
  await page.getByRole("button", { name: /Shu maqsad bilan qayta urinish|Qayta topshirish|Qayta urinish/ }).click();
  await expect(page.getByTestId("goal-say").getByTestId("phrase").first()).toBeVisible(); // the sentences to memorise are the goal (27 Dec)
  await recordAndSubmit(page, 3000);
  await expect(page.getByTestId("goal-card")).toBeVisible(); // on Scoring…
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });
  const retryUrl = page.url();
  await expect(page.getByText(/^Ball [0-5] → [0-5]$/)).toBeVisible();
  await expect(page.getByText(/^·?(Maqsadga erishildi|Hali yo’q)/).first()).toBeVisible();

  // Comparison: identical mock answers must not be shown as progress.
  await page.getByRole("button", { name: "Oxirgi urinishingiz bilan solishtirish" }).click();
  await expect(page.getByRole("heading", { name: "1-urinish vs 2-urinish" })).toBeVisible();
  await expect(page.getByText(/O’tgan safardagidek|Biroz/)).toBeVisible();
  await expect(page.getByText("clearly better")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Keyingi mashq" })).toBeVisible();
  await page.getByRole("button", { name: "2-urinish natijasiga qaytish" }).click();
  await expect(resultHeading(page)).toBeVisible();

  // Reload: the result reopens at its own address, still compared with attempt 1.
  await page.goto(retryUrl);
  await expect(resultHeading(page)).toBeVisible();
  await expect(page.getByText(/^Ball [0-5] → [0-5]$/)).toBeVisible();

  // History: attempts persist and each links to its result.
  await page.goto(TASK_URL);
  await expect(page.getByRole("link", { name: /2-urinish/ })).toHaveAttribute("href", new URL(retryUrl).pathname);
  await page.getByRole("link", { name: /1-urinish/ }).click();
  await expect(page).toHaveURL(/\/result\/[0-9a-f-]{36}$/);
  await expect(resultHeading(page)).toBeVisible();

  expect(errors).toEqual([]);
});

test("a result has its own address: a reload reopens it; another browser, or an unknown id, gets the not-found screen (404)", async ({ page, browser }) => {
  await page.goto(TASK_URL);
  await recordAndSubmit(page, 1500);
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });
  const url = page.url();
  expect(url).toMatch(/\/result\/[0-9a-f-]{36}$/);

  const owner = await page.reload();
  expect(owner!.status()).toBe(200);
  await expect(resultHeading(page)).toBeVisible();

  // Someone else (another browser: its own anonymous identity) gets exactly what a missing id gets.
  const stranger = await browser.newContext();
  const other = await stranger.newPage();
  const foreign = await other.goto(url);
  expect(foreign!.status()).toBe(404);
  await expect(other.getByRole("heading", { name: "Bu sahifa topilmadi" })).toBeVisible();
  await expect(other.getByText(/Part 2 · Band/)).toHaveCount(0);
  const missing = await other.goto("/result/11111111-1111-4111-8111-111111111111");
  expect(missing!.status()).toBe(404);
  await expect(other.getByRole("heading", { name: "Bu sahifa topilmadi" })).toBeVisible();
  expect((await other.goto("/result/not-an-id"))!.status()).toBe(404);
  await stranger.close();
});

test("after the spoken introduction and its chime, the questions are read aloud, then the minute of preparation; when it ends, the two-tone chime plays (made in code), then recording starts by itself, with 'Hozir gapiring'", async ({ page }) => {
  // Log the audio context, each chime tone (a Web Audio oscillator) and the recorder, in the order they happen.
  await page.addInitScript(() => {
    const w = window as unknown as { __events: string[] };
    w.__events = [];
    const OriginalContext = window.AudioContext;
    window.AudioContext = class extends OriginalContext {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args);
        w.__events.push("audio-context");
      }
    };
    const originalStart = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (this: OscillatorNode, ...args: [number?]) {
      w.__events.push(`tone:${Math.round(this.frequency.value)}Hz`);
      this.addEventListener("ended", () => w.__events.push("tone-ended"));
      return originalStart.apply(this, args);
    };
    // The keep-awake hum (a looping buffer, not an oscillator): started by the click, stopped when the page is left.
    const originalBufferStart = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...args: [number?, number?, number?]) {
      if (this.loop) w.__events.push("hum");
      return originalBufferStart.apply(this, args);
    };
    const originalBufferStop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.stop = function (this: AudioBufferSourceNode, ...args: [number?]) {
      if (this.loop) w.__events.push("hum-stopped");
      return originalBufferStop.apply(this, args);
    };
    const originalRecord = MediaRecorder.prototype.start;
    MediaRecorder.prototype.start = function (this: MediaRecorder, ...args: [number?]) {
      w.__events.push("recorder");
      return originalRecord.apply(this, args);
    };
  });
  const audioRequests: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "media" || /\.(wav|mp3|ogg|m4a|webm)$/.test(new URL(request.url()).pathname)) audioRequests.push(request.url());
  });
  const events = () => page.evaluate(() => (window as unknown as { __events: string[] }).__events);
  const tones = (log: string[]) => log.filter((e) => e.startsWith("tone:"));

  await page.clock.install();
  await page.goto(`${TASK_URL}?mock=1`);
  // Nothing sounds, and no audio context exists, before the student presses a button.
  await expect(page.getByRole("button", { name: "Tayyorlanishni boshlash" })).toBeEnabled();
  await page.clock.fastForward(5_000);
  expect(await events()).toEqual([]);
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  // The click unlocks audio and plays the spoken introduction (its own screen; a short silent file here), then the chime
  // ("Start speaking when you hear this sound"), then the minute starts. The chime's watchdog runs on the fake clock.
  await expect(page.getByTestId("part2-intro")).toBeVisible();
  await expect(page.getByTestId("part2-intro")).toContainText("Signaldan keyin savollarni eshitasiz.");
  await expect
    .poll(async () => {
      await page.clock.fastForward(500);
      return page.getByRole("heading", { name: "Tayyorlanish" }).isVisible();
    })
    .toBe(true);
  const afterIntro = await events();
  expect(afterIntro[0]).toBe("audio-context");
  // The sound output is kept awake from the click, so the chime after the silent minute is not swallowed.
  expect(afterIntro[1]).toBe("hum");
  expect(tones(afterIntro)).toEqual(["tone:659Hz", "tone:880Hz"]);
  expect(afterIntro).not.toContain("recorder");
  const startTones = (log: string[]) => tones(log).slice(2);

  await page.clock.fastForward(58_000);
  await expect(page.getByRole("heading", { name: "Tayyorlanish" })).toBeVisible(); // not yet
  expect(startTones(await events())).toEqual([]);
  await page.clock.fastForward(2_500);
  // Two tones, low then high; only then does the recorder start (the chime's end, or its watchdog on the fake clock).
  await expect.poll(async () => startTones(await events())).toEqual(["tone:659Hz", "tone:880Hz"]);
  const during = await events();
  if (during.filter((e) => e === "tone-ended").length < 4) expect(during).not.toContain("recorder");
  await page.clock.fastForward(1_000);

  await expect(page.getByRole("button", { name: "Tugatish", exact: true })).toBeVisible();
  await expect(page.getByTestId("speak-now")).toHaveText("Hozir gapiring");
  await expect(page.getByRole("status").filter({ hasText: "Yozib olish boshlandi. Gapiring." })).toHaveCount(1);
  const log = await events();
  expect(startTones(log)).toEqual(["tone:659Hz", "tone:880Hz"]);
  // The hum ran through preparation and is still running while recording (for the time-up chime).
  expect(log.filter((e) => e.startsWith("hum"))).toEqual(["hum"]);
  expect(log.indexOf("recorder")).toBeGreaterThan(log.lastIndexOf("tone:880Hz"));
  // When the browser reports the last tone's end, the recorder started after it (never during the chime).
  const lastEnd = log.lastIndexOf("tone-ended");
  if (log.filter((e) => e === "tone-ended").length === 4) expect(log.indexOf("recorder")).toBeGreaterThan(lastEnd);
  // The sound files are the spoken introduction, then this task's questions; the chime is made in code.
  expect([...new Set(audioRequests.map((url) => new URL(url).pathname))]).toEqual([
    "/audio/speaking/part2/intro/v1/intro.wav",
    "/audio/speaking/part2/b2-part2-advice-from-someone/v3/questions.wav",
  ]);
  await page.clock.fastForward(5_000);
  await expect(page.getByTestId("speak-now")).toHaveCount(0);
});

/**
 * The task picture has loaded (a real image, not a broken one), carries the caption, and sits beside the questions
 * ("beside") or above them ("above").
 */
async function expectPicture(page: Page, layout: "beside" | "above" | "below") {
  const figure = page.getByTestId("task-picture");
  await expect(figure).toBeVisible();
  await expect(figure.getByText("Rasmni tasvirlashingiz shart emas")).toBeVisible();
  const img = figure.getByRole("img", { name: /older man .* teenage girl/ });
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  const pictureBox = (await img.boundingBox())!;
  const questionsBox = (await page.getByTestId("task-picture-layout").getByRole("list").boundingBox())!;
  expect(pictureBox.width).toBeGreaterThan(150);
  if (layout === "beside") {
    expect(pictureBox.x + pictureBox.width).toBeLessThanOrEqual(questionsBox.x); // picture on the left
    expect(Math.abs(pictureBox.y - questionsBox.y)).toBeLessThan(pictureBox.height); // same row
  } else if (layout === "above") {
    expect(pictureBox.y + pictureBox.height).toBeLessThanOrEqual(questionsBox.y); // picture above
  } else {
    expect(questionsBox.y + questionsBox.height).toBeLessThanOrEqual(pictureBox.y); // questions first
  }
}

test("the task picture loads beside the questions on every screen after the brief (desktop): preparation, recording, retry", async ({ page }) => {
  const imageResponses: number[] = [];
  page.on("response", (r) => {
    if (r.url().includes("/tasks/advice-from-someone.svg")) imageResponses.push(r.status());
  });
  await page.goto(TASK_URL);
  // As in the exam, a first practice's brief hides the questions and the picture until the student starts.
  await expect(page.getByTestId("questions-hidden")).toBeVisible();
  await expect(page.getByTestId("task-picture")).toHaveCount(0);

  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible();
  await expectPicture(page, "beside");
  expect(imageResponses).toContain(200);

  await page.getByRole("button", { name: "Hozir gapirishni boshlash" }).click();
  await expect(page.getByRole("button", { name: "Tugatish", exact: true })).toBeVisible();
  await expectPicture(page, "beside");
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Tugatish", exact: true }).click();
  await page.getByRole("button", { name: "Baribir tugatish" }).click();
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });

  await page.getByRole("button", { name: /Shu maqsad bilan qayta urinish|Qayta topshirish|Qayta urinish/ }).click();
  await expect(page.getByTestId("goal-card")).toBeVisible();
  await expectPicture(page, "beside");
});

test("on a phone the brief hides the questions, and the picture is below them while preparing", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["microphone"] });
  await shortPartIntros(context);
  const page = await context.newPage();
  await page.goto(TASK_URL);
  await expect(page.getByTestId("questions-hidden")).toBeVisible();
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible();
  await expectPicture(page, "below");
  await context.close();
});

test("microphone permission denied shows guidance", async ({ browser }) => {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
  });
  const page = await context.newPage();
  await page.goto(TASK_URL);
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await expect(page.getByText("Mikrofonga ruxsat bloklangan")).toBeVisible();
  // This device's own steps first; the other two behind one line (26 Dec).
  await expect(page.getByText("Kompyuterda")).toBeVisible();
  await expect(page.getByText("iPhone yoki iPad (Safari)")).toBeHidden();
  await page.getByText("Boshqa qurilmada").click();
  await expect(page.getByText("iPhone yoki iPad (Safari)")).toBeVisible();
  await expect(page.getByRole("button", { name: "Qayta urinish" })).toBeVisible();
  await context.close();
});

test("no microphone found, and the permission prompt state while the browser asks", async ({ browser }) => {
  const none = await browser.newContext();
  await none.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("Not found", "NotFoundError"));
  });
  let page = await none.newPage();
  await page.goto(`${TASK_URL}?mock=1`);
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await expect(page.getByText("Mikrofon topilmadi")).toBeVisible();
  await none.close();

  const asking = await browser.newContext();
  await asking.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
  });
  page = await asking.newPage();
  await page.goto(`${TASK_URL}?mock=1`);
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await expect(page.getByText("Mikrofonga ruxsat bering")).toBeVisible();
  await expect(page.getByRole("button", { name: "Tayyorlanishni boshlash" })).toHaveCount(0);
  await asking.close();
});

test("finishing very early asks first; Gapirishda davom eting goes on recording", async ({ page }) => {
  await page.goto(`${TASK_URL}?mock=1`);
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await page.getByRole("button", { name: "Hozir gapirishni boshlash" }).click();
  await page.getByRole("button", { name: "Tugatish", exact: true }).click();
  await expect(page.getByText(/^Tugatasizmi\?/)).toBeVisible();
  await page.getByRole("button", { name: "Gapirishda davom eting" }).click();
  await expect(page.getByText("Yozib olinmoqda", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tugatish", exact: true })).toBeVisible();
});

test("mock mode: the whole loop without API calls, the practised task's own demo result, and a retry's goal on every screen to 'Maqsadga erishildi'", async ({ page }) => {
  const apiCalls: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/")) apiCalls.push(r.url());
  });
  const demo = page.getByTestId("demo-label");
  // "A tradition": its demo answer leaves out question 3, so the goal is question 3 and the retry answers it.
  await page.goto("/practice/speaking/b2-part2-a-tradition?mock=1");
  await expect(demo).toHaveText(DEMO_MODE_TEXT); // the mock brief
  await recordAndSubmit(page, 1000);
  await expect(page).toHaveURL(/\/result\?demo=answer\.b2-part2-a-tradition&state=scoring&next=1&mock=1$/);
  await expect(page.getByRole("heading", { name: "Baholanmoqda…" })).toBeVisible();
  await expect(demo).toHaveText(DEMO_TEXT); // mock Scoring…
  await expect(page.getByRole("heading", { name: /^Part 2 · Ball 3 · / })).toBeVisible({ timeout: 15_000 });
  // The result is for the task practised: its title and its own question 3, missed.
  await expect(page.getByText("A tradition").first()).toBeVisible();
  await expect(page.getByText("Should young people keep old traditions in the modern world? Why?").first()).toBeVisible();
  await expect(page.getByText(/Advice from someone/)).toHaveCount(0);
  // The mock result: the label is at the top of the result card, and is not a button.
  const resultCard = page.locator('[aria-labelledby="result-title"]');
  await expect(resultCard.getByTestId("demo-label")).toHaveText(DEMO_TEXT);
  await expect(demo).toHaveCount(1);
  await expect(demo).toHaveJSProperty("tagName", "P");
  expect(await demo.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(11);

  // "Shu maqsad bilan qayta urinish" carries the goal through brief, preparation, recording and Scoring… to the result.
  await page.getByRole("link", { name: /Shu maqsad bilan qayta urinish|Qayta topshirish|Qayta urinish/ }).click();
  const goal = page.getByTestId("goal-card");
  await expect(goal).toContainText('Maqsadingiz: 3-savolga javob bering: "Should young people keep old traditions');
  await expect(demo).toHaveText(DEMO_MODE_TEXT); // the mock retry brief
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await expect(goal).toBeVisible();
  await expect(demo).toHaveText(DEMO_MODE_TEXT); // mock preparation
  await page.getByRole("button", { name: "Hozir gapirishni boshlash" }).click();
  await expect(goal).toBeVisible();
  await page.waitForTimeout(1000);
  await page.getByRole("button", { name: "Tugatish", exact: true }).click();
  await page.getByRole("button", { name: "Baribir tugatish" }).click();
  await expect(page.getByTestId("goal-card")).toBeVisible();
  await expect(page.getByText("Maqsadga erishildi")).toBeVisible({ timeout: 15_000 });
  await expect(demo).toHaveText(DEMO_TEXT); // the mock retry result
  expect(apiCalls).toEqual([]);
});

test("upload failure keeps the recording and it can be resent", async ({ page }) => {
  let blockUpload = true;
  await page.route("**/api/speaking/attempts", (route) =>
    blockUpload && route.request().method() === "POST" ? route.abort("connectionreset") : route.continue(),
  );
  await page.goto(TASK_URL);
  await recordAndSubmit(page, 1500);
  await expect(page.getByText("Yozuvingiz yuborilmadi")).toBeVisible();
  await expect(page.getByRole("link", { name: "Nusxasini yuklab olish" })).toBeVisible();
  blockUpload = false;
  await page.getByRole("button", { name: "Qayta yuborib ko’rish" }).click();
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });
});

test("a failed evaluation shows a friendly message and can be retried without re-recording", async ({ page }) => {
  // Every status read reports an evaluation failure, as the server would, until the student presses "Qayta urinish".
  // (Not just the first: in development React runs the result page's first read twice and drops one.)
  let failing = true;
  await page.route(/\/api\/speaking\/attempts\/[0-9a-f-]+\/process$/, (route) => {
    failing = false;
    return route.continue();
  });
  await page.route(/\/api\/speaking\/attempts\/[0-9a-f-]+$/, async (route) => {
    if (!failing || route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const body = await response.json();
    body.attempt = { ...body.attempt, status: "failed", failure: { stage: "evaluation", code: "evaluation_quality_rejected" }, evaluation: null };
    return route.fulfill({ response, json: body });
  });
  await page.goto(TASK_URL);
  await recordAndSubmit(page, 1500);
  await expect(page.getByText("Fikringizni tayyorlab bo’lmadi")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/quality|rejected|Error/i)).toHaveCount(0); // no technical details
  await page.getByRole("button", { name: "Qayta urinish" }).click();
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });
});

test("an attempt the server can no longer find stops polling and offers a new recording", async ({ page }) => {
  // Every status poll answers 404, as the server does for a missing (or another visitor's) attempt.
  let polls = 0;
  await page.route(/\/api\/speaking\/attempts\/[0-9a-f-]+$/, (route) => {
    if (route.request().method() !== "GET") return route.continue();
    polls++;
    return route.fulfill({ status: 404, json: { error: { code: "attempt_not_found", message: "Bu urinish topilmadi." } } });
  });
  await page.goto(TASK_URL);
  await recordAndSubmit(page, 1500);
  await expect(page.getByText("Bu javob topilmadi")).toBeVisible({ timeout: 30_000 });
  const pollsWhenShown = polls;
  await page.waitForTimeout(3000);
  expect(polls).toBe(pollsWhenShown); // polling has stopped
  await page.getByRole("button", { name: "Yangi javob yozib olish" }).click();
  await expect(page.getByRole("button", { name: "Tayyorlanishni boshlash" })).toBeVisible();
});

for (const [name, url] of [
  ["brief", `${TASK_URL}?mock=1`],
  ["retry brief", `${TASK_URL}?mock=1&retry=A2-b1-all-three&run=1`],
] as const) {
  test(`slow connection: the ${name}'s Tayyorlanishni boshlash is disabled until the page is ready, then works`, async ({ page }) => {
    await page.goto(url); // compiled once, so only the delay below is slow
    // The page's scripts are held back until the checks below are done (a fixed delay raced them on a slow machine).
    let delayed = 0;
    let releaseScripts!: () => void;
    const scriptsHeld = new Promise<void>((resolve) => (releaseScripts = resolve));
    await page.route("**/_next/static/chunks/**", async (route) => {
      delayed += 1;
      await scriptsHeld;
      await route.continue();
    });
    // "commit": return when the response starts, not when the held scripts have loaded ("domcontentloaded" waits for them).
    await page.goto(url, { waitUntil: "commit" });

    // Before the scripts run, a tap did nothing at all (no microphone prompt, no sign): now the button says so.
    const start = page.getByRole("button", { name: "Tayyorlanishni boshlash" });
    await expect(start).toBeVisible();
    await expect(start).toBeDisabled();
    if (name === "retry brief") await expect(page.getByRole("button", { name: "Maqsadsiz mashq qilish" })).toBeDisabled();
    expect(delayed).toBeGreaterThan(0);
    releaseScripts();

    await expect(start).toBeEnabled({ timeout: 30_000 });
    await page.unroute("**/_next/static/chunks/**");
    await start.click();
    await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible();
  });
}

test("mobile layout has no horizontal scroll", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["microphone"] });
  const page = await context.newPage();
  await page.goto(TASK_URL);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await context.close();
});

test("security headers are sent and nothing the app needs is blocked by them", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/content security policy|refused to/i.test(message.text())) violations.push(message.text());
  });
  page.on("pageerror", (error) => violations.push(String(error)));

  const response = await page.goto(TASK_URL);
  const headers = response!.headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["permissions-policy"]).toContain("microphone=(self)");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");

  // The API carries them too, and a practice session is issued by the server.
  const session = await page.request.post("/api/sessions");
  expect(session.status()).toBe(201);
  expect(session.headers()["x-content-type-options"]).toBe("nosniff");
  expect((await session.json()).sessionId).toMatch(/^[0-9a-f-]{36}$/);

  // The recorder, blob: audio preview and polling all work under the policy.
  await recordAndSubmit(page);
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });
  expect(violations).toEqual([]);
});

test("the browser sends its session id with the recording and its analytics events", async ({ page }) => {
  const sessionRequests: string[] = [];
  const eventBodies: { events: { sessionId?: string | null }[] }[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/sessions")) sessionRequests.push(request.method());
    if (request.url().endsWith("/api/analytics/events")) eventBodies.push(request.postDataJSON());
  });
  // Playwright cannot read multipart bodies that contain a Blob, so record the text fields as they are appended.
  await page.addInitScript(() => {
    const fields: Record<string, string> = {};
    (window as unknown as { __formFields: Record<string, string> }).__formFields = fields;
    const original = FormData.prototype.append;
    FormData.prototype.append = function (this: FormData, name: string, value: string | Blob, ...rest: [string?]) {
      if (typeof value === "string") fields[name] = value;
      return (original as (...args: unknown[]) => void).call(this, name, value, ...rest);
    } as typeof FormData.prototype.append;
  });

  await page.goto(TASK_URL);
  await recordAndSubmit(page);
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2000); // let the analytics batch flush

  // React strict mode (dev only) mounts effects twice, so more than one request is possible; the first is discarded.
  expect(sessionRequests.length).toBeGreaterThanOrEqual(1);
  expect(new Set(sessionRequests)).toEqual(new Set(["POST"]));
  const uploadSessionId = await page.evaluate(() => (window as unknown as { __formFields: Record<string, string> }).__formFields.sessionId);
  expect(uploadSessionId).toMatch(/^[0-9a-f-]{36}$/);
  const sessionIds = new Set(eventBodies.flatMap((body) => body.events.map((event) => event.sessionId)));
  expect(sessionIds).toEqual(new Set([uploadSessionId])); // every client event carries the same server-issued session
});

test("a missed question: the new result page shows it as not answered, with the model answer as the biggest fix", async ({ page }) => {
  // Rewrite the (mock) result the way a real evaluation of an answer that skips question 3 would look.
  await page.route(/\/api\/speaking\/attempts\/[0-9a-f-]+$/, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const body = await response.json();
    const result = body.attempt?.evaluation?.result;
    if (result?.kind === "multilevel") {
      result.assessment.questions[2] = {
        id: 3,
        status: "missing",
        evidence: "",
        note: "You did not say whether young people should always follow advice.",
        model_answer: "As for young people, I think they should listen to older people, but decide for themselves.",
      };
      result.scoring.biggest_fix = { kind: "question_coverage", question_id: 3 };
    }
    return route.fulfill({ response, json: body });
  });
  await page.goto(TASK_URL);
  await recordAndSubmit(page, 1500);
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });

  await expect(page.getByText("3-savol · Javob berilmadi")).toBeVisible();
  await expect(page.getByText("Javob bermadingiz")).toBeVisible();
  await expect(page.getByText("As for young people, I think they should listen to older people")).toBeVisible();
  await expect(page.getByText("You did not say whether young people should always follow advice.")).toBeVisible();
  await page.screenshot({ path: "test-results/missed-question-result.png", fullPage: true });
});

test("a retry opened by its link offers Tayyorlanishni boshlash only once its goal has loaded, and a late load never resets preparation", async ({ page }) => {
  await page.goto(TASK_URL);
  await recordAndSubmit(page);
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });
  const attemptId = page.url().split("/result/")[1];

  // Slow down only the request that loads the attempt being retried (the old race: the plain brief was clickable
  // before it, and its late arrival threw the student from preparation back to the brief).
  await page.route(`**/api/speaking/attempts/${attemptId}`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.goto(`${TASK_URL}?retry=${attemptId}`);
  await expect(page.getByTestId("retry-goal-loading")).toHaveText("Maqsadingiz yuklanmoqda…");
  await expect(page.getByRole("button", { name: "Tayyorlanishni boshlash" })).toHaveCount(0);

  await expect(page.getByTestId("goal-say").getByTestId("phrase").first()).toBeVisible(); // the sentences to memorise are the goal (27 Dec)
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click();
  await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible();
  await page.waitForTimeout(1000); // nothing may reset the screen after preparation has started
  await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hozir gapirishni boshlash" })).toBeVisible();
});

/** A real scored attempt to retry; returns its id. */
async function scoredAttempt(page: Page): Promise<string> {
  await page.goto(TASK_URL);
  await recordAndSubmit(page);
  await expect(resultHeading(page)).toBeVisible({ timeout: 60_000 });
  return page.url().split("/result/")[1];
}

const blacksInMain = (page: Page) => page.getByRole("main").locator(":is(a, button).bg-primary.text-on-primary");

test("retry goal fails to load: a message with Qayta urinish (which can load it) and Maqsadsiz boshlash", async ({ page }) => {
  const id = await scoredAttempt(page);
  let failNext = true;
  await page.route(`**/api/speaking/attempts/${id}`, async (route) => {
    if (failNext) return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "internal", message: "x" } }) });
    return route.continue();
  });

  // Failed load → the message, one black button, no Tayyorlanishni boshlash.
  await page.goto(`${TASK_URL}?retry=${id}`);
  const unavailable = page.getByTestId("retry-goal-unavailable");
  await expect(unavailable).toContainText("Maqsadingizni yuklab bo’lmadi.");
  await expect(page.getByRole("button", { name: "Tayyorlanishni boshlash" })).toHaveCount(0);
  await expect(blacksInMain(page)).toHaveCount(1);
  await expect(blacksInMain(page)).toHaveText("Qayta urinish");

  // Qayta urinish, this time it loads: the retry brief with its goal.
  failNext = false;
  await unavailable.getByRole("button", { name: "Qayta urinish" }).click();
  await expect(page.getByTestId("goal-say").getByTestId("phrase").first()).toBeVisible(); // the sentences to memorise are the goal (27 Dec)
  await expect(unavailable).toHaveCount(0);

  // Fails again → Maqsadsiz boshlash: preparation starts at once, without a goal.
  failNext = true;
  await page.goto(`${TASK_URL}?retry=${id}`);
  await expect(unavailable).toBeVisible();
  await unavailable.getByRole("button", { name: "Maqsadsiz boshlash" }).click();
  await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible();
  await expect(page.getByTestId("goal-card")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Hozir gapirishni boshlash" })).toBeVisible();
});

test("retry goal loads slowly: after 10 s a message; a late answer is still used, unless the student started without it", async ({ page }) => {
  const id = await scoredAttempt(page);
  const held: Array<() => Promise<void>> = [];
  await page.route(`**/api/speaking/attempts/${id}`, (route) => {
    held.push(() => route.continue());
  });
  await page.clock.install();

  // Still loading before 10 s, then the slow message (one black button).
  await page.goto(`${TASK_URL}?retry=${id}`);
  await expect(page.getByTestId("retry-goal-loading")).toBeVisible();
  await page.clock.fastForward(9_000);
  await expect(page.getByTestId("retry-goal-loading")).toBeVisible();
  await page.clock.fastForward(1_500);
  const unavailable = page.getByTestId("retry-goal-unavailable");
  await expect(unavailable).toContainText("Maqsadingiz yuklanishi juda uzoq davom etyapti.");
  await expect(blacksInMain(page)).toHaveCount(1);

  // The slow answer arrives after all: the goal is shown. (In development React runs effects twice, so there can be
  // more than one held request: release them all.)
  const releaseAll = async () => {
    for (const release of held.splice(0)) await release();
  };
  await expect.poll(() => held.length).toBeGreaterThan(0);
  await releaseAll();
  await expect(page.getByTestId("goal-say").getByTestId("phrase").first()).toBeVisible(); // the sentences to memorise are the goal (27 Dec)
  await expect(unavailable).toHaveCount(0);

  // Slow again → Maqsadsiz boshlash; the late answer is then ignored.
  await page.goto(`${TASK_URL}?retry=${id}`);
  await page.clock.fastForward(10_500);
  await expect(unavailable).toBeVisible();
  await unavailable.getByRole("button", { name: "Maqsadsiz boshlash" }).click();
  await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible();
  await expect.poll(() => held.length).toBeGreaterThan(0);
  await releaseAll();
  await page.waitForTimeout(500);
  await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible();
  await expect(page.getByTestId("goal-card")).toHaveCount(0);
});
