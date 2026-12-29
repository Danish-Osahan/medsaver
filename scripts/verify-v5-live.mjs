import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("/tmp/pw-runner/node_modules/playwright");

const BASE = "https://medsaver.netlify.app";
const SHOT_DIR = "/workspace/medsaver-dev/docs/screenshots";
fs.mkdirSync(SHOT_DIR, { recursive: true });

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  });

  const errors = [];

  async function shot(name, route, viewport, opts = {}) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme: opts.light ? "light" : "dark" });
    const page = await context.newPage();
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(name + " console.error: " + msg.text());
    });
    page.on("pageerror", (err) => errors.push(name + " pageerror: " + err.message));

    await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 45000 });
    await page.waitForTimeout(1200);

    if (opts.light) {
      const toggle = page.locator("button", { hasText: /light/i }).first();
      if (await toggle.count()) {
        await toggle.click();
        await page.waitForTimeout(500);
      }
    }

    if (opts.scrollToStoryPct !== undefined) {
      await page.evaluate((pct) => {
        const el = document.getElementById("scroll-story");
        if (!el) return;
        const top = el.getBoundingClientRect().top + window.scrollY;
        const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
        window.scrollTo(0, Math.round(top + scrollable * pct));
      }, opts.scrollToStoryPct);
      await page.waitForTimeout(1400);
    }

    const out = path.join(SHOT_DIR, name);
    await page.screenshot({ path: out });
    console.log("Captured", out);
    await context.close();
  }

  await shot("v5-home-hero-1440.png", "/", { width: 1440, height: 900 });
  await shot("v5-scroll-story-mid-1440.png", "/", { width: 1440, height: 900 }, { scrollToStoryPct: 0.68 });
  await shot("v5-scroll-story-end-1440.png", "/", { width: 1440, height: 900 }, { scrollToStoryPct: 0.94 });
  await shot("v5-home-light-1440.png", "/", { width: 1440, height: 900 }, { light: true });
  await shot("v5-home-hero-390.png", "/", { width: 390, height: 844 });
  await shot("v5-scroll-story-mid-390.png", "/", { width: 390, height: 844 }, { scrollToStoryPct: 0.72 });
  await shot("v5-medicine-1440.png", "/medicine/dolo-650-tablet", { width: 1440, height: 900 });
  await shot("v5-calculator-1440.png", "/calculator", { width: 1440, height: 900 });

  await browser.close();
  console.log("Total console/page errors:", errors.length);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
