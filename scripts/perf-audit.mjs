import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("/tmp/pw-runner/node_modules/playwright");

const BASE = process.env.PERF_BASE_URL || "https://medsaver.netlify.app";
const OUT = process.env.PERF_OUT || "/tmp/perf-before.json";

const PROFILES = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, cpuThrottle: 1, isMobile: false },
  { name: "mobile_4x", viewport: { width: 390, height: 844 }, cpuThrottle: 4, isMobile: true },
];

async function installProbes(page) {
  await page.addInitScript(() => {
    window.__perf = {
      webglContexts: 0,
      longTasks: [],
      lcp: 0,
      cls: 0,
      inpMax: 0,
      fpsSamples: [],
    };
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      const ctx = origGetContext.call(this, type, ...args);
      if (ctx && (type === "webgl" || type === "webgl2" || type === "experimental-webgl")) {
        window.__perf.webglContexts += 1;
      }
      return ctx;
    };
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          window.__perf.longTasks.push({ start: e.startTime, duration: e.duration });
        }
      }).observe({ type: "longtask", buffered: true });
    } catch {}
    try {
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length) window.__perf.lcp = entries[entries.length - 1].startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch {}
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) window.__perf.cls += e.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {}
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.duration > window.__perf.inpMax) window.__perf.inpMax = e.duration;
        }
      }).observe({ type: "event", buffered: true, durationThreshold: 16 });
    } catch {}
  });
}

