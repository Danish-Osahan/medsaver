"use client";

import { useEffect, useRef } from "react";

function formatVal(val: number, prefix: string, decimals: number) {
  const formatted =
    decimals === 0
      ? Math.round(val).toLocaleString("en-IN")
      : val.toFixed(decimals);
  return prefix + formatted;
}

export default function CountUp({
  value,
  prefix = "₹",
  decimals = 2,
}: {
  value: number;
  prefix?: string;
  decimals?: number;
}) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const prevRef = useRef(0);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      el.textContent = formatVal(value, prefix, decimals);
      prevRef.current = value;
      return;
    }

    const from = prevRef.current;
    const start = performance.now();
    const duration = 420;
    let raf = 0;
    el.classList.remove("countup-pop");

    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      el.textContent = formatVal(from + (value - from) * ease, prefix, decimals);
      if (p < 1) {
        raf = requestAnimationFrame(step);
      } else {
        prevRef.current = value;
        el.classList.add("countup-pop");
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, prefix, decimals]);

  return (
    <span ref={spanRef} className="inline-block tabular-nums">
      {formatVal(value, prefix, decimals)}
    </span>
  );
}
