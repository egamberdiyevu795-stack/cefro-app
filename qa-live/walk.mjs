// One-off QA walk of the LIVE site as a brand-new student, on a phone-sized screen.
// Writes screenshots + page text + notes into qa-out/. Creates ONE clearly-marked test account
// (qa-test-<time>@example.com) and ONE scored Part 2 attempt with made-up synthetic speech.
import fs from "node:fs";
import path from "node:path";
import { chromium, devices } from "playwright";

const BASE = process.env.BASE_URL ?? "https://cefro-app.vercel.app";
const OUT = "qa-out";
const MIC = path.resolve("qa-live/answer.wav");
fs.mkdirSync(OUT, { recursive: true });
const notes = [];
const note = (s) => { console.log(s); notes.push(s); };
let shot = 0;

async function capture(page, name) {
  const n = String(++shot).padStart(2, "0");
  const file = `${n}-${name}`;
  try { await page.screenshot({ path: `${OUT}/${file}.png`, fullPage: true }); } catch (e) { note(`screenshot ${name} failed: ${e.message}`); }
  try {
    const info = await page.evaluate(() => {
      const text = document.body.innerText;
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      const wide = [];
      if (overflow > 1) for (const el of document.querySelectorAll("body *")) {
        const r = el.getBoundingClientRect();
        if (r.right > window.innerWidth + 1 && r.width > 0 && wide.length < 5) wide.push(`${el.tagName}.${(el.className || "").toString().slice(0, 60)} right=${Math.round(r.right)}`);
      }
      const small = [];
      for (const el of document.querySelectorAll("body *")) {
        if (!el.childNodes.length || ![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        const r = el.getBoundingClientRect();
        if (fs < 11 && r.width > 0 && small.length < 5) small.push(`${fs}px "${el.textContent.trim().slice(0, 40)}"`);
      }
      return { text, overflow, wide, small, title: document.title };
    });
    fs.writeFileSync(`${OUT}/${file}.txt`, `URL: ${page.url()}\nTITLE: ${info.title}\n\n${info.text}`);
    if (info.overflow > 1) note(`[layout] ${name}: page is ${info.overflow}px wider than the phone screen: ${info.wide.join(" | ")}`);
    if (info.small.length) note(`[small text] ${name}: ${info.small.join(" | ")}`);
    // Uzbek apostrophe check: o'/g' or letter'letter typed with a plain ASCII apostrophe or backtick.
    const bad = new Set();
    for (const m of info.text.matchAll(/[A-Za-z]*(?:[oOgG]['`ʻ]|[a-z]['`][a-z])[A-Za-z]*/g)) bad.add(m[0]);
    if (bad.size) note(`[apostrophe?] ${name}: ${[...bad].slice(0, 25).join(", ")}`);
    return info;
  } catch (e) { note(`text ${name} failed: ${e.message}`); return { text: "" }; }
}

async function visit(page, url, name) {
  try {
    const t0 = Date.now();
    const res = await page.goto(BASE + url, { waitUntil: "load", timeout: 45_000 });
    await page.waitForTimeout(1500);
    note(`[visit] ${url} -> ${res?.status()} in ${Date.now() - t0} ms, now ${page.url().replace(BASE, "")}`);
  } catch (e) { note(`[visit] ${url} FAILED: ${e.message.split("\n")[0]}`); }
  return capture(page, name);
}

async function step(name, fn) {
  try { await fn(); } catch (e) { note(`[STEP FAILED] ${name}: ${e.message.split("\n")[0]}`); }
}

const browser = await chromium.launch({
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${MIC}%noloop`],
});
const phone = { ...devices["Pixel 7"], permissions: ["microphone"], locale: "uz-UZ", timezoneId: "Asia/Tashkent" };
const ctx = await browser.newContext(phone);
const page = await ctx.newPage();
page.on("pageerror", (e) => note(`[js error] ${page.url().replace(BASE, "")}: ${String(e).slice(0, 200)}`));
page.on("console", (m) => { if (m.type() === "error") note(`[console error] ${page.url().replace(BASE, "")}: ${m.text().slice(0, 200)}`); });
page.on("response", async (r) => { if (r.url().includes("/api/auth/") && r.request().method() === "POST") { let b = ""; try { b = (await r.text()).slice(0, 300); } catch {} note(`[auth api] ${r.status()} ${r.url().replace(BASE, "")} ${b}`); } });
page.on("response", (r) => { if (r.status() >= 500 && r.url().startsWith(BASE)) note(`[5xx] ${r.status()} ${r.url().replace(BASE, "")}`); });

// A. Visitor pages.
for (const [u, n] of [["/", "home"], ["/practice", "practice-anon"], ["/lessons", "lessons-anon"], ["/learn", "learn-anon"], ["/nega-bepul", "nega-bepul"], ["/pricing", "pricing"], ["/credits", "credits"], ["/telegram", "telegram-anon"], ["/login", "login"], ["/register", "register"]]) await visit(page, u, n);
await step("telegram widget present", async () => {
  await page.goto(BASE + "/register", { waitUntil: "load" });
  await page.waitForTimeout(3000);
  const frames = page.frames().map((f) => f.url()).filter((u) => /telegram/.test(u));
  note(`[telegram] widget frames on /register: ${frames.length ? frames.join(", ") : "NONE"}`);
  const tg = await page.getByTestId("telegram-login").evaluate((el) => el.innerHTML.slice(0, 400)).catch(() => "no telegram-login box");
  note(`[telegram] box html: ${tg}`);
  await capture(page, "register-after-3s");
});

// B. Sign up with a clearly-test email.
const email = `qa-test-${Date.now()}@example.com`;
note(`[account] test account: ${email}`);
await step("register", async () => {
  await page.goto(BASE + "/register", { waitUntil: "load" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Parol").fill(`QaTest-${Date.now()}-pw`);
  await capture(page, "register-filled");
  const btn = page.getByRole("button", { name: "Hisob ochish" });
  note(`[register] button enabled=${await btn.isEnabled()}`);
  await btn.click();
  await page.waitForURL((u) => !u.pathname.startsWith("/register"), { timeout: 20_000 }).catch(() => note("[register] still on /register after 20 s"));
  await page.waitForTimeout(2000);
  const alerts = await page.locator("[role=alert], [role=status]").allInnerTexts().catch(() => []);
  if (alerts.length) note(`[register] messages on page: ${alerts.join(" | ")}`);
  note(`[register] landed on ${page.url().replace(BASE, "")}`);
  await capture(page, "after-register");
  const me = await (await page.request.get(BASE + "/api/account/me")).json().catch(() => ({}));
  note(`[register] /api/account/me state=${me.state}`);
});

// C. Signed-in pages.
for (const [u, n] of [["/dashboard", "dashboard-new"], ["/practice", "practice-new"], ["/history", "history-new"], ["/profile", "profile-new"], ["/settings", "settings"], ["/lessons", "lessons-new"], ["/learn", "learn-new"], ["/learn/part-3", "learn-part3"]]) await visit(page, u, n);

await step("practice topic lists", async () => {
  await page.goto(BASE + "/practice", { waitUntil: "load" });
  for (const part of ["1-1", "1-2", "2", "3"]) {
    const card = page.locator(`#part-${part}`);
    if (!(await card.count())) { note(`[practice] no card #part-${part}`); continue; }
    const fold = card.getByTestId("choose-topic");
    if (await fold.count()) await fold.first().click().catch(() => {});
  }
  await page.waitForTimeout(500);
  await capture(page, "practice-topics-open");
  const links = await page.getByTestId("task-link").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  note(`[practice] task links: ${links.length}: ${links.slice(0, 40).join(" ")}`);
});

// Other parts: open the task page only (no recording, no AI cost).
await visit(page, "/practice/random/1.1", "part1-1-random");
await visit(page, "/practice/part3", "part3-list");

// D. One scored Part 2 answer.
await step("part 2 scored answer", async () => {
  await ctx.route(/\/audio\/speaking\/(part[23]\/intro\/v\d+\/intro|part2\/[a-z0-9-]+\/v\d+\/questions)\.wav$/, (route) => {
    const rate = 22050, samples = Math.round(0.2 * rate), data = samples * 2, wav = Buffer.alloc(44 + data);
    wav.write("RIFF", 0, "ascii"); wav.writeUInt32LE(36 + data, 4); wav.write("WAVEfmt ", 8, "ascii"); wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28);
    wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36, "ascii"); wav.writeUInt32LE(data, 40);
    return route.fulfill({ status: 200, contentType: "audio/wav", body: wav });
  });
  await page.goto(BASE + "/practice/speaking/b2-part2-advice-from-someone", { waitUntil: "load" });
  await capture(page, "part2-task");
  await page.getByRole("button", { name: "Tayyorlanishni boshlash" }).click({ timeout: 20_000 });
  await page.getByRole("button", { name: "Hozir gapirishni boshlash" }).click({ timeout: 30_000 });
  await page.getByRole("button", { name: "Tugatish", exact: true }).waitFor({ timeout: 20_000 });
  await capture(page, "part2-recording");
  await page.waitForTimeout(62_000);
  await page.getByRole("button", { name: "Tugatish", exact: true }).click();
  const anyway = page.getByRole("button", { name: "Baribir tugatish" });
  if (await anyway.isVisible({ timeout: 3000 }).catch(() => false)) { note("[part2] early-finish warning shown"); await anyway.click(); }
  const t0 = Date.now();
  await page.getByRole("heading", { name: /^Part 2 · Ball [0-5] · / }).waitFor({ timeout: 240_000 });
  note(`[part2] result after ${Math.round((Date.now() - t0) / 1000)} s at ${page.url().replace(BASE, "")}`);
  await capture(page, "result-0s");
  await page.waitForTimeout(5000);
  const dialogs = await page.getByRole("dialog").count();
  note(`[popup] dialogs visible 5 s after result: ${dialogs}`);
  await capture(page, "result-5s-popup");
  if (dialogs) {
    const why = page.getByRole("dialog").getByText(/Nega bepul/);
    if (await why.count()) { await why.first().click().catch(() => {}); await page.waitForTimeout(800); await capture(page, "popup-why-free"); }
    await page.keyboard.press("Escape"); await page.waitForTimeout(800);
    const still = await page.getByRole("dialog").count();
    if (still) { const close = page.getByRole("dialog").getByRole("button").last(); await close.click().catch(() => {}); }
    await page.waitForTimeout(800);
    await capture(page, "result-after-popup");
  }
  const resultUrl = page.url();
  fs.writeFileSync(`${OUT}/result-url.txt`, resultUrl);
  // Reload: the pop-up must not come back.
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(6000);
  note(`[popup] dialogs after reload + 6 s: ${await page.getByRole("dialog").count()}`);
  await capture(page, "result-reload");
});

// E. The recommended lesson, then click through looking for the star rating.
await step("lesson from result", async () => {
  const links = await page.locator("a[href*='/learn/'], a[href*='/lessons/']").evaluateAll((as) => as.map((a) => `${a.textContent.trim().slice(0, 50)} -> ${a.getAttribute("href")}`));
  note(`[lesson] lesson links on result page: ${links.join(" | ") || "NONE"}`);
  const first = page.locator("a[href*='/learn/'], a[href*='/lessons/']").first();
  if (!(await first.count())) return;
  await first.click(); await page.waitForLoadState("load");
  await capture(page, "lesson-open");
  for (let i = 0; i < 60; i++) {
    if (await page.getByRole("radiogroup").count() || await page.getByText(/yulduz|baholang/i).count()) { note(`[lesson] rating found after ${i} clicks`); break; }
    const next = page.getByRole("button", { name: /Davom|Keyingi|Boshlash|Tayyor|Tekshirish|Tushundim|O‘tkazib|Yakunlash/ }).last();
    if (!(await next.count()) || !(await next.isEnabled().catch(() => false))) {
      // Answer a choice question if there is one.
      const opt = page.locator("button:not([disabled])").filter({ hasNotText: /Orqaga|Chiqish|Menu/ });
      if (await opt.count()) await opt.first().click().catch(() => {}); else break;
    } else await next.click().catch(() => {});
    await page.waitForTimeout(700);
    if (i % 10 === 9) await capture(page, `lesson-step-${i + 1}`);
  }
  await capture(page, "lesson-end");
});

// F. After the attempt.
for (const [u, n] of [["/history", "history-after"], ["/dashboard", "dashboard-after"], ["/profile", "profile-after"], ["/practice/speaking/b2-part2-a-tradition", "second-part2-task"]]) await visit(page, u, n);
await step("second answer lock", async () => {
  const start = page.getByRole("button", { name: "Tayyorlanishni boshlash" });
  note(`[limit] second Part 2 task start button visible=${await start.isVisible().catch(() => false)} enabled=${await start.isEnabled().catch(() => false)}`);
});
await step("invite", async () => {
  await page.goto(BASE + "/profile", { waitUntil: "load" });
  const join = await page.locator("a[href*='/join/'], input[value*='/join/']").evaluateAll((els) => els.map((e) => e.getAttribute("href") || e.value));
  const txt = await page.evaluate(() => (document.body.innerText.match(/https?:\/\/\S*join\S*/g) || []).join(" "));
  note(`[invite] join links on profile: ${join.join(" ") || "none"} ${txt}`);
  const url = join[0] || txt.split(" ")[0];
  if (url) {
    const visitor = await browser.newContext(devices["Pixel 7"]);
    const p = await visitor.newPage();
    await p.goto(url.startsWith("http") ? url : BASE + url, { waitUntil: "load" });
    note(`[invite] friend opening the link lands on ${p.url().replace(BASE, "")}`);
    await capture(p, "invite-friend-view");
    await visitor.close();
  }
});

// G. Desktop look of three pages.
const desk = await browser.newContext({ viewport: { width: 1366, height: 860 }, storageState: await ctx.storageState() });
const dp = await desk.newPage();
for (const [u, n] of [["/", "desktop-home"], ["/dashboard", "desktop-dashboard"], ["/practice", "desktop-practice"]]) await visit(dp, u, n);

fs.writeFileSync(`${OUT}/notes.txt`, notes.join("\n") + "\n");
await browser.close();
console.log("\nDONE");