async function measureWindow(page, durationMs, actionFn) {
  // Start rAF frame-time sampler
  await page.evaluate(() => {
    window.__frames = [];
    window.__frameStop = false;
    let last = performance.now();
    function loop(now) {
      if (window.__frameStop) return;
      window.__frames.push(now - last);
      last = now;
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  });

  if (actionFn) {
    await actionFn();
  } else {
    await page.waitForTimeout(durationMs);
  }

  return await page.evaluate(() => {
    window.__frameStop = true;
    const frames = window.__frames.slice(1); // drop first delta
    if (!frames.length) return { fps: 0, p95FrameMs: 0, maxFrameMs: 0, dropped33: 0, dropped50: 0, totalFrames: 0 };
    const totalMs = frames.reduce((a, b) => a + b, 0);
    const fps = (frames.length / totalMs) * 1000;
    const sorted = [...frames].sort((a, b) => a - b);
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    const max = sorted[sorted.length - 1];
    const dropped33 = frames.filter((d) => d > 33.3).length;
    const dropped50 = frames.filter((d) => d > 50).length;
    return {
      fps: Math.round(fps * 10) / 10,
      p95FrameMs: Math.round(p95 * 10) / 10,
      maxFrameMs: Math.round(max * 10) / 10,
      dropped33,
      dropped50,
      totalFrames: frames.length,
    };
  });
}

function getMetric(metrics, name) {
  const m = metrics.find((x) => x.name === name);
  return m ? m.value : 0;
}

async function runScenario(browser, profile, route, opts = {}) {
  const context = await browser.newContext({
    viewport: profile.viewport,
    isMobile: profile.isMobile,
    hasTouch: profile.isMobile,
    deviceScaleFactor: profile.isMobile ? 2 : 2,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  if (profile.cpuThrottle > 1) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpuThrottle });
  }

  await installProbes(page);

  let jsBytesTransfer = 0;
  let jsBytesDecoded = 0;
  let jsCount = 0;
  const consoleErrors = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  cdp.on("Network.loadingFinished", () => {});
  await cdp.send("Network.enable");
  const reqTypes = new Map();
  cdp.on("Network.responseReceived", (ev) => {
    reqTypes.set(ev.requestId, { type: ev.type, url: ev.response.url });
  });
  cdp.on("Network.loadingFinished", (ev) => {
    const info = reqTypes.get(ev.requestId);
    if (info && info.type === "Script") {
      jsCount += 1;
      jsBytesTransfer += ev.encodedDataLength || 0;
    }
  });

  const t0 = Date.now();
  await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(800);
  const loadMs = Date.now() - t0;

  const mBefore = (await cdp.send("Performance.getMetrics")).metrics;

  // Idle phase
  const idleMs = opts.idleMs ?? 3000;
  const idleFps = await measureWindow(page, idleMs);

  const mAfterIdle = (await cdp.send("Performance.getMetrics")).metrics;

  // Optional scroll phase
  let scrollFps = null;
  if (opts.scroll) {
    scrollFps = await measureWindow(page, 0, async () => {
      const totalH = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      const steps = 28;
      for (let i = 1; i <= steps; i++) {
        await page.evaluate((y) => window.scrollTo(0, y), Math.round((totalH * i) / steps));
        await page.waitForTimeout(90);
      }
      await page.waitForTimeout(300);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(300);
    });
  }

  // Optional search typing phase
  let searchMetrics = null;
  if (opts.searchTyping) {
    const input = page.locator('input[role="combobox"], input[type="search"], input[placeholder*="Search"], input[placeholder*="Dolo"]').first();
    if (await input.count()) {
      await input.click();
      const sFps = await measureWindow(page, 0, async () => {
        const str = "dolo 650";
        for (const ch of str) {
          await page.keyboard.type(ch, { delay: 110 });
        }
        await page.waitForTimeout(900);
      });
      searchMetrics = sFps;
    }
  }

  const mEnd = (await cdp.send("Performance.getMetrics")).metrics;

  const domStats = await page.evaluate(() => {
    const canvases = Array.from(document.querySelectorAll("canvas"));
    const longTasks = window.__perf.longTasks;
    const tbt = longTasks.reduce((sum, t) => sum + Math.max(0, t.duration - 50), 0);
    const resJs = performance.getEntriesByType("resource")
      .filter((r) => r.initiatorType === "script" || r.name.endsWith(".js"))
      .reduce((s, r) => s + (r.decodedBodySize || 0), 0);
    return {
      webglContexts: window.__perf.webglContexts,
      canvasCount: canvases.length,
      canvasSizes: canvases.map((c) => c.width + "x" + c.height),
      lcpMs: Math.round(window.__perf.lcp),
      cls: Math.round(window.__perf.cls * 10000) / 10000,
      inpMaxMs: Math.round(window.__perf.inpMax),
      longTaskCount: longTasks.length,
      tbtMs: Math.round(tbt),
      jsDecodedKB: Math.round(resJs / 1024),
      domNodes: document.querySelectorAll("*").length,
    };
  });

  const idleTaskMs = Math.round((getMetric(mAfterIdle, "TaskDuration") - getMetric(mBefore, "TaskDuration")) * 1000);
  const idleScriptMs = Math.round((getMetric(mAfterIdle, "ScriptDuration") - getMetric(mBefore, "ScriptDuration")) * 1000);
  const totalTaskMs = Math.round(getMetric(mEnd, "TaskDuration") * 1000);
  const totalScriptMs = Math.round(getMetric(mEnd, "ScriptDuration") * 1000);
  const jsHeapMB = Math.round((getMetric(mEnd, "JSHeapUsedSize") / (1024 * 1024)) * 10) / 10;

  await context.close();

  return {
    profile: profile.name,
    route,
    loadMs,
    jsTransferKB: Math.round(jsBytesTransfer / 1024),
    jsDecodedKB: domStats.jsDecodedKB,
    jsCount,
    webglContexts: domStats.webglContexts,
    canvasCount: domStats.canvasCount,
    canvasSizes: domStats.canvasSizes,
    lcpMs: domStats.lcpMs,
    cls: domStats.cls,
    inpMaxMs: domStats.inpMaxMs,
    longTaskCount: domStats.longTaskCount,
    tbtMs: domStats.tbtMs,
    idleFps,
    idleTaskMs,
    idleScriptMs,
    scrollFps,
    searchMetrics,
    totalTaskMs,
    totalScriptMs,
    jsHeapMB,
    consoleErrors,
  };
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  });

  const results = [];
  for (const profile of PROFILES) {
    console.log("Profiling", profile.name, "/ ...");
    results.push(await runScenario(browser, profile, "/", { idleMs: 4000, scroll: true, searchTyping: true }));
    console.log("Profiling", profile.name, "/medicine/dolo-650-tablet ...");
    results.push(await runScenario(browser, profile, "/medicine/dolo-650-tablet", { idleMs: 3000, scroll: true }));
    console.log("Profiling", profile.name, "/calculator ...");
    results.push(await runScenario(browser, profile, "/calculator", { idleMs: 3000, scroll: true }));
  }

  await browser.close();
  fs.writeFileSync(OUT, JSON.stringify({ base: BASE, timestamp: new Date().toISOString(), results }, null, 2));
  console.log("Saved to", OUT);
  for (const r of results) {
    console.log(
      [
        r.profile.padEnd(9),
        r.route.padEnd(26),
        "WebGL:" + r.webglContexts,
        "Canv:" + r.canvasCount,
        "IdleFPS:" + r.idleFps.fps,
        "ScrollFPS:" + (r.scrollFps ? r.scrollFps.fps : "-"),
        "SearchFPS:" + (r.searchMetrics ? r.searchMetrics.fps : "-"),
        "IdleTask:" + r.idleTaskMs + "ms",
        "TBT:" + r.tbtMs + "ms",
        "LT:" + r.longTaskCount,
        "LCP:" + r.lcpMs + "ms",
        "JS:" + r.jsTransferKB + "KB",
        "Err:" + r.consoleErrors.length,
      ].join(" | ")
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
