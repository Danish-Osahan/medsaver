"use client";

import { useEffect, useRef, useState } from "react";

export default function CountUp({
  value,
  prefix = "₹",
  decimals = 2,
}: {
  value: number;
  prefix?: string;
  decimals?: number;
}) {
  const [shown, setShown] = useState(value);
  const [done, setDone] = useState(false);
  const prevRef = useRef(0);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setShown(value);
      setDone(true);
      prevRef.current = value;
      return;
    }
    const from = prevRef.current;
    const start = performance.now();
    const duration = 520;
    let raf = 0;
    setDone(false);
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      setShown(from + (value - from) * ease);
      if (p < 1) {
        raf = requestAnimationFrame(step);
      } else {
        prevRef.current = value;
        setDone(true);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  const formatted =
    decimals === 0
      ? Math.round(shown).toLocaleString("en-IN")
      : shown.toFixed(decimals);

  return (
    <span className={done ? "countup-pop inline-block" : "inline-block"}>
      {prefix}
      {formatted}
    </span>
  );
}