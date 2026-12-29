import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("/tmp/pw-runner/node_modules/playwright");

const BASE = process.env.BASE_URL || "https://medsaver.netlify.app";
const SCREEN_DIR = path.join(process.cwd(), "docs", "screenshots");
fs.mkdirSync(SCREEN_DIR, { recursive: true });
const errors = [];
const results = [];

function attach(page, label) {
  page.on("console", (m) => { if (m.type() === "error") errors.push("[" + label + " console.error] " + m.text()); });
  page.on("pageerror", (e) => errors.push("[" + label + " pageerror] " + e.message));
}

async function inspect(page, url, label) {
  await page.goto(BASE + url, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(700);
  const nppa = page.locator('[data-testid="nppa-ceiling"]');
  const flag = page.locator('[data-testid="nppa-above-flag"]');
  const alt = page.locator('[data-testid="class-alternatives"]');
  const r = {
    label, url,
    nppa: (await nppa.count()) ? (await nppa.innerText()).replace(/\s+/g, " ").slice(0, 260) : null,
    flag: (await flag.count()) ? (await flag.innerText()).replace(/\s+/g, " ") : null,
    alternatives: (await alt.count()) ? (await alt.innerText()).replace(/\s+/g, " ").slice(0, 400) : null,
  };
  results.push(r);
  return { nppa, alt };
}

const browser = await chromium.launch({ headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  attach(page, "desktop");

  // Home: must keep 0 WebGL contexts
  await page.addInitScript(() => {
    window.__webglCount = 0;
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      const ctx = orig.call(this, type, ...rest);
      if (ctx && /webgl/i.test(String(type)) && !this.__counted) { this.__counted = true; window.__webglCount++; }
      return ctx;
    };
  });
  await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1500);
  const webgl = await page.evaluate(() => window.__webglCount);
  // count contexts more reliably by hooking is not possible after load; count canvases with webgl context attribute is not exposed.
  const canvases = await page.locator("canvas").count();
  results.push({ label: "home", canvases, webglContextsDetected: webgl });

  let s = await inspect(page, "/medicine/dolo-650-tablet", "dolo-650");
  await s.nppa.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(SCREEN_DIR, "v8-dolo-650-nppa.png") });
  await s.alt.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(SCREEN_DIR, "v8-dolo-650-alternatives.png") });

  // flag link jumps to report button
  const flagLink = page.locator('[data-testid="nppa-above-flag"] a');
  if (await flagLink.count()) {
    await flagLink.click();
    await page.waitForTimeout(500);
    results.push({ label: "flag-link", hash: await page.evaluate(() => location.hash), reportVisible: await page.locator("#report-wrong-price").isVisible() });
  }

  s = await inspect(page, "/medicine/atorva-tablet", "atorva-10-statin");
  await s.nppa.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(SCREEN_DIR, "v8-atorva-statin.png") });

  s = await inspect(page, "/medicine/omez-20mg-capsule", "omez-20-ppi");
  await s.nppa.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(SCREEN_DIR, "v8-omez-ppi.png") });

  s = await inspect(page, "/medicine/pan-40-tablet", "pan-40-ppi");
  await s.alt.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(SCREEN_DIR, "v8-pan-40-alternatives.png") });

  await inspect(page, "/medicine/rosuvas-10-tablet", "rosuvas-10-statin");
  await inspect(page, "/medicine/thyronorm-50mcg-tablet", "thyronorm-nti-hidden");
  await inspect(page, "/medicine/pan-d-capsule-pr", "pan-d-combination-hidden");
  s = await inspect(page, "/generic/511", "generic-511-paracetamol-650");
  await s.nppa.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(SCREEN_DIR, "v8-generic-511-nppa.png") });

  const dark = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const dp = await dark.newPage();
  attach(dp, "dark");
  await dp.goto(BASE + "/medicine/dolo-650-tablet", { waitUntil: "networkidle" });
  await dp.waitForTimeout(600);
  results.push({ label: "dark-theme", theme: await dp.evaluate(() => document.documentElement.dataset.theme) });
  await dp.locator('[data-testid="nppa-ceiling"]').scrollIntoViewIfNeeded();
  await dp.screenshot({ path: path.join(SCREEN_DIR, "v8-dolo-650-dark.png") });
  await dp.locator('[data-testid="class-alternatives"]').scrollIntoViewIfNeeded();
  await dp.screenshot({ path: path.join(SCREEN_DIR, "v8-dolo-650-alternatives-dark.png") });

  // light mode on Dolo
  await page.goto(BASE + "/medicine/dolo-650-tablet", { waitUntil: "networkidle" });
  await page.evaluate(() => { document.documentElement.setAttribute("data-theme", "light"); document.documentElement.classList.remove("dark"); });
  await page.locator('[data-testid="nppa-ceiling"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(SCREEN_DIR, "v8-dolo-650-light.png") });

  // mobile
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const mp = await m.newPage();
  attach(mp, "mobile");
  const ms = await inspect(mp, "/medicine/dolo-650-tablet", "mobile-dolo-650");
  await ms.alt.scrollIntoViewIfNeeded();
  await mp.screenshot({ path: path.join(SCREEN_DIR, "v8-mobile-dolo-650.png") });
} finally {
  await browser.close();
}
console.log(JSON.stringify({ results, errors }, null, 1));
if (errors.length) process.exitCode = 2;
