"use client";

import { useEffect, useState } from "react";

export default function FooterLiveCounter() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/stats/public")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { medicinesCheckedThisWeek?: number } | null) => {
        if (!cancelled && d && typeof d.medicinesCheckedThisWeek === "number" && d.medicinesCheckedThisWeek > 0) {
          setCount(d.medicinesCheckedThisWeek);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (count === null) return null;

  return (
    <div className="font-mono-tech mt-3 inline-flex items-center gap-2 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] uppercase tracking-wider text-[var(--ink-secondary)]">
      <span className="inline-block h-1.5 w-1.5 bg-[var(--phosphor)]" aria-hidden="true" />
      <span>
        <strong className="text-[var(--phosphor)] tabular-nums">{count.toLocaleString("en-IN")}</strong>{" "}
        {count === 1 ? "medicine" : "medicines"} checked this week
      </span>
    </div>
  );
}
