import { expect, test, type Page } from "@playwright/test";

/*
 * Part 1.1 and 1.2 in mock mode (docs/part1-plan.md §1): introduction → questions one by one in one recording, paused
 * while each question and the chime play → demo Scoring… → result in the Part 2 style → retry with the goal. Nothing is
 * sent (no API call). The parts are not live (`PART_LIVE`): the real pages are 404 and the dashboard and home keep
 * saying "Tez kunda". Timings are shortened with ?timeScale (mock mode only).
 */

const SCALE = 0.05;

/**
 * The spoken introduction is real-time audio (about 17 s; timeScale doesn't shorten audio). Tests that are not about
 * it serve Question 1's short file in its place, so the part starts after a few seconds.
 */
async function shortIntro(page: Page) {
  await page.route("**/v1/intro.wav", async (route) => {
    const url = route.request().url().replace("/intro.wav", "/q1.wav").replace("/b1-part1-2-shopping/v1/q1.wav", "/b1-part1-2-shopping/v1/q4.wav");
    await route.fulfill({ response: await route.fetch({ url }) });
  });
}


const DEMO_MODE = "Namuna rejimi. Javobingiz baholanmaydi.";

function watchApi(page: Page) {
  const calls: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.pathname.startsWith("/api/")) calls.push(url.pathname);
  });
  return calls;
}

async function blackControls(page: Page) {
  return page.locator("a, button").evaluateAll((els) =>
    els
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && getComputedStyle(el).backgroundColor === "rgb(21, 21, 23)";
      })
      .map((el) => el.textContent?.trim() ?? ""),
  );
}

/** At 390 px: no horizontal scroll, no visible text under 11 px, AA contrast on every visible text, the black controls. */
async function auditPhone(page: Page, black: string[]) {
  const desktop = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.mouse.move(0, 0); // the pointer of the last click may rest on a button and change its colour
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const { smallest, failures } = await page.evaluate(() => {
    const parse = (color: string) => {
      const m = color.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return { r, g, b, a };
    };
    const lum = ({ r, g, b }: { r: number; g: number; b: number }) => {
      const lin = (v: number) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const bgOf = (el: Element | null) => {
      for (let n = el; n; n = n.parentElement) {
        const bg = parse(getComputedStyle(n).backgroundColor);
        if (bg && bg.a > 0) return bg;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    };
    let min = Infinity;
    const bad: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || !node.textContent?.trim() || el.closest("[aria-hidden=true], script, style, template, noscript, .sr-only")) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const style = getComputedStyle(el);
      const size = parseFloat(style.fontSize);
      min = Math.min(min, size);
      const l1 = lum(parse(style.color)!);
      const l2 = lum(bgOf(el));
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) bad.push(`${node.textContent.trim()} (${ratio.toFixed(2)}:1)`);
    }
    return { smallest: min, failures: bad };
  });
  expect(smallest).toBeGreaterThanOrEqual(11);
  expect(failures).toEqual([]);
  await expect.poll(() => blackControls(page)).toEqual(black); // the hover colour fades in 150 ms
  if (desktop) await page.setViewportSize(desktop);
}

/** Runs the whole part: Start, then each question (recorder paused while it plays), until the demo result opens. */
async function runPart(page: Page, first: number, count = 3) {
  const card = page.getByTestId("part1-question");
  await page.getByRole("button", { name: "Boshlash", exact: true }).click();
  for (let i = 0; i < count; i++) {
    await expect(card).toHaveAttribute("data-question-index", String(i));
    await expect(page.getByTestId("question-counter")).toHaveText(`${first + i}-savol · ${count} tadan ${i + 1}`);
    // The question plays first: nothing is being recorded.
    const step = await card.getAttribute("data-step");
    if (step === "prompt" || step === "preparing" || step === "chime") expect(await card.getAttribute("data-recorder-state")).not.toBe("recording");
    await expect(card).toHaveAttribute("data-step", "speaking", { timeout: 15_000 });
    await expect(card).toHaveAttribute("data-recorder-state", "recording");
  }
  await expect(page).toHaveURL(/\/result\?/, { timeout: 20_000 });
}

