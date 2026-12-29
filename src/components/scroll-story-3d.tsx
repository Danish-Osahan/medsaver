"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { playSfx } from "@/lib/sound";

const TOTAL_FRAMES = 96;
const FRAME_W = 960;
const FRAME_H = 600;

function frameUrl(idx: number): string {
  return "/media/scroll-frames/f" + String(idx).padStart(3, "0") + ".webp";
}

/**
 * Progressive preload order:
 *  Pass 1: 13 keyframes (every 8th frame + last) -> instant full-story scrubbing (~200 KB)
 *  Pass 2: every 4th frame
 *  Pass 3: every 2nd frame
 *  Pass 4: remaining odd frames for 96-frame silky smoothness
 */
function buildProgressiveOrder(): number[] {
  const seen = new Set<number>();
  const order: number[] = [];
  const add = (i: number) => {
    if (i >= 0 && i < TOTAL_FRAMES && !seen.has(i)) {
      seen.add(i);
      order.push(i);
    }
  };
  for (let i = 0; i < TOTAL_FRAMES; i += 8) add(i);
  add(TOTAL_FRAMES - 1);
  for (let i = 4; i < TOTAL_FRAMES; i += 8) add(i);
  for (let i = 2; i < TOTAL_FRAMES; i += 4) add(i);
  for (let i = 1; i < TOTAL_FRAMES; i += 2) add(i);
  return order;
}

const STEPS = [
  {
    id: "01",
    tag: "BRANDED SEAL",
    title: "What you pay for at the counter",
    body: "Branded Dolo 650 sells at ₹2.28 per tablet — packaged in retail branding and distributor margins.",
    accent: "thermal" as const,
    targetP: 0.08,
    keyFrame: 0,
  },
  {
    id: "02",
    tag: "DISSECTION",
    title: "Crack the shell open",
    body: "Strip away the brand name and foil. Inside every tablet is one active pharmaceutical salt: Paracetamol IP 650 mg.",
    accent: "phosphor" as const,
    targetP: 0.42,
    keyFrame: 42,
  },
  {
    id: "03",
    tag: "MOLECULAR MATCH",
    title: "Identical salt. Identical strength.",
    body: "MedSaver matches exact salt composition, strength, and release form (IR/SR/ER) against the official PMBJP Jan Aushadhi catalog.",
    accent: "phosphor" as const,
    targetP: 0.70,
    keyFrame: 68,
  },
  {
    id: "04",
    tag: "VERDICT",
    title: "Same salt. 59% less.",
    body: "₹1.34 saved on every single tablet — about ₹1,467/year at 3 tablets/day on chronic or recurring courses.",
    accent: "phosphor" as const,
    targetP: 0.96,
    keyFrame: 95,
  },
];

