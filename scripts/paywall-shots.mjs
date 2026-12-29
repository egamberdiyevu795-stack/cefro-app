/**
 * The example result pictures on the price page (public/paywall/), taken from the app's own demo pages. Run it again whenever
 * the result design changes, or students are shown a screen that no longer exists (Umid, 29 Dec):
 *
 *   npm run dev -- -p 3100   (in another terminal)
 *   node scripts/paywall-shots.mjs [http://localhost:3100]
 *
 * PLAYWRIGHT_CHROMIUM_PATH picks the browser, as for the browser tests.
 */
import { chromium } from "@playwright/test";
import sharp from "sharp";

const BASE = process.argv[2] ?? "http://localhost:3100";
/** 720 × 1158 files (ResultCarousel.tsx) of a phone screen 400 px wide; a shot can ask for a wider one to fit its card. */
const WIDTH = 400;
/** Demo label, menus and footer say nothing about the result; the caption under the pictures says "Namuna natija". */
const HIDE = '[data-testid="demo-label"], nav, header, footer, nextjs-portal { display: none !important } html { scrollbar-width: none }';

const MOCK = "/practice/mock/demo-mock?mock=1&reja=5-4-3-3";
const SHOTS = [
  { file: "natija-ball", path: MOCK, top: '[data-testid="mock-level"]', width: 440 },
  { file: "natija-qismlar", path: MOCK, top: 'section:has([data-testid="mock-parts"])' },
  { file: "natija-part2", path: "/result?demo=answer.b2-part2-a-tradition&mock=1", top: "main section" },
];

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH });
for (const shot of SHOTS) {
  const width = shot.width ?? WIDTH;
  const scale = 720 / width;
  const page = await browser.newPage({ viewport: { width, height: Math.ceil(1158 / scale) }, deviceScaleFactor: scale });
  await page.goto(BASE + shot.path, { waitUntil: "load" });
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(1500);
  // The demo answers have no sound, so no pronunciation; a real answer's is checked.
  await page.getByText("Bu urinishda talaffuz tekshirilmadi.").evaluateAll((els) => els.forEach((el) => el.remove()));
  await page.evaluate((selector) => window.scrollTo(0, document.querySelector(selector).getBoundingClientRect().top + window.scrollY - 16), shot.top);
  await page.waitForTimeout(300);
  const png = await page.screenshot();
  await sharp(png).resize(720, 1158, { fit: "cover", position: "top" }).webp({ quality: 82 }).toFile(`public/paywall/${shot.file}.webp`);
  await page.close();
}
await browser.close();
