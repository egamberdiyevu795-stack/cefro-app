import { expect, test, type Page } from "@playwright/test";
import { PART_LIVE } from "../src/config/features";

/*
 * The signed-out pages (home, sign in, Hisob ochish) at 390 px (phone) and 1440 px (laptop): one black control, no text
 * under 11 px, WCAG AA text contrast, no horizontal scroll, no header menu and no navigation tabs. "Namuna natijani ko’rish" (mock mode only) opens a real demo result
 * (?mock=1). The exam-parts list follows the release switches (PART_LIVE). A signed-in visitor on home goes to the
 * dashboard.
 *
 * Also run on a production build set up like a Preview with no variables (playwright.preview.config.ts): there only the
 * mock versions (?mock=1) answer, so the real-page tests are skipped.
 */

const PREVIEW = process.env.E2E_PREVIEW === "1";
const PASSWORD = "correct horse battery staple";
const run = Date.now();

const PAGES = [
  { url: "/", heading: "Speaking imtihonidan oldin nimani tuzatish kerakligini aniq biling", black: "Bepul boshlash" },
  { url: "/login", heading: "Xush kelibsiz", black: "Kirish" },
  { url: "/register", heading: "Natijalaringizni saqlang", black: "Hisob ochish" },
] as const;

/** Visible text nodes: the smallest computed font size, and every text whose contrast with its background is below AA. */
async function textAudit(page: Page) {
  return page.evaluate(() => {
    const parse = (color: string) => {
      const m = color.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return { r, g, b, a };
    };
    const luminance = ({ r, g, b }: { r: number; g: number; b: number }) => {
      const lin = (v: number) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    /** The first opaque background behind an element (all backgrounds here are opaque tokens). */
    const background = (el: Element | null) => {
      for (let node = el; node; node = node.parentElement) {
        const bg = parse(getComputedStyle(node).backgroundColor);
        if (bg && bg.a > 0) return bg;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    };
    let smallest = Infinity;
    const failures: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || !node.textContent?.trim() || el.closest("[aria-hidden=true], script, style, template, noscript, .sr-only")) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const style = getComputedStyle(el);
      const size = parseFloat(style.fontSize);
      smallest = Math.min(smallest, size);
      const fg = parse(style.color)!;
      const l1 = luminance(fg);
      const l2 = luminance(background(el));
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) failures.push(`${node.textContent.trim()} (${ratio.toFixed(2)}:1)`);
    }
    return { smallest, failures };
  });
}

/** Visible links and buttons drawn in the near-black primary colour. */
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

/**
 * Phone first; the laptop checks the same rules on a wide screen. Forms (sign in, Hisob ochish) stay one narrow
 * centred column; home uses the laptop's width (a centred two-column page of at most 1024 px).
 */
const SIZES = [
  { name: "phone", width: 390, height: 844 },
  { name: "laptop", width: 1440, height: 900 },
] as const;

