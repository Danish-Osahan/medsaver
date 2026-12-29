"use client";

import { useEffect, useRef, useState } from "react";

export default function ReticleCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [locked, setLocked] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reducedMotion) return;

    setEnabled(true);

    let x = -100;
    let y = -100;
    let tx = -100;
    let ty = -100;
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX;
      ty = e.clientY;
      setVisible(true);
      const target = e.target as HTMLElement | null;
      const interactive = Boolean(
        target?.closest("a, button, input, select, [role='option'], [data-reticle]")
      );
      setLocked(interactive);
    };

    const onLeave = () => setVisible(false);

    const tick = () => {
      x += (tx - x) * 0.32;
      y += (ty - y) * 0.32;
      if (dotRef.current) {
        dotRef.current.style.transform = "translate3d(" + x + "px, " + y + "px, 0)";
      }
      raf = window.requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={dotRef}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[90] -ml-4 -mt-4 transition-opacity duration-150"
      style={{ opacity: visible ? 1 : 0 }}
    >
      <div
        className={"relative h-8 w-8 transition-transform duration-150 " + (locked ? "scale-125" : "scale-90")}
      >
        <span className="absolute top-0 left-0 h-2.5 w-2.5 border-t border-l" style={{ borderColor: locked ? "var(--thermal)" : "var(--phosphor)" }} />
        <span className="absolute top-0 right-0 h-2.5 w-2.5 border-t border-r" style={{ borderColor: locked ? "var(--thermal)" : "var(--phosphor)" }} />
        <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l" style={{ borderColor: locked ? "var(--thermal)" : "var(--phosphor)" }} />
        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r" style={{ borderColor: locked ? "var(--thermal)" : "var(--phosphor)" }} />
        <span className="absolute top-1/2 left-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ backgroundColor: locked ? "var(--thermal)" : "var(--phosphor)" }} />
      </div>
    </div>
  );
}