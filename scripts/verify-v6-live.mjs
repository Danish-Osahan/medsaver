import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const require = createRequire(import.meta.url);
const { chromium } = require("/tmp/pw-runner/node_modules/playwright");

const BASE = process.env.BASE_URL || "https://medsaver.netlify.app";
const SHOTS = "/workspace/medsaver-dev/docs/screenshots";
const MEDIA = "/workspace/medsaver-dev/docs/media";
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(MEDIA, { recursive: true });

async function main() {
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  // 1. Desktop 1440 Dark + Light + Scroll Mid + Inspect in 3D check + Scroll Video
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    recordVideo: { dir: "/tmp/v6-video-raw", size: { width: 1280, height: 800 } },
  });
  const page = await ctx.newPage();

  // Track WebGL context creation & total transfer bytes
  let totalBytes = 0;
  let jsBytes = 0;
  let mediaBytes = 0;
  page.on("response", async (res) => {
    try {
      const headers = res.headers();
      const ct = headers["content-type"] || "";
      const cl = parseInt(headers["content-length"] || "0", 10);
      if (cl > 0) {
        totalBytes += cl;
        if (ct.includes("javascript")) jsBytes += cl;
        if (ct.includes("video") || ct.includes("image/webp")) mediaBytes += cl;
      }
    } catch {}
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push("[desktop console] " + msg.text());
  });
  page.on("pageerror", (err) => errors.push("[desktop pageerror] " + err.message));

  await page.addInitScript(() => {
    window.__webglCount = 0;
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      const c = orig.call(this, type, ...args);
      if (c && (type === "webgl" || type === "webgl2" || type === "experimental-webgl")) {
        window.__webglCount += 1;
      }
      return c;
    };
  });

  await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(1200);

  const webglDefault = await page.evaluate(() => window.__webglCount);
  const videoState = await page.evaluate(() => {
    const v = document.querySelector("video");
    return v ? { readyState: v.readyState, paused: v.paused, currentSrc: v.currentSrc } : null;
  });

  // Hero Dark screenshot
  await page.screenshot({ path: path.join(SHOTS, "v6-hero-dark.png") });

  // Smooth scroll through the scroll-story section (recorded in video!)
  const storyBounds = await page.evaluate(() => {
    const el = document.getElementById("scroll-story");
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: r.top + window.scrollY, height: el.offsetHeight, vh: window.innerHeight };
  });

  if (storyBounds) {
    const startY = storyBounds.top;
    const endY = storyBounds.top + Math.max(1, storyBounds.height - storyBounds.vh);
    // Scroll down to story start
    await page.evaluate((y) => window.scrollTo(0, y), startY);
    await page.waitForTimeout(900); // let progressive keyframes finish

    // Scrub smoothly across 60 steps (~3.6s)
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const y = startY + ((endY - startY) * i) / steps;
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(55);
      if (i === 34) {
        // Capture mid-scroll dissection screenshot (capsule wide open, molecule glowing)
        await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(SHOTS, "v6-scroll-mid.png") });
      }
    }
    await page.waitForTimeout(500);
  }

  const webglAfterScroll = await page.evaluate(() => window.__webglCount);

  // Scroll back to top, toggle Light Mode, capture v6-hero-light.png
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  const themeBtn = page.locator('button[aria-label*="theme" i], button[title*="theme" i], button:has-text("LIGHT"), button:has-text("DARK")').first();
  if (await themeBtn.count()) {
    await themeBtn.click();
    await page.waitForTimeout(900);
  } else {
    await page.evaluate(() => {
      document.documentElement.dataset.theme = "light";
      window.dispatchEvent(new CustomEvent("medsaver-theme-change", { detail: "light" }));
    });
    await page.waitForTimeout(900);
  }
  await page.screenshot({ path: path.join(SHOTS, "v6-hero-light.png") });

  // Switch back to dark and test "Inspect in 3D" lazy WebGL button
  if (await themeBtn.count()) {
    await themeBtn.click();
    await page.waitForTimeout(400);
  }
  const inspectBtn = page.getByRole("button", { name: /Inspect in 3D/i });
  await inspectBtn.click();
  await page.waitForTimeout(2000);
  const webglAfterInspect = await page.evaluate(() => window.__webglCount);

  const videoPath = await page.video().path();
  await ctx.close();

  // Convert recorded webm -> crisp H.264 mp4
  const outMp4 = path.join(MEDIA, "v6-scroll.mp4");
  execFileSync("ffmpeg", [
    "-y", "-i", videoPath,
    "-c:v", "libx264", "-crf", "23", "-preset", "medium",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an",
    outMp4,
  ], { stdio: "ignore" });

  // 2. Mobile 390x844 screenshot + error check
  const mCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    colorScheme: "dark",
  });
  const mPage = await mCtx.newPage();
  mPage.on("console", (msg) => {
    if (msg.type() === "error") errors.push("[mobile console] " + msg.text());
  });
  mPage.on("pageerror", (err) => errors.push("[mobile pageerror] " + err.message));
  await mPage.goto(BASE + "/", { waitUntil: "networkidle", timeout: 30000 });
  await mPage.waitForTimeout(1000);
  await mPage.screenshot({ path: path.join(SHOTS, "v6-mobile.png") });
  await mCtx.close();

  await browser.close();

  console.log(JSON.stringify({
    webglDefault,
    webglAfterScroll,
    webglAfterInspect,
    videoState,
    totalKB: Math.round(totalBytes / 1024),
    jsKB: Math.round(jsBytes / 1024),
    mediaKB: Math.round(mediaBytes / 1024),
    v6ScrollMp4KB: Math.round(fs.statSync(outMp4).size / 1024),
    errors,
  }, null, 2));

  if (errors.length > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