async function audit(page: Page, url: string, black: string, size: (typeof SIZES)[number]) {
  await page.setViewportSize({ width: size.width, height: size.height });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const home = url === "/";
  if (!home) {
    // One centred column of at most 448 px for the forms. The header row (wordmark, ‹) is that same column (26 Dec).
    const column = await page.locator("main").evaluate((el) => {
      const box = el.getBoundingClientRect();
      return { width: box.width, centre: box.left + box.width / 2, viewport: window.innerWidth };
    });
    expect(column.width).toBeLessThanOrEqual(448);
    expect(Math.abs(column.centre - column.viewport / 2)).toBeLessThanOrEqual(1);
    if (size.name === "laptop") {
      const header = await page.getByRole("banner").boundingBox();
      expect(header!.width).toBe(column.width);
    }
  } else {
    // The landing page (28 Dec) uses the whole width; its black button is on the first screen of a phone and a laptop.
    const start = await page.getByRole("link", { name: black }).first().boundingBox();
    expect(start!.y + start!.height).toBeLessThanOrEqual(size.height);
  }
  // Home: the same start page from the top bar, the hero and the end of the page.
  expect(await blackControls(page)).toEqual(home ? [black, black, black] : [black]);
  const { smallest, failures } = await textAudit(page);
  expect(smallest).toBeGreaterThanOrEqual(11);
  expect(failures).toEqual([]);
  // No header menu, no navigation tabs signed out.
  await expect(page.getByTestId("account-status")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Asosiy" })).toHaveCount(0);
}

// The welcome screen after sign-up (12 Dec), in mock mode (the real one needs a new account: e2e/speaking-intro.spec.ts).
for (const size of SIZES) {
  test(`/welcome?mock=1 at ${size.width} px (${size.name}): one black control, no text under 11 px, AA contrast, one centred column, no menu or tabs`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto("/welcome?mock=1");
    await expect(page.getByRole("heading", { level: 1, name: "Xush kelibsiz, Aziza! ✅" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Boshlash" })).toHaveAttribute("href", "/learn/speaking-intro?mock=1");
    await expect(page.getByTestId("welcome-later")).toHaveAttribute("href", "/dashboard?mock=1");
    await audit(page, "/welcome", "Boshlash", size);
  });
}

for (const size of SIZES) {
  for (const mock of [false, true]) {
    for (const { url, heading, black } of PAGES) {
      const address = mock ? `${url}?mock=1` : url;
      test(`${address} at ${size.width} px (${size.name}): one black control, no text under 11 px, AA contrast, one centred column (wide home on a laptop), no menu or tabs`, async ({ page }) => {
        test.skip(PREVIEW && !mock, "on a Preview with no variables the real pages are refused");
        await page.setViewportSize({ width: size.width, height: size.height });
        await page.goto(address);
        await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
        if (url !== "/") await expect(page.getByRole("button", { name: black })).toBeEnabled(); // the page is ready
        await audit(page, url, black, size);
      });
    }
  }
}

test("Namuna natijani ko’rish is mock mode only and opens the real demo result page", async ({ page }) => {
  if (!PREVIEW) {
    // Normal use: no demo link, and a demo result address without ?mock=1 is not found.
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Namuna natijani ko’rish" })).toHaveCount(0);
    expect((await page.goto("/result?demo=demo-5"))?.status()).toBe(404);
  }
  await page.goto("/?mock=1");
  await expect(page.getByRole("link", { name: "Namuna natijani ko’rish" })).toHaveAttribute("href", "/result?demo=demo-5&mock=1");
  await page.getByRole("link", { name: "Namuna natijani ko’rish" }).click();
  await expect(page).toHaveURL(/\/result\?demo=demo-5&mock=1$/);
  await expect(page.getByTestId("demo-label")).toBeVisible();
});

test("home links: Bepul boshlash and Sign in (mock mode keeps ?mock=1)", async ({ page }) => {
  for (const mock of PREVIEW ? [true] : [false, true]) {
    await page.goto(mock ? "/?mock=1" : "/");
    const q = mock ? "?mock=1" : "";
    await expect(page.getByRole("link", { name: "Bepul boshlash" }).first()).toHaveAttribute("href", `/start${q}`);
    const signIn = page.getByRole("banner").getByRole("link", { name: "Kirish" });
    await expect(signIn).toHaveAttribute("href", `/login${q}`);
    await signIn.click();
    await expect(page.getByRole("heading", { level: 1, name: "Xush kelibsiz" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Hisob ochish" })).toHaveAttribute("href", `/register${q}`);
  }
});

for (const size of SIZES) {
  test(`/start?mock=1 (${size.name}): one question, five answers, each opens the first lesson; readable, no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto("/start?mock=1");
    await expect(page.getByRole("heading", { level: 1, name: "Imtihoningizga qancha qoldi?" })).toBeVisible();
    const answers = page.locator("[data-testid^=start-]");
    await expect(answers).toHaveText(["2 haftadan kam", "1 oygacha", "1–3 oy", "3 oydan ko‘p", "Bilmayman"]);
    for (const answer of await answers.all()) {
      await expect(answer).toHaveAttribute("href", "/learn/speaking-intro?mock=1");
      const box = (await answer.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.y + box.height).toBeLessThanOrEqual(size.height); // all five on the first screen
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const { smallest, failures } = await textAudit(page);
    expect(smallest).toBeGreaterThanOrEqual(11);
    expect(failures).toEqual([]);
  });
}

test("Keyinroq on the sign-up page: there after the first lesson, not where an account is needed", async ({ page }) => {
  await page.goto("/register?mock=1&next=%2Fdashboard");
  await expect(page.getByRole("link", { name: "Keyinroq" })).toHaveAttribute("href", "/dashboard?mock=1");
  await page.goto("/register?mock=1&next=%2Fpractice%2Fmock");
  await expect(page.getByRole("button", { name: "Hisob ochish" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Keyinroq" })).toHaveCount(0);
});

for (const size of SIZES) {
  test(`the home page ends with the small grey 'Built by' line, under the status list (${size.name})`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto("/?mock=1");
    const line = page.getByTestId("built-by");
    await expect(line).toHaveText("Multileveldan C1 natija olgan ingliz tili o‘qituvchisi tomonidan UZBMB nomzodlari uchun yaratilgan.");
    const { fontSize, below, last, color } = await line.evaluate((el) => {
      const status = document.querySelector("[data-testid=exam-status]")!.getBoundingClientRect();
      const main = document.querySelector("main")!;
      const texts = [...main.querySelectorAll("*")].filter((n) => n.children.length === 0 && n.textContent?.trim());
      return {
        fontSize: parseFloat(getComputedStyle(el).fontSize),
        below: el.getBoundingClientRect().top >= status.bottom,
        last: texts[texts.length - 1] === el,
        color: getComputedStyle(el).color,
      };
    });
    expect(fontSize).toBeGreaterThanOrEqual(11);
    expect(below).toBe(true);
    expect(last).toBe(true);
    expect(color).toBe("rgb(94, 95, 100)"); // fg-muted: 5.26:1 on the page, AA (the audits above measure it too)
  });
}

test("no price, 'free' or cost claim on home, sign in or Hisob ochish", async ({ page }) => {
  for (const url of ["/?mock=1", "/login?mock=1", "/register?mock=1"]) {
    await page.goto(url);
    const text = await page.locator("body").innerText();
    expect(text, url).not.toMatch(/\bfree\b|\bprice|\bpricing|\bcost|\bpaid\b|\bpremium\b|\bso['’]?m\b|\buzs\b|[$€£]|\d\s?%/i);
  }
});

test("the exam-parts list follows the release switches (PART_LIVE), and the sign-in pages name no part", async ({ page }) => {
  await page.goto("/?mock=1");
  const status = page.getByTestId("exam-status");
  const open = [PART_LIVE["1.1"] && PART_LIVE["1.2"], PART_LIVE["2"], PART_LIVE["3"]];
  if (open.every(Boolean)) {
    await expect(status).toHaveText("Imtihon qismlariUchala qism ham ochiq.");
    await expect(page.getByText("Tez kunda")).toHaveCount(0);
  } else {
    const labels = ["Part 1 · A1–B1", "Part 2 · B2", "Part 3 · C1"];
    await expect(status.locator("dt")).toHaveText(labels);
    await expect(status.locator("dd")).toHaveText(open.map((o) => (o ? "Ochiq" : "Tez kunda")));
  }
  // The page's words (header and main) without the status list.
  const pageText = () =>
    page.evaluate(() => {
      const main = document.querySelector("main")!.cloneNode(true) as HTMLElement;
      main.querySelector("[data-testid=exam-status]")?.remove();
      return `${document.querySelector("header")!.textContent} ${main.textContent}`;
    });
  expect(await pageText()).toContain("Imtihonning to‘rt qismi");
  for (const url of ["/login?mock=1", "/register?mock=1"]) {
    await page.goto(url);
    expect(await pageText()).not.toMatch(/Part\s*\d/);
  }
});

test("mock mode: the sign-in form sends nothing", async ({ page }) => {
  const apiCalls: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/")) apiCalls.push(request.url());
  });
  await page.goto("/login?mock=1");
  await page.getByLabel("Email").fill("someone@example.com");
  await page.getByLabel("Parol").fill(PASSWORD);
  await page.getByRole("button", { name: "Kirish" }).click();
  await expect(page.getByRole("status")).toHaveText("Namuna rejimi: hech narsa yuborilmadi va hisob ishlatilmadi.");
  await expect(page).toHaveURL(/\/login\?mock=1$/);
  expect(apiCalls).toEqual([]);
});

test("a signed-in visitor who opens home goes to the dashboard; the account starts with no name, set later on the Account page", async ({ page }) => {
  test.skip(PREVIEW, "no accounts on a Preview with no variables");
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.88.${run % 250}.7` });
  await page.goto("/register");
  await expect(page.getByLabel("Ism")).toHaveCount(0);
  await page.getByLabel("Email").fill(`entry-${run}@example.com`);
  await page.getByLabel("Parol").fill(PASSWORD);
  await page.getByRole("button", { name: "Hisob ochish" }).click();
  // A new account opens the welcome screen before the first lesson (Speakingga tanishtiruv); home then sends the signed-in visitor to the dashboard.
  await expect(page).toHaveURL(/\/welcome$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("account-status")).toHaveAttribute("data-state", "authenticated");
  expect((await (await page.request.get("/api/account/me")).json()).name).toBeNull();
  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/profile");
  await expect(page.getByTestId("profile-name")).toHaveText("Kiritilmagan");
});

test("the server's name rules still hold for a sign-up request that sends a name", async ({ page }) => {
  test.skip(PREVIEW, "no accounts on a Preview with no variables");
  const headers = { "x-forwarded-for": `10.89.${run % 250}.9` };
  const refused = await page.request.post("/api/auth/sign-up/email", {
    headers,
    data: { email: `noname-${run}@example.com`, password: PASSWORD, name: "someone@example.com" },
  });
  expect(refused.status()).toBe(400);
  expect((await refused.json()).error).toMatchObject({ code: "invalid_name", message: "Email emas, ismingizni yozing." });
  expect((await (await page.request.get("/api/account/me")).json()).state).toBe("anonymous");
});

test("the landing page's student messages: move by themselves, stand still while one is open, the arrows work; no movement with reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?mock=1");
  const row = page.getByRole("group", { name: "O‘quvchilar fikri" });
  const left = () => row.evaluate((el) => el.scrollLeft);
  await expect(row.locator("figure")).toHaveCount(6);
  await row.scrollIntoViewIfNeeded();
  await expect.poll(left).toBeGreaterThan(5);
  const open = row.getByRole("button", { name: "Telegramdagi asl xabar" }).first();
  await open.evaluate((el: HTMLElement) => el.click());
  const picture = row.getByRole("img", { name: "С. yozgan Telegram xabari" });
  await expect(picture).toHaveCount(1); // its copy is hidden from screen readers
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(640);
  await page.waitForTimeout(1000); // the card comes to the middle
  const box = (await picture.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  const still = await left();
  await page.waitForTimeout(600);
  expect(await left()).toBe(still);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await row.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  expect(await left()).toBe(0);
  await page.getByRole("button", { name: "Keyingi fikrlar" }).click();
  await expect.poll(left).toBeGreaterThan(200);
});

test("the landing page's film: nothing downloaded on the first screen; near it, it loads, and the visitor can start and stop it", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/video/")) asked.push(new URL(r.url()).pathname);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/?mock=1");
  await expect(page.getByRole("button", { name: "Boshqa savol" })).toBeVisible();
  expect(asked).toEqual([]);
  const film = page.locator("video");
  await film.scrollIntoViewIfNeeded();
  await expect.poll(() => asked).toContain("/video/ilova.webp");
  // "Reduce motion": it waits for a tap.
  await expect(page.getByRole("button", { name: "Ko’rish" })).toBeVisible();
  expect(await film.evaluate((v: HTMLVideoElement) => [v.paused, v.muted, v.loop])).toEqual([true, true, true]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Ko’rish" }).click();
  await expect.poll(() => asked).toContain("/video/ilova.mp4");
});

test("the landing page: tabs show each part's example, Boshqa savol changes the question, the questions open", async ({ page }) => {
  await page.goto("/?mock=1");
  const example = page.getByTestId("landing-part");
  await expect(example).toContainText("Describe a tradition");
  for (const [tab, words] of [["Part 1.1", "Do you live in a house or a flat?"], ["Part 1.2", "What can you see in these pictures?"], ["Part 3", "own a smartphone"]] as const) {
    await page.locator(".lp-tabs label", { hasText: tab }).click();
    await expect(example).toContainText(words);
  }
  const question = page.locator(".lp-q");
  const before = await question.innerText();
  await page.getByRole("button", { name: "Boshqa savol" }).click();
  await expect(question).not.toHaveText(before);
  await page.getByText("CEFRO bepulmi?").click();
  await expect(page.getByText(/^Darslar bepul\. Ko‘proq/)).toBeVisible();
});
