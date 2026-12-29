"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const QUIET_PREFIXES = ["/medicine", "/generic", "/calculator", "/about", "/admin", "/drug"];

export default function ReticleCursor() {
  const pathname = usePathname();
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  const disabled = QUIET_PREFIXES.some((p) => pathname === p || pathname?.startsWith(p + "/"));

  useEffect(() => {
    if (disabled) return;
    if (typeof window === "undefined") return;
    const fine = window.matchMedia("(pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduce.matches) return;

    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    let x = -100;
    let y = -100;
    let tx = -100;
    let ty = -100;
    let isVisible = false;
    let isLocked = false;
    let lastTarget: EventTarget | null = null;
    let raf = 0;

    const loop = () => {
      raf = 0;
      x += (tx - x) * 0.24;
      y += (ty - y) * 0.24;
      outer.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
      if (Math.abs(tx - x) > 0.35 || Math.abs(ty - y) > 0.35) {
        raf = window.requestAnimationFrame(loop);
      }
    };

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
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
  }, [disabled]);

  if (disabled) return null;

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
