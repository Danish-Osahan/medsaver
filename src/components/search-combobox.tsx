"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { SearchHit } from "@/lib/drugs";
import { playSfx } from "@/lib/sound";

type Props = {
  label?: string;
  placeholder?: string;
  variant?: "hero" | "inline";
  onSelect?: (hit: SearchHit) => void;
  clearOnSelect?: boolean;
  initialQuery?: string;
  externalQuery?: string;
  onQueryChange?: (q: string) => void;
};

function RollingPct({ target }: { target: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (target <= 0) {
      el.textContent = "0%";
      return;
    }
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = target + "%";
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 280);
      const ease = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * ease) + "%";
      if (p < 1) raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [target]);
  return <span ref={ref} className="tabular-nums">{target}%</span>;
}

export default function SearchCombobox({
  label = "Search medicines by brand or salt name",
  placeholder = "Type a brand or salt: Dolo 650, Pan 40, paracetmol…",
  variant = "hero",
  onSelect,
  clearOnSelect = false,
  externalQuery,
  onQueryChange,
}: Props) {
  const router = useRouter();
  const inputId = useId();
  const listboxId = useId();
  const [internalQ, setInternalQ] = useState("");
  const q = externalQuery !== undefined ? externalQuery : internalQ;

  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [resultBatch, setResultBatch] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const setQuery = (val: string) => {
    const clipped = val.slice(0, 80);
    if (externalQuery === undefined) setInternalQ(clipped);
    onQueryChange?.(clipped);
    triggerSearch(clipped);
  };

  function triggerSearch(raw: string) {
    if (timerRef.current) clearTimeout(timerRef.current);
    abortRef.current?.abort();

    const s = raw.trim();
    if (s.length < 2) {
      setHits([]);
      setLoading(false);
      setScanning(false);
      setOpen(false);
      setActiveIdx(-1);
      return;
    }

    setLoading(true);
    setScanning(true);
    setOpen(true);
    timerRef.current = setTimeout(() => {
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      fetch("/api/search?q=" + encodeURIComponent(s), { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((data: SearchHit[]) => {
          const list = Array.isArray(data) ? data : [];
          setHits(list);
          setResultBatch((b) => b + 1);
          setActiveIdx(list.length > 0 ? 0 : -1);
          setLoading(false);
          setScanning(false);
          if (list.length > 0) playSfx("scan");
        })
        .catch((e) => {
          if (e?.name !== "AbortError") {
            setLoading(false);
            setScanning(false);
          }
        });
    }, 180);
  }

  const prevExtRef = useRef<string | undefined>(externalQuery);
  useEffect(() => {
    if (externalQuery !== undefined && externalQuery !== prevExtRef.current) {
      prevExtRef.current = externalQuery;
      const t = setTimeout(() => {
        triggerSearch(externalQuery);
        inputRef.current?.focus();
      }, 0);
      return () => clearTimeout(t);
    }
  }, [externalQuery]);

  useEffect(() => {
    if (variant !== "hero") return;
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [variant]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      if (timerRef.current) clearTimeout(timerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  function choose(hit: SearchHit) {
    playSfx("click");
    setOpen(false);
    setActiveIdx(-1);
    if (clearOnSelect) {
      if (externalQuery === undefined) setInternalQ("");
      onQueryChange?.("");
      setHits([]);
    }
    if (onSelect) {
      onSelect(hit);
    } else {
      router.push(hit.href);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && e.key === "ArrowDown" && hits.length > 0) {
      setOpen(true);
      setActiveIdx(0);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (hits.length > 0) setActiveIdx((i) => (i + 1) % hits.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (hits.length > 0) setActiveIdx((i) => (i <= 0 ? hits.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = hits[activeIdx >= 0 ? activeIdx : 0];
      if (target) choose(target);
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIdx(-1);
    }
  }

  const bestSavePct = useMemo(() => {
    let max = 0;
    for (const h of hits) {
      const m = /^Save\s+(\d+)%/i.exec(h.tag);
      if (m) max = Math.max(max, Number(m[1]));
    }
    return max;
  }, [hits]);

  const isHero = variant === "hero";
  const showDropdown = open && q.trim().length >= 2;
  const activeOptionId =
    showDropdown && activeIdx >= 0 && hits[activeIdx]
      ? listboxId + "-opt-" + activeIdx
      : undefined;

  return (
    <div ref={containerRef} className={"relative w-full " + (isHero ? "z-40" : "z-30")}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div
        className={
          isHero
            ? "reticle-box relative flex items-center overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-panel)] transition focus-within:border-[var(--phosphor)]"
            : "relative flex items-center overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 transition focus-within:border-[var(--phosphor)]"
        }
      >
        {/* Active scanner sweep beam while typing / fetching */}
        {scanning && (
          <span
            aria-hidden="true"
            className="scanner-beam pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[var(--phosphor)]/25 to-transparent"
          />
        )}
        <span
          aria-hidden="true"
          className="font-mono-tech relative z-10 hidden pl-3 pr-1 text-xs font-semibold uppercase tracking-widest text-[var(--phosphor)] sm:inline"
        >
          RX//
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          maxLength={80}
          value={q}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (q.trim().length >= 2 && hits.length > 0) setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={
            isHero
              ? "relative z-10 w-full min-w-0 bg-transparent px-3 py-3 text-base font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
              : "relative z-10 w-full min-w-0 bg-transparent px-3 py-2.5 text-sm font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
          }
        />
        {!q && isHero && (
          <kbd
            aria-hidden="true"
            className="font-mono-tech relative z-10 mr-2 hidden border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)] sm:inline-block"
          >
            /
          </kbd>
        )}
        {q && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery("")}
            className="font-mono-tech relative z-10 mr-1 px-2 py-1 text-xs text-[var(--ink-muted)] transition hover:text-[var(--ink-primary)]"
          >
            CLR
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            const target = hits[activeIdx >= 0 ? activeIdx : 0];
            if (target) choose(target);
          }}
          className={
            isHero
              ? "font-mono-tech relative z-10 shrink-0 bg-[var(--phosphor)] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)] active:scale-[0.98]"
              : "font-mono-tech relative z-10 shrink-0 bg-[var(--phosphor)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)] active:scale-[0.98]"
          }
        >
          {onSelect ? "Add" : "Scan"}
        </button>
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)] text-left shadow-[var(--shadow-panel)]">
          {/* Scanner telemetry strip with rolling savings readout */}
          <div className="font-mono-tech flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3.5 py-2 text-[10px] uppercase tracking-[0.14em]">
            <span className="text-[var(--ink-muted)]">
              {loading ? "OPTICAL SCAN · 246,064 SKUS…" : hits.length + " MATCH" + (hits.length === 1 ? "" : "ES") + " DEVELOPED"}
            </span>
            {!loading && bestSavePct > 0 && (
              <span className="font-bold text-[var(--phosphor)]">
                UP TO <RollingPct key={resultBatch} target={bestSavePct} /> LOWER
              </span>
            )}
          </div>

          <ul
            id={listboxId}
            role="listbox"
            aria-label="Medicine search results"
            className="max-h-80 overflow-y-auto"
          >
            {loading && (
              <li className="font-mono-tech px-4 py-3 text-xs uppercase tracking-wider text-[var(--phosphor)]">
                Scanning 246,064 Indian brands…
              </li>
            )}
            {!loading && hits.length === 0 && (
              <li className="px-4 py-3.5 text-sm text-[var(--ink-secondary)]">
                No matches for &ldquo;{q.trim()}&rdquo;. Try the active salt name (for example:
                paracetamol, pantoprazole, telmisartan).
              </li>
            )}
            {!loading &&
              hits.map((h, i) => {
                const selected = i === activeIdx;
                const isSave = h.tag.startsWith("Save ");
                return (
                  <li
                    key={resultBatch + "-" + h.href}
                    id={listboxId + "-opt-" + i}
                    role="option"
                    aria-selected={selected}
                    onMouseEnter={() => setActiveIdx(i)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      choose(h);
                    }}
                    style={{ animationDelay: Math.min(i * 32, 180) + "ms" }}
                    className={"develop-in flex cursor-pointer items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3 last:border-b-0 transition " + (selected ? "bg-[var(--bg-hover)]" : "hover:bg-[var(--bg-panel)]")}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-display text-sm font-bold text-[var(--ink-primary)]">
                          {h.label}
                        </span>
                        {h.isNti && (
                          <span
                            title="Narrow therapeutic index medicine"
                            className="font-mono-tech shrink-0 border border-[var(--thermal)]/50 bg-[var(--thermal-soft)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--thermal)]"
                          >
                            NTI
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--ink-secondary)]">{h.sub}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      <span
                        className={"font-mono-tech px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide " + (isSave ? "border border-[var(--border-strong)] bg-[var(--phosphor-soft)] text-[var(--phosphor)]" : "border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-secondary)]")}
                      >
                        {h.tag}
                      </span>
                      {h.pricePerUnit != null && h.pricePerUnit > 0 && (
                        <span className="font-mono-tech text-[11px] tabular-nums text-[var(--thermal)]">
                          ₹{h.pricePerUnit.toFixed(2)}/{h.unitLabel || "unit"}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
          </ul>
        </div>
      )}
    </div>
  );
}