export default function ScrollStory3D() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressPctRef = useRef<HTMLSpanElement>(null);

  const targetProgressRef = useRef(0);
  const smoothProgressRef = useRef(0);
  const framesRef = useRef<Array<HTMLImageElement | null>>(
    Array.from({ length: TOTAL_FRAMES }, () => null)
  );
  const lastDrawnKeyRef = useRef("");

  // Only discrete stage transitions (0..3) trigger React renders — ZERO setState per scroll pixel!
  const [stageIdx, setStageIdx] = useState(0);
  const [showPrices, setShowPrices] = useState(false);
  const [showVerdict, setShowVerdict] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [hasFirstFrame, setHasFirstFrame] = useState(false);

  // Helper: find nearest loaded frame to idx so scrubbing never flashes blank
  const findNearestLoaded = (idx: number): HTMLImageElement | null => {
    const frames = framesRef.current;
    if (frames[idx]) return frames[idx];
    for (let d = 1; d < TOTAL_FRAMES; d++) {
      if (idx - d >= 0 && frames[idx - d]) return frames[idx - d];
      if (idx + d < TOTAL_FRAMES && frames[idx + d]) return frames[idx + d];
    }
    return null;
  };

  // Helper: draw interpolated frame pair onto retina-sized 2D canvas
  const drawProgress = (p: number, force = false) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const exact = Math.max(0, Math.min(TOTAL_FRAMES - 1, p * (TOTAL_FRAMES - 1)));
    const idxA = Math.floor(exact);
    const idxB = Math.min(TOTAL_FRAMES - 1, idxA + 1);
    const frac = exact - idxA;

    const imgA = findNearestLoaded(idxA);
    if (!imgA) return;
    const imgB = frac > 0.04 ? framesRef.current[idxB] : null;

    const drawKey = idxA + ":" + (imgB ? Math.round(frac * 20) : 0) + ":" + canvas.width + "x" + canvas.height;
    if (!force && drawKey === lastDrawnKeyRef.current) return;
    lastDrawnKeyRef.current = drawKey;

    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    // Aspect-fit (contain) the 960x600 Cycles frame inside the canvas with crisp retina scaling
    const scale = Math.min(cw / FRAME_W, ch / FRAME_H);
    const dw = FRAME_W * scale;
    const dh = FRAME_H * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;

    ctx.globalAlpha = 1;
    ctx.drawImage(imgA, dx, dy, dw, dh);

    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 768;
    if (isDesktop && imgB && imgB !== imgA && frac > 0.04) {
      ctx.globalAlpha = frac;
      ctx.drawImage(imgB, dx, dy, dw, dh);
      ctx.globalAlpha = 1;
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const isReduced = mq.matches;
    setReduced(isReduced);
    if (isReduced) {
      setShowPrices(true);
      setShowVerdict(true);
      setStageIdx(3);
      return;
    }

    let cancelled = false;
    let preloadStarted = false;
    let animRaf = 0;
    let lastTickMs = 0;
    let lastStage = 0;
    let lastPrices = false;
    let lastVerdict = false;

    const sizeCanvas = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        drawProgress(smoothProgressRef.current, true);
      }
    };

    const loadSingleFrame = (idx: number): Promise<void> => {
      if (cancelled || framesRef.current[idx]) return Promise.resolve();
      return new Promise((resolve) => {
        const img = new Image();
        img.decoding = "async";
        img.src = frameUrl(idx);
        const done = () => {
          if (cancelled) {
            resolve();
            return;
          }
          framesRef.current[idx] = img;
          if (idx === 0) {
            setHasFirstFrame(true);
          }
          // Redraw immediately if this frame is near the current scroll position
          const curIdx = Math.round(smoothProgressRef.current * (TOTAL_FRAMES - 1));
          if (Math.abs(curIdx - idx) <= 8) {
            drawProgress(smoothProgressRef.current, true);
          }
          resolve();
        };
        img.onload = () => {
          if (typeof img.decode === "function") {
            img.decode().then(done, done);
          } else {
            done();
          }
        };
        img.onerror = () => resolve();
      });
    };

    const startProgressivePreload = async () => {
      if (preloadStarted || cancelled) return;
      preloadStarted = true;
      const order = buildProgressiveOrder();
      const isMobile = window.innerWidth < 768;
      const CONCURRENCY = isMobile ? 2 : 6;
      let cursor = 0;
      const worker = async () => {
        while (!cancelled && cursor < order.length) {
          const nextIdx = order[cursor++];
          await loadSingleFrame(nextIdx);
          if (isMobile) await new Promise((r) => setTimeout(r, 12));
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    };

    // Always fetch frame 0 right away (low priority) so first paint has a crisp frame
    loadSingleFrame(0);

    // Demand-driven rAF: runs ONLY while smoothing toward targetProgress, stops at 0 idle CPU!
    const tick = (now: number) => {
      if (cancelled) {
        animRaf = 0;
        return;
      }
      const dt = lastTickMs ? Math.min(0.08, (now - lastTickMs) / 1000) : 0.016;
      lastTickMs = now;

      const target = targetProgressRef.current;
      const cur = smoothProgressRef.current;
      const diff = target - cur;

      if (Math.abs(diff) < 0.0004) {
        smoothProgressRef.current = target;
        drawProgress(target);
        animRaf = 0;
        lastTickMs = 0;
        return;
      }

      // Snap on huge jumps (e.g. clicking a step card or programmatic scroll), smooth-damp otherwise
      const next =
        Math.abs(diff) > 0.45
          ? target
          : cur + diff * (1 - Math.exp(-dt * 18));

      smoothProgressRef.current = next;
      drawProgress(next);
      animRaf = window.requestAnimationFrame(tick);
    };

    const kickAnim = () => {
      if (!animRaf && !cancelled) {
        lastTickMs = performance.now();
        animRaf = window.requestAnimationFrame(tick);
      }
    };

    const readScroll = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, -rect.top / scrollable));
      targetProgressRef.current = p;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = "scaleX(" + p.toFixed(4) + ")";
      }
      if (progressPctRef.current) {
        progressPctRef.current.textContent = Math.round(p * 100) + "%";
      }

      const nextStage = Math.min(3, Math.floor(p * 4));
      if (nextStage !== lastStage) {
        lastStage = nextStage;
        setStageIdx(nextStage);
      }
      const nextPrices = p >= 0.52;
      if (nextPrices !== lastPrices) {
        lastPrices = nextPrices;
        setShowPrices(nextPrices);
      }
      const nextVerdict = p >= 0.78;
      if (nextVerdict !== lastVerdict) {
        lastVerdict = nextVerdict;
        setShowVerdict(nextVerdict);
      }

      kickAnim();
    };

    // Start progressive preload when user approaches the scroll story
    const el = sectionRef.current;
    let obs: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      obs = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            obs?.disconnect();
            startProgressivePreload();
          }
        },
        { rootMargin: "600px 0px" }
      );
      obs.observe(el);
    } else {
      startProgressivePreload();
    }

    sizeCanvas();
    readScroll();

    const onResize = () => {
      sizeCanvas();
      readScroll();
    };

    window.addEventListener("scroll", readScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      cancelled = true;
      obs?.disconnect();
      if (animRaf) window.cancelAnimationFrame(animRaf);
      window.removeEventListener("scroll", readScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const jumpToStep = (idx: number) => {
    playSfx("click");
    if (reduced) {
      setStageIdx(idx);
      return;
    }
    const el = sectionRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: top + scrollable * STEPS[idx].targetP,
      behavior: "smooth",
    });
  };

  return (
    <section
      ref={sectionRef}
      id="scroll-story"
      aria-label="Interactive capsule price dissection"
      className={
        "relative border-b border-[var(--border-hairline)] " +
        (reduced ? "py-10" : "min-h-[220vh] sm:min-h-[250vh]")
      }
    >
      <div
        className={
          reduced
            ? "mx-auto w-full max-w-6xl px-4 sm:px-6"
            : "sticky top-14 mx-auto flex min-h-[calc(100vh-3.5rem)] w-full max-w-6xl flex-col justify-center px-4 py-6 sm:px-6"
        }
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--phosphor)]">
              Scroll Dissection · Specimen 01 / Dolo 650
            </div>
            <h2 className="font-display mt-1 text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] sm:text-4xl">
              {showVerdict ? "Same salt. 59% less." : "Inside a ₹2.28 tablet"}
            </h2>
          </div>
          {!reduced && (
            <div className="font-mono-tech flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              <span>SCROLL PROGRESS</span>
              <div className="h-1.5 w-24 overflow-hidden bg-[var(--bg-panel)]">
                <div
                  ref={progressBarRef}
                  className="h-full w-full origin-left bg-[var(--phosphor)] will-change-transform"
                  style={{ transform: "scaleX(0)" }}
                />
              </div>
              <span ref={progressPctRef} className="tabular-nums text-[var(--phosphor)]">
                0%
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
          {/* Scroll-Scrubbed Cycles 2D Canvas Stage (Zero WebGL) */}
          <div className="reticle-box relative overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)] lg:col-span-7">
            <div className="stage-radial relative h-[300px] w-full sm:h-[400px]">
              {reduced ? (
                <div className="flex h-full w-full items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={frameUrl(STEPS[stageIdx].keyFrame)}
                    alt="Split pharmaceutical capsule showing Paracetamol molecule"
                    width={FRAME_W}
                    height={FRAME_H}
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <>
                  {!hasFirstFrame && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={frameUrl(0)}
                        alt="Branded pharmaceutical capsule ready for dissection"
                        width={FRAME_W}
                        height={FRAME_H}
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    </div>
                  )}
                  <canvas
                    ref={canvasRef}
                    className="block h-full w-full"
                    aria-label="Scroll-driven 3D dissection of a Dolo 650 capsule revealing the Paracetamol 650mg molecule"
                  />
                </>
              )}
            </div>

            {/* Price comparison row directly below the stage — zero overlap */}
            <div
              className={
                "grid grid-cols-2 gap-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-panel-deep)] px-3 py-2.5 transition-opacity duration-300 sm:px-4 " +
                (showPrices ? "opacity-100" : "opacity-55")
              }
            >
              <div className="border border-[var(--thermal)]/45 bg-[var(--bg-surface)] px-3 py-2">
                <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[var(--thermal)]">
                  BRANDED · DOLO 650
                </div>
                <div className="font-mono-tech mt-0.5 text-base font-bold tabular-nums text-[var(--ink-primary)] sm:text-xl">
                  ₹2.28<span className="text-[11px] font-normal text-[var(--ink-secondary)]">/tab</span>
                </div>
              </div>
              <div className="border border-[var(--phosphor)]/50 bg-[var(--bg-surface)] px-3 py-2 text-right">
                <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[var(--phosphor)]">
                  JAN AUSHADHI #511
                </div>
                <div className="font-mono-tech mt-0.5 text-base font-bold tabular-nums text-[var(--phosphor)] sm:text-xl">
                  ₹0.94<span className="text-[11px] font-normal text-[var(--ink-secondary)]">/tab</span>
                </div>
              </div>
            </div>

            {/* Verdict banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-3">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono-tech text-lg font-bold tabular-nums text-[var(--phosphor)] sm:text-xl">
                  SAME SALT · 59% LESS
                </span>
                <span className="font-mono-tech hidden text-[10px] uppercase tracking-wider text-[var(--ink-muted)] sm:inline">
                  PARACETAMOL 650 MG · IR
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href="/medicine/dolo-650-tablet"
                  className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-primary)] underline decoration-[var(--phosphor)] underline-offset-4 hover:text-[var(--phosphor)]"
                >
                  Full breakdown →
                </Link>
              </div>
            </div>
          </div>

          {/* 4-Step Story Beats (clickable to jump to any beat) */}
          <div className="flex flex-col gap-2.5 lg:col-span-5">
            {STEPS.map((s, idx) => {
              const isActive = idx === stageIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => jumpToStep(idx)}
                  className={
                    "w-full border px-4 py-3.5 text-left transition-all duration-300 " +
                    (isActive
                      ? "border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-panel)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-panel)]/70 opacity-65 hover:opacity-90")
                  }
                >
                  <div className="font-mono-tech flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.15em]">
                    <span
                      className={
                        s.accent === "thermal"
                          ? "text-[var(--thermal)]"
                          : "text-[var(--phosphor)]"
                      }
                    >
                      {s.id} // {s.tag}
                    </span>
                    {isActive && (
                      <span className="text-[var(--phosphor)]">
                        {reduced ? "VIEWING" : "ACTIVE"}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display mt-1 text-base font-bold text-[var(--ink-primary)]">
                    {s.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {s.body}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
