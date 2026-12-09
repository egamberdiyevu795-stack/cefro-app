import fs from "node:fs";
import { chromium, devices } from "playwright";
const BASE = "https://cefro-app.vercel.app";
fs.mkdirSync("qa-out", { recursive: true });
const notes = []; const note = (s) => { console.log(s); notes.push(s); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["Pixel 7"], locale: "uz-UZ", timezoneId: "Asia/Tashkent" });
const page = await ctx.newPage();
page.on("pageerror", (e) => note(`[js error] ${page.url().replace(BASE, "")}: ${String(e).slice(0, 160)}`));
const text = async (name) => { const t = await page.evaluate(() => document.body.innerText); fs.writeFileSync(`qa-out/${name}.txt`, t); await page.screenshot({ path: `qa-out/${name}.png`, fullPage: true }); return t; };
for (const u of ["/login", "/register", "/telegram"]) {
  await page.goto(BASE + u, { waitUntil: "load" }); await page.waitForTimeout(4000);
  const frames = page.frames().map((f) => f.url()).filter((x) => /oauth\.telegram\.org/.test(x));
  const authUrl = await page.locator("script[data-auth-url]").getAttribute("data-auth-url").catch(() => null);
  note(`[telegram] ${u}: iframe=${frames.length ? "YES" : "NO"} auth-url=${authUrl}`);
  await text(`tg${u.replace("/", "-")}`);
}
const r = await page.goto(BASE + "/telegram/callback?next=%2Fdashboard&state=x&id=1&auth_date=1&hash=" + "a".repeat(64), { waitUntil: "load" }); await page.waitForTimeout(3000);
note(`[callback] status=${r.status()} text=${(await text("callback-bad")).replace(/\s+/g, " ").slice(0, 300)}`);
const email = `qa-test-${Date.now()}@example.com`; note(`[account] ${email}`);
await page.goto(BASE + "/register", { waitUntil: "load" });
await page.getByLabel("Email").fill(email); await page.getByLabel("Parol").fill(`QaTest-${Date.now()}-pw`);
await page.getByRole("button", { name: "Hisob ochish" }).click();
await page.waitForURL((u) => !u.pathname.startsWith("/register"), { timeout: 30000 }).catch(() => note("still on register"));
await page.goto(BASE + "/dashboard", { waitUntil: "load" }); await page.waitForTimeout(2000);
const dash = await text("dashboard");
const first = await page.getByRole("link", { name: "Birinchi mashqingizni boshlang" }).getAttribute("href").catch(() => null);
note(`[dashboard] first button href=${first}`);
note(`[dashboard] ${dash.replace(/\s+/g, " ").slice(0, 700)}`);
await page.goto(BASE + "/practice", { waitUntil: "load" }); await page.waitForTimeout(2000);
const pr = await text("practice");
note(`[practice] ${pr.replace(/\s+/g, " ").slice(0, 500)}`);
await page.goto(BASE + "/practice/mock", { waitUntil: "load" }); await page.waitForTimeout(2000);
note(`[mock page] ${(await text("mock")).replace(/\s+/g, " ").slice(0, 700)}`);
await page.goto(BASE + "/practice/speaking/b2-part2-advice-from-someone", { waitUntil: "load" }); await page.waitForTimeout(2000);
note(`[part2] ${(await text("part2")).replace(/\s+/g, " ").slice(0, 600)}`);
fs.writeFileSync("qa-out/notes.txt", notes.join("\n"));
await browser.close();
// rerun Wed Dec  9 16:26:07 UTC 2026
