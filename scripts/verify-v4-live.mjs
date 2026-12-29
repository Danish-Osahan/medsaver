import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";

const require = createRequire(import.meta.url);
const { chromium } = require("/tmp/pw-runner/node_modules/playwright");

const BASE = "https://medsaver.netlify.app";
const SHOT_DIR = "/workspace/medsaver-dev/docs/screenshots";
const MEDIA_DIR = "/workspace/medsaver-dev/docs/media";
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.mkdirSync(MEDIA_DIR, { recursive: true });

const errors = [];
const checks = [];

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  });

  async function auditRoute(route, theme, viewport, actionFn) {
    const context = await browser.newContext({
      viewport,
      colorScheme: theme,
    });
    const page = await context.newPage();
    const routeErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") routeErrors.push("console.error: " + msg.text());
    });
    page.on("pageerror", (err) => {
      routeErrors.push("pageerror: " + err.message);
    });

    await page.addInitScript((t) => {
      try { localStorage.setItem("medsaver_theme_v1", t); } catch {}
    }, theme);

    const url = BASE + route;
    const resp = await page.goto(url, { waitUntil: "networkidle", timeout: 30000 }).catch((e) => {
      routeErrors.push("goto error: " + e.message);
      return null;
    });
    await page.waitForTimeout(900);

    if (actionFn) {
      await actionFn(page);
    }

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    checks.push({
      route,
      theme,
      viewport: viewport.width + "x" + viewport.height,
      status: resp ? resp.status() : 0,
      errors: routeErrors.length,
      overflow,
    });
    if (routeErrors.length > 0) {
      errors.push({ route, theme, viewport: viewport.width, routeErrors });
    }
    await context.close();
  }

  // 1. Dark Desktop (1440x900) + main screenshots
  await auditRoute("/", "dark", { width: 1440, height: 900 }, async (page) => {
    await page.waitForTimeout(1100);
    await page.screenshot({ path: path.join(SHOT_DIR, "v4-home-hero.png") });

    // Search screenshot
    const input = page.locator('input[role="combobox"]').first();
    await input.click();
    await input.fill("dolo");
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(SHOT_DIR, "v4-search.png") });
    await input.fill("");
    await page.keyboard.press("Escape");

    // Mid-scroll story screenshot (~65% through #scroll-story)
    await page.evaluate(() => {
      const el = document.getElementById("scroll-story");
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY;
        const target = top + (el.offsetHeight - window.innerHeight) * 0.68;
        window.scrollTo({ top: target, behavior: "instant" });
      }
    });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SHOT_DIR, "v4-home-midscroll.png") });
  });

  // 2. Light Desktop (1440x900) Home screenshot
  await auditRoute("/", "light", { width: 1440, height: 900 }, async (page) => {
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SHOT_DIR, "v4-light-home.png") });
  });

  // 3. Medicine page (Dark 1440 + Light 390)
  await auditRoute("/medicine/dolo-650-tablet", "dark", { width: 1440, height: 900 }, async (page) => {
    await page.waitForTimeout(1000);
    // Click 3 tablets/day preset to show live yearly savings update
    const btn3 = page.locator("button", { hasText: /3 .*\/day/i }).first();
    if (await btn3.count()) await btn3.click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(SHOT_DIR, "v4-medicine.png"), fullPage: false });
  });
  await auditRoute("/medicine/dolo-650-tablet", "light", { width: 390, height: 844 });

  // 4. Calculator pillbox (Dark 1440 + Light 390)
  await auditRoute("/calculator", "dark", { width: 1440, height: 900 }, async (page) => {
    await page.waitForTimeout(900);
    for (const label of ["Telma 40", "Pan 40", "Glycomet 500 SR"]) {
      const btn = page.locator("button", { hasText: "+ " + label }).first();
      if (await btn.count()) {
        await btn.click();
        await page.waitForTimeout(450);
      }
    }
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SHOT_DIR, "v4-calculator-pillbox.png") });
  });
  await auditRoute("/calculator", "light", { width: 390, height: 844 });

  // 5. Generic 511 (Dark 1440 + Light 390)
  await auditRoute("/generic/511", "dark", { width: 1440, height: 900 });
  await auditRoute("/generic/511", "light", { width: 390, height: 844 });

  // 6. 404 page (Dark 1440 + Light 390)
  await auditRoute("/this-salt-does-not-exist-404", "dark", { width: 1440, height: 900 }, async (page) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOT_DIR, "v4-404.png") });
  });
  await auditRoute("/this-salt-does-not-exist-404", "light", { width: 390, height: 844 });

  // 7. Mobile Home (Dark 390 + Light 390)
  await auditRoute("/", "dark", { width: 390, height: 844 });
  await auditRoute("/", "light", { width: 390, height: 844 });

  // 8. Share card PNG direct fetch & save
  const cardResp = await fetch(BASE + "/api/share-card?saved=4300&pct=59&count=3&brand=7288");
  const cardBuf = Buffer.from(await cardResp.arrayBuffer());
  fs.writeFileSync(path.join(SHOT_DIR, "v4-share-card.png"), cardBuf);
  checks.push({
    route: "/api/share-card",
    theme: "n/a",
    viewport: "1200x630",
    status: cardResp.status,
    errors: cardResp.status === 200 && cardBuf.length > 5000 ? 0 : 1,
    overflow: false,
  });

  // 9. Record short scroll-story video (webm -> mp4)
  const tmpVidDir = "/tmp/medsaver-vid";
  fs.rmSync(tmpVidDir, { recursive: true, force: true });
  fs.mkdirSync(tmpVidDir, { recursive: true });
  const vidCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    colorScheme: "dark",
    recordVideo: { dir: tmpVidDir, size: { width: 1280, height: 720 } },
  });
  const vidPage = await vidCtx.newPage();
  await vidPage.addInitScript(() => { try { localStorage.setItem("medsaver_theme_v1", "dark"); } catch {} });
  await vidPage.goto(BASE + "/", { waitUntil: "networkidle", timeout: 30000 });
  await vidPage.waitForTimeout(900);
  const storyBounds = await vidPage.evaluate(() => {
    const el = document.getElementById("scroll-story");
    if (!el) return null;
    const top = el.getBoundingClientRect().top + window.scrollY;
    return { top, scrollable: Math.max(100, el.offsetHeight - window.innerHeight) };
  });
  if (storyBounds) {
    for (let step = 0; step <= 24; step++) {
      const y = storyBounds.top + (storyBounds.scrollable * step) / 24;
      await vidPage.evaluate((yy) => window.scrollTo({ top: yy, behavior: "instant" }), y);
      await vidPage.waitForTimeout(140);
    }
    await vidPage.waitForTimeout(600);
  }
  const vidPath = await vidPage.video().path();
  await vidCtx.close();

  const mp4Out = path.join(MEDIA_DIR, "scroll-story.mp4");
  execSync(`ffmpeg -y -i "${vidPath}" -c:v libx264 -pix_fmt yuv420p -movflags +faststart -crf 24 "${mp4Out}"`, {
    stdio: "ignore",
  });
  console.log("VIDEO_MP4:", mp4Out, "SIZE:", fs.statSync(mp4Out).size);

  await browser.close();

  console.log("=== CHECKS ===");
  console.table(checks);
  fs.writeFileSync("/tmp/v4-audit.json", JSON.stringify({ checks, errors }, null, 2));
  console.log("=== TOTAL ERRORS:", errors.length, "===");
  if (errors.length > 0) console.log(JSON.stringify(errors, null, 2));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
