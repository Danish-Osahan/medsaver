"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { playSfx } from "@/lib/sound";

const TOTAL_FRAMES = 216;
const FRAME_W = 960;
const FRAME_H = 600;
/** Every 4th frame stays decoded as a scrubbing fallback; the rest are kept in a window. */
const KEY_STRIDE = 4;
const WINDOW = 18;

function frameUrl(idx: number): string {
  return "/media/scroll-frames/f" + String(idx).padStart(3, "0") + ".webp";
}

/**
 * Progressive preload order:
 *  Pass 1: every 4th frame + last, so the whole story can be scrubbed early.
 *  Pass 2: every 2nd frame.
 *  Pass 3: the remaining frames.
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
  for (let i = 0; i < TOTAL_FRAMES; i += KEY_STRIDE) add(i);
  add(TOTAL_FRAMES - 1);
  for (let i = 2; i < TOTAL_FRAMES; i += KEY_STRIDE) add(i);
  for (let i = 1; i < TOTAL_FRAMES; i += 2) add(i);
  return order;
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    keyFrame: 90,
  },
  {
    id: "03",
    tag: "MOLECULAR MATCH",
    title: "Identical salt. Identical strength.",
    body: "MedSaver matches exact salt composition, strength, and release form (IR/SR/ER) against the official PMBJP Jan Aushadhi catalog.",
    accent: "phosphor" as const,
    targetP: 0.70,
    keyFrame: 151,
  },
  {
    id: "04",
    tag: "VERDICT",
    title: "Same salt. 59% less.",
    body: "₹1.34 saved on every single tablet — about ₹1,467/year at 3 tablets/day on chronic or recurring courses.",
    accent: "phosphor" as const,
    targetP: 0.96,
    keyFrame: 215,
  },
];

export default function ScrollStory3D() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressPctRef = useRef<HTMLSpanElement>(null);
  const priceRowRef = useRef<HTMLDivElement>(null);
  const titleARef = useRef<HTMLSpanElement>(null);
  const titleBRef = useRef<HTMLSpanElement>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([null, null, null, null]);
  const badgeRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null, null]);

  const targetProgressRef = useRef(0);
  const smoothProgressRef = useRef(0);
  const framesRef = useRef<Array<ImageBitmap | null>>(Array.from({ length: TOTAL_FRAMES }, () => null));
  const lastDrawnKeyRef = useRef("");

  // React state is only for reduced-motion step clicks and the first-frame placeholder.
  const [stageIdx, setStageIdx] = useState(0);
  const reduced = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);
  const [hasFirstFrame, setHasFirstFrame] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (reduced) return;

    let cancelled = false;
    let preloadStarted = false;
    let animRaf = 0;
    let lastTickMs = 0;
    let velocity = 0;
    let lastPct = -1;
    const frames = framesRef.current;
    const pending = new Map<number, Promise<void>>();

    const isKeyframe = (i: number) => i % KEY_STRIDE === 0 || i === TOTAL_FRAMES - 1;

    const findNearestLoaded = (idx: number): ImageBitmap | null => {
      if (frames[idx]) return frames[idx];
      for (let d = 1; d < TOTAL_FRAMES; d++) {
        if (idx - d >= 0 && frames[idx - d]) return frames[idx - d];
        if (idx + d < TOTAL_FRAMES && frames[idx + d]) return frames[idx + d];
      }
      return null;
    };

    const drawProgress = (p: number, force = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const exact = Math.max(0, Math.min(TOTAL_FRAMES - 1, p * (TOTAL_FRAMES - 1)));
      const idxA = Math.floor(exact);
      const idxB = Math.min(TOTAL_FRAMES - 1, idxA + 1);
      const frac = exact - idxA;

      const bmpA = frames[idxA] ?? findNearestLoaded(idxA);
      if (!bmpA) return;
      const bmpB = frac > 0.001 ? frames[idxB] : null;
      const blend = bmpB && bmpB !== bmpA ? frac : 0;

      const drawKey =
        idxA + ":" + (bmpA === frames[idxA] ? "a" : "n") + ":" + Math.round(blend * 100) + ":" + canvas.width + "x" + canvas.height;
      if (!force && drawKey === lastDrawnKeyRef.current) return;
      lastDrawnKeyRef.current = drawKey;

      const cw = canvas.width;
      const ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      const scale = Math.min(cw / FRAME_W, ch / FRAME_H);
      const dw = FRAME_W * scale;
      const dh = FRAME_H * scale;
      const dx = (cw - dw) * 0.5;
      const dy = (ch - dh) * 0.5;

      ctx.globalAlpha = 1;
      ctx.drawImage(bmpA, dx, dy, dw, dh);
      if (blend > 0 && bmpB) {
        ctx.globalAlpha = blend;
        ctx.drawImage(bmpB, dx, dy, dw, dh);
        ctx.globalAlpha = 1;
      }
      canvas.dataset.frame = String(idxA);
    };

    const paintOverlays = (p: number) => {
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = "scaleX(" + p.toFixed(4) + ")";
      }
      const pct = Math.round(p * 100);
      if (progressPctRef.current && pct !== lastPct) {
        lastPct = pct;
        progressPctRef.current.textContent = pct + "%";
      }

      // Price row brightens through the dissection, in step with the smoothed progress.
      if (priceRowRef.current) {
        const t = smoothstep(0.42, 0.6, p);
        priceRowRef.current.style.opacity = (0.55 + 0.45 * t).toFixed(3);
      }

      // Heading crossfades into the verdict.
      const v = smoothstep(0.74, 0.84, p);
      if (titleARef.current) {
        titleARef.current.style.opacity = (1 - v).toFixed(3);
        titleARef.current.style.transform = "translateY(" + (-6 * v).toFixed(2) + "px)";
      }
      if (titleBRef.current) {
        titleBRef.current.style.opacity = v.toFixed(3);
        titleBRef.current.style.transform = "translateY(" + (6 * (1 - v)).toFixed(2) + "px)";
      }

      // Step cards crossfade their emphasis across the quarter boundaries.
      const pos = p * 4;
      for (let i = 0; i < 4; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;
        const dist = Math.abs(pos - (i + 0.5));
        // 1 inside the step, easing to 0 across the boundary into the neighbour.
        const active = 1 - smoothstep(0.42, 0.58, dist);
        card.style.opacity = (0.65 + 0.35 * active).toFixed(3);
        card.style.transform = "translateY(" + (-3 * active).toFixed(2) + "px)";
        card.style.borderColor = active > 0.5 ? "var(--border-strong)" : "var(--border-hairline)";
        card.dataset.active = active > 0.5 ? "true" : "false";
        const badge = badgeRefs.current[i];
        if (badge) badge.style.opacity = active.toFixed(3);
      }
    };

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

    const evictFar = () => {
      const cur = Math.round(smoothProgressRef.current * (TOTAL_FRAMES - 1));
      for (let i = 0; i < TOTAL_FRAMES; i++) {
        const bmp = frames[i];
        if (!bmp || isKeyframe(i)) continue;
        if (Math.abs(i - cur) > WINDOW) {
          bmp.close();
          frames[i] = null;
        }
      }
    };

    const loadSingleFrame = (idx: number): Promise<void> => {
      if (cancelled || frames[idx]) return Promise.resolve();
      const existing = pending.get(idx);
      if (existing) return existing;
      const job = (async () => {
        try {
          const res = await fetch(frameUrl(idx));
          if (!res.ok || cancelled) return;
          const blob = await res.blob();
          const bmp = await createImageBitmap(blob);
          if (cancelled) {
            bmp.close();
            return;
          }
          const cur = Math.round(smoothProgressRef.current * (TOTAL_FRAMES - 1));
          if (!isKeyframe(idx) && Math.abs(idx - cur) > WINDOW + 6) {
            bmp.close();
            return;
          }
          frames[idx] = bmp;
          if (idx === 0) setHasFirstFrame(true);
          if (Math.abs(cur - idx) <= KEY_STRIDE) {
            drawProgress(smoothProgressRef.current, true);
          }
        } catch {
          /* ignore a failed frame; nearest loaded frame is drawn instead */
        } finally {
          pending.delete(idx);
        }
      })();
      pending.set(idx, job);
      return job;
    };

    const ensureWindow = () => {
      const cur = Math.round(targetProgressRef.current * (TOTAL_FRAMES - 1));
      for (let d = 0; d <= WINDOW; d++) {
        if (cur - d >= 0 && !frames[cur - d]) void loadSingleFrame(cur - d);
        if (cur + d < TOTAL_FRAMES && !frames[cur + d]) void loadSingleFrame(cur + d);
      }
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
          // Non-keyframes far from the playhead are decoded later, on demand.
          const cur = Math.round(targetProgressRef.current * (TOTAL_FRAMES - 1));
          if (!isKeyframe(nextIdx) && Math.abs(nextIdx - cur) > WINDOW + 6) continue;
          await loadSingleFrame(nextIdx);
          if (isMobile) await new Promise((r) => setTimeout(r, 8));
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
      evictFar();
    };

    void loadSingleFrame(0);

    // Critically damped spring, single rAF loop, idle once settled.
    const OMEGA = 16;
    const tick = (now: number) => {
      if (cancelled) {
        animRaf = 0;
        return;
      }
      const dt = lastTickMs ? Math.min(0.05, (now - lastTickMs) / 1000) : 0.016;
      lastTickMs = now;

      const target = targetProgressRef.current;
      let cur = smoothProgressRef.current;
      const diff = target - cur;

      if (Math.abs(diff) < 0.00025 && Math.abs(velocity) < 0.002) {
        smoothProgressRef.current = target;
        velocity = 0;
        drawProgress(target);
        paintOverlays(target);
        animRaf = 0;
        lastTickMs = 0;
        evictFar();
        return;
      }

      // x'' = -2ω x' - ω² (x - target)
      const accel = -2 * OMEGA * velocity - OMEGA * OMEGA * (cur - target);
      velocity += accel * dt;
      cur += velocity * dt;
      if ((target - cur) * diff < 0 && Math.abs(target - cur) < 0.002) {
        // avoid a visible overshoot past the target
        cur = target;
        velocity = 0;
      }
      smoothProgressRef.current = cur;
      drawProgress(cur);
      paintOverlays(cur);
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
      ensureWindow();
      kickAnim();
    };

    const el = sectionRef.current;
    let obs: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      obs = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            obs?.disconnect();
            void startProgressivePreload();
          }
        },
        { rootMargin: "600px 0px" }
      );
      obs.observe(el);
    } else {
      void startProgressivePreload();
    }

    sizeCanvas();
    readScroll();
    paintOverlays(smoothProgressRef.current);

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
      for (let i = 0; i < frames.length; i++) {
        frames[i]?.close();
        frames[i] = null;
      }
    };
  }, [reduced]);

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
            <h2 className="font-display mt-1 grid text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] sm:text-4xl">
              {reduced ? (
                "Same salt. 59% less."
              ) : (
                <>
                  <span ref={titleARef} className="col-start-1 row-start-1 block whitespace-nowrap will-change-[opacity,transform]">
                    Inside a ₹2.28 tablet
                  </span>
                  <span
                    ref={titleBRef}
                    aria-hidden="true"
                    className="col-start-1 row-start-1 block whitespace-nowrap will-change-[opacity,transform]"
                    style={{ opacity: 0 }}
                  >
                    Same salt. 59% less.
                  </span>
                </>
              )}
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
              ref={priceRowRef}
              className="grid grid-cols-2 gap-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-panel-deep)] px-3 py-2.5 sm:px-4"
              style={{ opacity: reduced ? 1 : 0.55 }}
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
              const isActive = reduced && idx === (stageIdx === 0 ? 3 : stageIdx);
              return (
                <button
                  key={s.id}
                  type="button"
                  ref={(node) => {
                    cardRefs.current[idx] = node;
                  }}
                  onClick={() => jumpToStep(idx)}
                  className={
                    "w-full border px-4 py-3.5 text-left will-change-[opacity,transform] " +
                    (reduced
                      ? isActive
                        ? "border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-panel)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-panel)]/70 opacity-65"
                      : "border-[var(--border-hairline)] bg-[var(--bg-panel)]/70")
                  }
                  style={reduced ? undefined : { opacity: idx === 0 ? 1 : 0.65 }}
                >
                  <div className="font-mono-tech flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.15em]">
                    <span
                      className={
                        s.accent === "thermal"
                          ? "text-[var(--thermal)]"
                          : "text-[var(--phosphor)]"
                      }
                    >
                      {s.id}{" // "}{s.tag}
                    </span>
                    {reduced ? (
                      isActive && <span className="text-[var(--phosphor)]">VIEWING</span>
                    ) : (
                      <span
                        ref={(node) => {
                          badgeRefs.current[idx] = node;
                        }}
                        className="text-[var(--phosphor)]"
                        style={{ opacity: idx === 0 ? 1 : 0 }}
                      >
                        ACTIVE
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
