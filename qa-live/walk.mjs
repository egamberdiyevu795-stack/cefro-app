// TEMPORARY signed-out audit walk of the live site (no sign-up, no AI scoring). Deleted after the audit.
import fs from "node:fs";
import { chromium, devices } from "playwright";
const BASE = "https://cefro-app.vercel.app";
fs.mkdirSync("qa-out", { recursive: true });
const notes = []; const note = (s) => { console.log(s); notes.push(s); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["Pixel 7"], locale: "uz-UZ", timezoneId: "Asia/Tashkent" });
const page = await ctx.newPage();
page.on("pageerror", (e) => note(`[js error] ${page.url().replace(BASE, "")}: ${String(e).slice(0, 160)}`));
const snap = async (name) => { const t = await page.evaluate(() => document.body.innerText); fs.writeFileSync(`qa-out/${name}.txt`, t); await page.screenshot({ path: `qa-out/${name}.png`, fullPage: true }); return t; };
const flat = (t, n = 900) => t.replace(/\s+/g, " ").slice(0, n);
const plain = (t) => [...new Set((t.match(/\b\w*[a-zA-Z]'[a-zA-Z]\w*/g) || []).filter((w) => !/n't$|'s$|'re$|'ve$|'ll$|'m$|'d$/i.test(w)))].slice(0, 15).join(", ");
async function visit(path, name, wait = 2500) {
  const r = await page.goto(BASE + path, { waitUntil: "load" }).catch((e) => ({ status: () => String(e).slice(0, 80) }));
  await page.waitForTimeout(wait);
  const t = await snap(name);
  note(`\n### ${path} -> ${page.url().replace(BASE, "")} status=${r?.status?.()}`);
  note(`plain-apostrophes: ${plain(t) || "none"}`);
  note(flat(t));
  return t;
}
await visit("/", "home");
await visit("/nega-bepul", "nega-bepul");
await visit("/pricing", "pricing");
await visit("/practice", "practice");
await visit("/practice/mock", "mock");
await visit("/lessons", "lessons");
await visit("/dashboard", "dashboard");
await visit("/login", "login", 4000);
note(`telegram iframe on /login: ${page.frames().some((f) => /oauth\.telegram\.org/.test(f.url())) ? "YES" : "NO"}`);
await visit("/admin", "admin");
await visit("/api/health", "health", 500);
// Lessons as a new visitor: Part 1.2 first lesson -> intro -> where does "Boshladik" lead?
await visit("/learn/part-1-2-lesson-1", "learn-p12-first", 4000);
for (let i = 0; i < 25; i++) {
  const btn = page.locator("main button, button").filter({ hasText: /Davom etish|Boshladik/ }).last();
  if (!(await btn.isVisible().catch(() => false))) { await page.waitForTimeout(1500); if (!(await btn.isVisible().catch(() => false))) break; }
  const label = (await btn.innerText().catch(() => "")).trim();
  await btn.click().catch(() => {});
  await page.waitForTimeout(2500);
  if (label === "Boshladik") break;
}
await page.waitForTimeout(3000);
note(`\n### after intro "Boshladik" -> ${page.url().replace(BASE, "")}`);
await snap("after-intro");
await visit("/learn/part-1-2-lesson-1", "p12-lesson-1", 6000);
// green key phrases / purple chips on the lesson page
const colours = await page.evaluate(() => ({ purple: document.querySelectorAll('[class*="detail"]').length, green: document.querySelectorAll('[class*="success"], [class*="green"]').length }));
note(`p12 lesson1 colour elements: ${JSON.stringify(colours)}`);
await visit("/learn/part-1-1-lesson-1", "p11-lesson-1", 5000);
await visit("/learn/part-2-lesson-0", "p2-lesson-0", 5000);
await visit("/learn/part-3-lesson-1", "p3-lesson-1", 5000);
await visit("/practice/speaking/b2-part2-advice-from-someone", "part2-task", 3000);
fs.writeFileSync("qa-out/notes.txt", notes.join("\n"));
await browser.close();
