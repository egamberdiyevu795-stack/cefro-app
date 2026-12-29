#!/usr/bin/env node
/**
 * Performance budget, run in CI right after `npm run build` (.github/workflows/ci.yml). It fails the build when a change
 * makes every page heavier again, so a speed fix cannot quietly come undone (owner, 13 Dec: "fix it permanently").
 *
 * Why these numbers: CEFRO's students are mostly on cheap Android phones on mobile data in Uzbekistan. Web vitals showed
 * 7-20 s to first paint; the PostHog SDK alone was 133 KB of the 287 KB (compressed) JavaScript every page loaded before
 * it worked. It now loads after the page is idle (src/features/growth/posthog-client.ts), and the first load is ~154 KB.
 *
 * What it checks, on the static pages (they need no database or secrets, and every page shares their JavaScript):
 *  1. The JavaScript a modern browser downloads to start the page, compressed, stays under JS_BUDGET.
 *  2. None of it is the PostHog SDK (it must stay lazy).
 *  3. The HTML itself, compressed, stays under HTML_BUDGET.
 *  4. No browser file imports "posthog-js" itself (only posthog-client.ts may, with a dynamic import).
 *
 * Raising a budget is allowed, on purpose: change the number here, with a comment saying what was added and why it is worth
 * the seconds it costs on a slow phone.
 */
import { spawn } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

/** KB, gzip. 13 Dec: 154 KB after making PostHog lazy (was 287 KB). */
const JS_BUDGET_KB = 175;
/** KB, gzip. 15 Dec: about 43 KB for the home page with the stylesheet inlined (faster first paint on Android than a separate file, measured).
 * 27 Dec: 57 for a few hours, back to 55: developer-only styles no longer go out with every page (globals.css), Home is 53.1.
 * 29 Dec: 56. Home is 55.2 with the film of the app (Umid's request): 0.2 KB of markup; the film itself loads only when near.
 * Later that day: 58. Home is 56.9 with six students' own words (Umid's request); their pictures load only on a tap. */
const HTML_BUDGET_KB = 58;
const PAGES = ["/", "/nega-bepul"];
/**
 * KB, gzip. The signed-in app pages, measured in demo mode (`?mock=1`: same components, no database or secrets). 16 Dec:
 * 190-220 KB after AppShell stopped pulling in the result page, the lesson player and zod (they were 330-390 KB). A page
 * that needs more (the lesson player, a result) is not listed here.
 */
const APP_JS_BUDGET_KB = 240;
const APP_PAGES = ["/dashboard?mock=1", "/learn?mock=1", "/lessons?mock=1", "/practice?mock=1", "/pricing?mock=1", "/profile?mock=1", "/history?mock=1"];
const PORT = Number(process.env.PERF_BUDGET_PORT ?? 3199);
/** A string only the PostHog browser SDK contains. */
const POSTHOG_SDK_MARKER = "[PostHog.js]";

const failures = [];

// 4. Source rule: nothing in the browser bundle imports posthog-js except the lazy loader.
const ALLOWED = new Set(["src/features/growth/posthog-client.ts"]);
for (const file of walk("src")) {
  if (!/\.(ts|tsx)$/.test(file) || /\.test\.tsx?$/.test(file) || file.startsWith("src/server/") || ALLOWED.has(file)) continue;
  const source = readFileSync(file, "utf8");
  if (/^\s*import\s+(?!type\b)[^;]*from\s+["']posthog-js["']/m.test(source) || /import\(\s*["']posthog-js["']\s*\)/.test(source)) {
    failures.push(`${file} imports "posthog-js". Use onPostHog() from src/features/growth/posthog-client.ts, so the SDK loads after the page.`);
  }
}

// 1-3. The built pages.
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
  stdio: ["ignore", "pipe", "pipe"],
  env: { ...process.env, NODE_ENV: "production" },
});
let serverLog = "";
server.stdout.on("data", (d) => (serverLog += d));
server.stderr.on("data", (d) => (serverLog += d));

try {
  await waitForServer();
  for (const path of [...PAGES, ...APP_PAGES]) {
    const budget = APP_PAGES.includes(path) ? APP_JS_BUDGET_KB : JS_BUDGET_KB;
    const res = await fetch(`http://localhost:${PORT}${path}`);
    if (!res.ok) {
      failures.push(`${path} answered ${res.status}`);
      continue;
    }
    const html = await res.text();
    const htmlKb = gzipSync(html).length / 1024;
    let jsBytes = 0;
    const sdkChunks = [];
    for (const [, before, src, after] of html.matchAll(/<script([^>]*)src="([^"]+)"([^>]*)>/g)) {
      if (/nomodule/i.test(before + after)) continue; // only old browsers download it
      const body = Buffer.from(await (await fetch(`http://localhost:${PORT}${src}`)).arrayBuffer());
      jsBytes += gzipSync(body).length;
      if (body.includes(POSTHOG_SDK_MARKER)) sdkChunks.push(src);
    }
    const jsKb = jsBytes / 1024;
    console.log(`${path}: first-load JavaScript ${jsKb.toFixed(1)} KB (budget ${budget}), HTML ${htmlKb.toFixed(1)} KB (budget ${HTML_BUDGET_KB}), gzip`);
    if (jsKb > budget) failures.push(`${path}: first-load JavaScript is ${jsKb.toFixed(1)} KB gzip, over the ${budget} KB budget.`);
    if (htmlKb > HTML_BUDGET_KB) failures.push(`${path}: HTML is ${htmlKb.toFixed(1)} KB gzip, over the ${HTML_BUDGET_KB} KB budget.`);
    if (sdkChunks.length) failures.push(`${path}: the PostHog SDK is in the first load (${sdkChunks.join(", ")}). It must load after the page (posthog-client.ts).`);
  }
} catch (error) {
  failures.push(`Could not measure: ${error instanceof Error ? error.message : String(error)}\n${serverLog.slice(-2000)}`);
} finally {
  server.kill("SIGTERM");
}

if (failures.length) {
  console.error(`\nPerformance budget failed (scripts/ci/perf-budget.mjs):\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log("Performance budget: OK");

async function waitForServer() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://localhost:${PORT}/nega-bepul`);
      if (res.status < 500) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("next start did not answer within 60 s");
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}
