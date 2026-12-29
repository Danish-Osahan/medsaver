"use client";

import { useEffect, useRef, useState } from "react";

const inr = (n: number) => "₹" + n.toFixed(2);

/** Animated INR count-up (anime.js object-tween pattern, easeOutExpo) with a pop on land. */
export default function CountUp({ value }: { value: number }) {
  const [text, setText] = useState(inr(0));
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setText(inr(value));
      return;
    }
    const dur = 900;
    let start: number | null = null;
    let raf = 0;
    const step = (now: number) => {
      if (start === null) start = now;
      const p = Math.min((now - start) / dur, 1);
      const e = 1 - Math.pow(2, -10 * p); // easeOutExpo
      setText(inr(value * e));
      if (p < 1) raf = requestAnimationFrame(step);
      else spanRef.current?.classList.add("countup-pop");
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span ref={spanRef} className="inline-block">
      {text}
    </span>
  );
}
