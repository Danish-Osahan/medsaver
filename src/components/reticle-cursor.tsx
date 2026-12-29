"use client";

import { useEffect, useRef } from "react";

/**
 * Scanner reticle cursor driven entirely via DOM refs and on-demand rAF.
 * Zero React setState on pointermove; rAF stops completely when the mouse rests.
 */
export default function ReticleCursor() {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reducedMotion) return;

    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    let x = -100;
    let y = -100;
    let tx = -100;
    let ty = -100;
    let raf = 0;
    let isVisible = false;
    let isLocked = false;
    let lastTarget: EventTarget | null = null;

    const tick = () => {
      const dx = tx - x;
      const dy = ty - y;
      x += dx * 0.36;
      y += dy * 0.36;
      outer.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
      if (Math.abs(dx) > 0.35 || Math.abs(dy) > 0.35) {
        raf = window.requestAnimationFrame(tick);
      } else {
        x = tx;
        y = ty;
        outer.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
        raf = 0;
      }
    };

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX;
      ty = e.clientY;
      if (!isVisible) {
        isVisible = true;
        x = tx;
        y = ty;
        outer.style.opacity = "1";
      }
      if (e.target !== lastTarget) {
        lastTarget = e.target;
        const el = e.target as HTMLElement | null;
        const nextLocked = Boolean(
          el?.closest("a, button, input, select, [role='option'], [data-reticle]")
        );
        if (nextLocked !== isLocked) {
          isLocked = nextLocked;
          inner.dataset.locked = nextLocked ? "1" : "0";
        }
      }
      schedule();
    };

    const onLeave = () => {
      if (isVisible) {
        isVisible = false;
        outer.style.opacity = "0";
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={outerRef}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[90] -ml-4 -mt-4 opacity-0 transition-opacity duration-150 will-change-transform"
    >
      <div
        ref={innerRef}
        data-locked="0"
        className="reticle-cursor-box relative h-8 w-8 transition-transform duration-150"
      >
        <span className="reticle-corner absolute top-0 left-0 h-2.5 w-2.5 border-t border-l" />
        <span className="reticle-corner absolute top-0 right-0 h-2.5 w-2.5 border-t border-r" />
        <span className="reticle-corner absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l" />
        <span className="reticle-corner absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r" />
        <span className="reticle-dot absolute top-1/2 left-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full" />
      </div>
    </div>
  );
}