test("Part 1.1 mock: brief → three questions in one recording → Scoring… → result (Part 1.1, A2 scale, no cohesion) → retry with the goal", async ({ page }) => {
  const api = watchApi(page);
  await shortIntro(page);
  await page.goto(`/practice/speaking/a2-part1-1-daily-life?mock=1&timeScale=${SCALE}`);
  await expect(page.getByTestId("demo-label")).toHaveText(DEMO_MODE);
  await expect(page.getByText("Speaking · Part 1.1 · Mashq")).toBeVisible();
  await expect(page.getByText("har biriga 30 soniya")).toBeVisible();
  await expect(page.getByText("har biriga 5 soniya")).toBeVisible(); // Prepare: 5 s before each answer, as in the exam
  await expect(page.getByText(/Headphones are recommended/)).toBeVisible();
  // Savollar are not shown before they are asked.
  await expect(page.getByText("What is your favourite food? Why?")).toHaveCount(0);
  await auditPhone(page, ["Boshlash"]);

  await page.getByRole("button", { name: "Boshlash", exact: true }).click();
  await expect(page.getByTestId("question-text")).toHaveText("What do you usually do at the weekend?");
  await auditPhone(page, []);
  await shortIntro(page);
  await page.goto(`/practice/speaking/a2-part1-1-daily-life?mock=1&timeScale=${SCALE}`);
  await runPart(page, 1);

  await expect(page.getByRole("heading", { name: "Baholanmoqda…" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Part 1\.1 · Ball / })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("3-savol", { exact: true })).toBeVisible();
  await expect(page.getByText("Cohesion")).toHaveCount(0);
  // The approved p11_unanswered shortcut (6 Dec) replaces the generic "biggest fix" card: Q3 was not answered.
  await expect(page.getByText("Savolga javob berilmadi yoki bitta so’z bilan javob berildi")).toBeVisible();
  await auditPhone(page, ["Qayta topshirish"]);

  await page.getByRole("link", { name: /Shu maqsad bilan qayta urinish|Qayta topshirish|Qayta urinish/ }).click();
  await expect(page.getByText("Speaking · Part 1.1 · Qayta urinish")).toBeVisible();
  await expect(page.getByTestId("goal-card")).toContainText("3-savolga javob bering");
  await auditPhone(page, ["Boshlash"]);
  await page.goto(`${page.url()}&timeScale=${SCALE}`);
  await page.getByRole("button", { name: "Boshlash", exact: true }).click();
  await expect(page.getByTestId("goal-card")).toContainText("3-savolga javob bering");
  await page.goto(page.url());
  await runPart(page, 1);
  await expect(page.getByText(/Maqsadga erishildi|Hali yo’q/).first()).toBeVisible({ timeout: 20_000 });
  expect(api).toEqual([]);
});

test("Part 1.2 mock: pictures from Question 4, questions 4–6, 'talk about both pictures' on the result", async ({ page }) => {
  const api = watchApi(page);
  await shortIntro(page);
  await page.goto(`/practice/speaking/b1-part1-2-shopping?mock=1&timeScale=${SCALE}`);
  await expect(page.getByText("Speaking · Part 1.2 · Mashq")).toBeVisible();
  await expect(page.getByText("45 · 30 · 30 s")).toBeVisible();
  await expect(page.getByText("10 · 5 · 5 s")).toBeVisible(); // Prepare, as in the exam
  await expect(page.getByTestId("part1-pictures")).toHaveCount(0);
  await page.getByRole("button", { name: "Boshlash", exact: true }).click();
  await expect(page.getByTestId("part1-pictures")).toBeVisible();
  await expect(page.getByTestId("part1-pictures").getByRole("img")).toHaveCount(2);
  await auditPhone(page, []);
  await shortIntro(page);
  await page.goto(`/practice/speaking/b1-part1-2-shopping?mock=1&timeScale=${SCALE}`);
  await runPart(page, 4);
  await expect(page.getByRole("heading", { name: /^Part 1\.2 · Ball / })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("4-savol", { exact: true })).toBeVisible();
  await expect(page.getByText(/talk about both pictures/).first()).toBeVisible();
  await expect(page.getByText("Cohesion")).toBeVisible();
  await auditPhone(page, ["Qayta topshirish"]);
  expect(api).toEqual([]);
});

