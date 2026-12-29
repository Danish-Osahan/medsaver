import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("/tmp/pw-runner/node_modules/playwright");

const BASE = process.env.BASE_URL || "https://medsaver.netlify.app";
const TOKEN = fs.readFileSync(path.join(process.cwd(), ".admin-token.local"), "utf8").trim();
const SCREEN_DIR = path.join(process.cwd(), "docs", "screenshots");
fs.mkdirSync(SCREEN_DIR, { recursive: true });
fs.mkdirSync("/tmp/v7-video", { recursive: true });

const errors = [];

function attachErrorListeners(page, label) {
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`[${label} console.error] ${msg.text()}`);
  });
  page.on("pageerror", (err) => {
    errors.push(`[${label} pageerror] ${err.message}`);
  });
}

const browser = await chromium.launch({ headless: true });

try {
  // 1. Desktop Hero (1440x900)
  const ctxDesktop = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await ctxDesktop.newPage();
  attachErrorListeners(page, "desktop-home");

  await page.goto(BASE, { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(SCREEN_DIR, "v7-hero-desktop.png") });
  console.log("Saved v7-hero-desktop.png");

  // 2. Medicine page + Report Wrong Price modal E2E
  await page.goto(`${BASE}/medicine/dolo-650-tablet`, { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForTimeout(600);
  const reportBtn = page.getByRole("button", { name: /report wrong price/i });
  await reportBtn.scrollIntoViewIfNeeded();
  await reportBtn.click();
  await page.waitForSelector('[role="dialog"]', { timeout: 5000 });
  await page.fill("#report-price", "34.50");
  await page.fill("#report-note", "__v7_e2e_test__");
  await page.screenshot({ path: path.join(SCREEN_DIR, "v7-report-modal.png") });
  console.log("Saved v7-report-modal.png");

  await page.getByRole("button", { name: /submit report/i }).click();
  await page.waitForSelector("text=Report logged", { timeout: 10000 });
  console.log("Report submission E2E: PASSED (thank-you state shown)");
  await page.getByRole("button", { name: /done/i }).click();

  // 3. Check /generic/511 also has Report button
  await page.goto(`${BASE}/generic/511`, { waitUntil: "networkidle", timeout: 45000 });
  const genBtnCount = await page.getByRole("button", { name: /report wrong price/i }).count();
  console.log("Generic page report button count:", genBtnCount);
  if (genBtnCount < 1) throw new Error("Missing report button on /generic/511");

  // 4. Admin pages WITHOUT token must be locked
  await page.goto(`${BASE}/admin/reports`, { waitUntil: "networkidle", timeout: 45000 });
  const reportsLocked = await page.locator("text=Restricted Admin View").count();
  const leakedTestNote = await page.locator("text=__v7_e2e_test__").count();
  console.log("Admin /reports without token locked:", reportsLocked > 0, "leaked:", leakedTestNote);
  if (reportsLocked === 0 || leakedTestNote > 0) throw new Error("Admin /reports not properly locked!");

  await page.goto(`${BASE}/admin/stats`, { waitUntil: "networkidle", timeout: 45000 });
  const statsLocked = await page.locator("text=Restricted Admin View").count();
  console.log("Admin /stats without token locked:", statsLocked > 0);
  if (statsLocked === 0) throw new Error("Admin /stats not properly locked!");

  // 5. Admin pages WITH token
  await page.goto(`${BASE}/admin/reports?token=${encodeURIComponent(TOKEN)}`, { waitUntil: "networkidle", timeout: 45000 });
  const foundReport = await page.locator("text=__v7_e2e_test__").count();
  console.log("Admin /reports with token found test report:", foundReport > 0);
  if (foundReport === 0) throw new Error("Submitted report not visible in /admin/reports!");

  // Wait briefly for sendBeacon page views to land in DB
  await page.waitForTimeout(800);
  await page.goto(`${BASE}/admin/stats?token=${encodeURIComponent(TOKEN)}`, { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForTimeout(500);
  const statsHeading = await page.locator("text=Visitor Stats").count();
  if (statsHeading === 0) throw new Error("Admin /stats did not unlock with token!");
  await page.screenshot({ path: path.join(SCREEN_DIR, "v7-admin-stats.png"), fullPage: true });
  console.log("Saved v7-admin-stats.png");

  await ctxDesktop.close();

  // 6. Mobile Hero (390x844)
  const ctxMobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const mPage = await ctxMobile.newPage();
  attachErrorListeners(mPage, "mobile-home");
  await mPage.goto(BASE, { waitUntil: "networkidle", timeout: 45000 });
  await mPage.waitForTimeout(1000);
  await mPage.screenshot({ path: path.join(SCREEN_DIR, "v7-hero-mobile.png") });
  console.log("Saved v7-hero-mobile.png");
  await ctxMobile.close();

  // 7. Record smooth scroll-story video for README GIF (960x600)
  const ctxRec = await browser.newContext({
    viewport: { width: 960, height: 600 },
    recordVideo: { dir: "/tmp/v7-video", size: { width: 960, height: 600 } },
  });
  const rPage = await ctxRec.newPage();
  await rPage.goto(BASE, { waitUntil: "networkidle", timeout: 45000 });
  await rPage.waitForTimeout(1200);

  // Locate scroll-story section and scroll smoothly across its sticky range
  const bounds = await rPage.evaluate(() => {
    const sections = Array.from(document.querySelectorAll("section"));
    const story = sections.find((s) => s.textContent && s.textContent.includes("SCROLL DISSECTION")) || sections[1];
    const rect = story.getBoundingClientRect();
    return { top: rect.top + window.scrollY, height: rect.height };
  });

  // Jump to start of scroll story
  await rPage.evaluate((y) => window.scrollTo(0, y), Math.max(0, bounds.top));
  await rPage.waitForTimeout(700);

  const steps = 95;
  const maxScroll = Math.max(600, bounds.height - 620);
  for (let i = 0; i <= steps; i++) {
    const y = bounds.top + (maxScroll * i) / steps;
    await rPage.evaluate((pos) => window.scrollTo(0, pos), y);
    await rPage.waitForTimeout(45);
  }
  await rPage.waitForTimeout(900);

  const videoPath = await rPage.video().path();
  await ctxRec.close();
  fs.copyFileSync(videoPath, "/tmp/v7-video/scroll-raw.webm");
  console.log("Recorded scroll-story raw video:", videoPath);

  console.log("Console/Page Errors:", errors.length);
  if (errors.length > 0) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
