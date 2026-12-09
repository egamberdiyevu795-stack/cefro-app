// TEMPORARY: live Part 1.2 lesson colours check in mock mode (?mock=1 stores nothing). Deleted after the audit.
import fs from "node:fs";
import { chromium, devices } from "playwright";
const BASE = "https://cefro-app.vercel.app";
fs.mkdirSync("qa-out2", { recursive: true });
const notes = []; const note = (s) => { console.log(s); notes.push(s); };
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const ctx = await browser.newContext({ ...devices["Pixel 7"], locale: "uz-UZ", timezoneId: "Asia/Tashkent" });
const page = await ctx.newPage();
const count = () => page.evaluate(() => ({ green: document.querySelectorAll('[data-testid="p12-green"], button.bg-good').length, purple: document.querySelectorAll('[data-testid="p12-detail-chip"]').length, uz: document.body.innerText.includes("O’zbekcha") }));
for (const step of ["part-1-2-lesson-2", "part-1-2-lesson-3", "part-1-2-lesson-1"]) {
  await page.goto(`${BASE}/learn/${step}?mock=1`, { waitUntil: "load" }); await page.waitForTimeout(4000);
  let shot = false;
  for (let i = 0; i < 30; i++) {
    const c = await count();
    if ((c.green || c.purple) && !shot) {
      await page.screenshot({ path: `qa-out2/${step}-colours.png`, fullPage: true }); shot = true;
      const gloss = page.locator("button.bg-good").first();
      if (await gloss.isVisible().catch(() => false)) { await gloss.click(); await page.waitForTimeout(800); const g = await page.locator('[data-testid="p12-gloss"]').innerText().catch(() => "none"); note(`${step}: gloss on tap -> ${g.replace(/\s+/g, " ").slice(0, 120)}`); await page.screenshot({ path: `qa-out2/${step}-gloss.png`, fullPage: true }); }
    }
    note(`${step} #${i}: ${JSON.stringify(c)} ${page.url().replace(BASE, "")}`);
    const buttons = page.locator("main button:visible, button:visible");
    const n = await buttons.count();
    let clicked = false;
    for (let k = n - 1; k >= 0 && !clicked; k--) {
      const b = buttons.nth(k); const t = ((await b.innerText().catch(() => "")) || "").trim();
      if (!t || /Orqaga|Chiqish|Menu|×|Yopish|qayta/i.test(t) || (await b.isDisabled().catch(() => true))) continue;
      await b.click({ timeout: 3000 }).then(() => { clicked = true; }).catch(() => {});
    }
    if (!clicked) break;
    await page.waitForTimeout(2200);
    if (!page.url().includes(step)) break;
  }
}
fs.writeFileSync("qa-out2/notes.txt", notes.join("\n"));
await browser.close();
