"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { playSfx } from "@/lib/sound";
import { useThemeMode } from "@/lib/theme";

const LazyCapsuleWebGL = dynamic(() => import("./capsule-scanner-webgl"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center font-mono-tech text-[11px] uppercase tracking-widest text-[var(--phosphor)]">
      Loading interactive 3D viewer…
    </div>
  ),
});

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function CapsuleScanner3D() {
  const theme = useThemeMode();
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);
  const [inspect3d, setInspect3d] = useState(false);
  const [split, setSplit] = useState(true);
  const [videoReady, setVideoReady] = useState(false);

  const isLight = theme === "light";
  const posterSrc = isLight
    ? "/media/hero-capsule-light-poster.webp"
    : "/media/hero-capsule-dark-poster.webp";
  const webmSrc = isLight
    ? "/media/hero-capsule-light.webm"
    : "/media/hero-capsule-dark.webm";
  const mp4Src = isLight
    ? "/media/hero-capsule-light.mp4"
    : "/media/hero-capsule-dark.mp4";

  // Reload video cleanly when theme switches between dark and light
  useEffect(() => {
    const v = videoRef.current;
    if (!v || reducedMotion || inspect3d) return;
    setVideoReady(false);
    v.load();
    v.play().catch(() => {});
  }, [theme, reducedMotion, inspect3d]);

  // Pause hero video when scrolled off-screen or tab is hidden (zero background decode)
  useEffect(() => {
    const el = stageRef.current;
    const v = videoRef.current;
    if (!el || !v || reducedMotion || inspect3d) return;

    let inView = true;

    const syncPlay = () => {
      if (!videoRef.current) return;
      if (inView && !document.hidden) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
    };

    const obs =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              inView = Boolean(entries[0]?.isIntersecting);
              syncPlay();
            },
            { threshold: 0.05 }
          )
        : null;

    obs?.observe(el);
    document.addEventListener("visibilitychange", syncPlay);

    return () => {
      obs?.disconnect();
      document.removeEventListener("visibilitychange", syncPlay);
    };
  }, [reducedMotion, inspect3d, theme]);

  return (
    <div className="reticle-box relative overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)]">
      {/* Top optical telemetry bar */}
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[var(--phosphor)] shadow-[0_0_8px_var(--phosphor)]" />
          <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
            {inspect3d
              ? "LIVE 3D SPECTROSCOPY · PARACETAMOL 650MG"
              : "OPTICAL SPECTROSCOPY · PARACETAMOL 650MG"}
          </span>
        </div>
        <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--phosphor)]">
          PMBJP #511
        </span>
      </div>

      {/* Stage: Pre-rendered Blender Cycles Video (default) or Lazy Interactive WebGL (on click) */}
      <div
        ref={stageRef}
        className="stage-radial relative h-[360px] w-full overflow-hidden sm:h-[430px] lg:h-[490px]"
      >
        {inspect3d ? (
          <LazyCapsuleWebGL split={split} />
        ) : (
          <>
            {/* LCP poster renders immediately at full crispness */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={posterSrc}
              alt="Split pharmaceutical capsule comparing branded Dolo 650 against Jan Aushadhi Paracetamol 650mg"
              width={768}
              height={720}
              fetchPriority="high"
              decoding="async"
              className={
                "absolute inset-0 h-full w-full object-contain transition-opacity duration-300 " +
                (videoReady && !reducedMotion ? "opacity-0" : "opacity-100")
              }
            />

            {!reducedMotion && (
              <video
                ref={videoRef}
                key={theme}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                poster={posterSrc}
                width={768}
                height={720}
                onLoadedData={() => setVideoReady(true)}
                onCanPlay={() => setVideoReady(true)}
                className={
                  "relative h-full w-full object-contain transition-opacity duration-300 " +
                  (videoReady ? "opacity-100" : "opacity-0")
                }
                aria-label="Seamless 3D animation of a pharmaceutical capsule rotating, splitting open to reveal the Paracetamol molecule, and resealing"
              >
                <source src={webmSrc} type="video/webm" />
                <source src={mp4Src} type="video/mp4" />
              </video>
            )}
          </>
        )}
      </div>

      {/* Dedicated price comparison row below the stage — zero overlap */}
      <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-panel-deep)] px-3 py-2">
        <div className="border border-[var(--thermal)]/45 bg-[var(--bg-surface)] px-2.5 py-1.5">
          <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[var(--thermal)]">
            BRANDED · DOLO 650
          </div>
          <div className="font-mono-tech text-sm font-bold tabular-nums text-[var(--ink-primary)]">
            ₹2.28<span className="text-[10px] font-normal text-[var(--ink-secondary)]">/tab</span>
          </div>
        </div>

        <div className="border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-right">
          <div className="font-mono-tech text-[9px] uppercase tracking-wider text-[var(--phosphor)]">
            JAN AUSHADHI #511
          </div>
          <div className="font-mono-tech text-sm font-bold tabular-nums text-[var(--phosphor)]">
            ₹0.94<span className="text-[10px] font-normal text-[var(--ink-secondary)]">/tab</span>
          </div>
        </div>
      </div>

      {/* Bottom control & readout bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="font-mono-tech text-xl font-bold tabular-nums text-[var(--phosphor)]">
            59% LOWER
          </span>
          <span className="font-mono-tech text-[11px] uppercase text-[var(--ink-muted)]">
            SAME MOLECULE
          </span>
        </div>

        <div className="flex items-center gap-2">
          {inspect3d && (
            <button
              type="button"
              onClick={() => {
                playSfx("toggle");
                setSplit((s) => !s);
              }}
              className="font-mono-tech border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]"
            >
              {split ? "Seal" : "Split"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playSfx("toggle");
              setInspect3d((v) => !v);
            }}
            className="font-mono-tech border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--phosphor)] transition hover:bg-[var(--phosphor)] hover:text-[var(--phosphor-ink)]"
          >
            {inspect3d ? "Exit 3D" : "Inspect in 3D"}
          </button>
          <Link
            href="/medicine/dolo-650-tablet"
            className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-primary)] underline decoration-[var(--phosphor)] underline-offset-4 hover:text-[var(--phosphor)]"
          >
            Details →
          </Link>
        </div>
      </div>
    </div>
  );
}