test("Part 1.1 starts with the spoken introduction and its sample chime, then each question gives 5 s to get ready (not recorded)", async ({ page }) => {
  const tones: number[] = [];
  await page.exposeFunction("__tone", (hz: number) => tones.push(hz));
  await page.addInitScript(() => {
    const originalStart = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (this: OscillatorNode, ...args: [number?]) {
      (window as unknown as { __tone: (hz: number) => void }).__tone(Math.round(this.frequency.value));
      return originalStart.apply(this, args);
    };
  });
  await page.goto("/practice/speaking/a2-part1-1-daily-life?mock=1");
  await page.getByRole("button", { name: "Boshlash", exact: true }).click();
  const intro = page.getByTestId("part1-intro");
  await expect(intro).toBeVisible();
  await expect(intro.getByRole("heading", { name: "Part 1.1" })).toBeVisible();
  await expect(page.getByTestId("intro-text")).toContainText("Start speaking when you hear this sound.");
  expect(tones).toEqual([]);
  await auditPhone(page, []);
  // After the introduction (real length) the sample chime plays, then Question 1.
  const card = page.getByTestId("part1-question");
  await expect(card).toBeVisible({ timeout: 40_000 });
  expect(tones.slice(0, 2)).toEqual([659, 880]);
  await expect(card).toHaveAttribute("data-step", "preparing", { timeout: 15_000 });
  await expect(card).toHaveAttribute("data-recorder-state", "inactive");
  await expect(page.getByText("tayyorlanish", { exact: true })).toBeVisible();
  await auditPhone(page, []);
  await expect(card).toHaveAttribute("data-step", "speaking", { timeout: 15_000 });
  await expect(card).toHaveAttribute("data-recorder-state", "recording");
  expect(tones.slice(0, 4)).toEqual([659, 880, 659, 880]);
});

test("a question audio that fails still plays the chime and starts the countdown", async ({ page }) => {
  await page.route("**/a2-part1-1-daily-life/v1/q2.wav", (route) => route.abort());
  await shortIntro(page);
  await page.goto(`/practice/speaking/a2-part1-1-daily-life?mock=1&timeScale=${SCALE}`);
  await page.getByRole("button", { name: "Boshlash", exact: true }).click();
  const card = page.getByTestId("part1-question");
  await expect(card).toHaveAttribute("data-question-index", "1", { timeout: 15_000 });
  await expect(page.getByTestId("audio-failed-note")).toBeVisible();
  await expect(card).toHaveAttribute("data-step", "speaking", { timeout: 15_000 });
});

test("Part 1 is not live: real pages are 404, the dashboard and home still say Tez kunda", async ({ page }) => {
  for (const id of ["a2-part1-1-daily-life", "b1-part1-2-shopping"]) {
    const response = await page.goto(`/practice/speaking/${id}`);
    expect(response?.status()).toBe(404);
  }
  await page.goto("/dashboard?mock=1");
  for (const part of ["Part 1.1", "Part 1.2"]) {
    const tile = page.getByRole("listitem").filter({ hasText: part }).first();
    await expect(tile).toContainText("Tez kunda");
  }
  await page.goto("/?mock=1");
  await expect(page.getByText("Part 1 · A1–B1").locator("..")).toContainText("Tez kunda");
});

test("Part 1.1 card opens a fresh question set from the bank, keeping the query", async ({ page }) => {
  await page.goto("/practice/speaking/a2-part1-1-questions?mock=1&timeScale=0.05");
  await expect(page).toHaveURL(/\/practice\/speaking\/a2-part1-1-set-\d{2}-\d{2}-\d{2}\?mock=1&timeScale=0\.05$/);
});
