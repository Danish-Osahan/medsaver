"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { SearchHit } from "@/lib/drugs";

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

export default function SearchCombobox({
  label = "Search medicines by brand or salt name",
  placeholder = "Try Dolo 650, Pan 40, Telma 40, paracetmol…",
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
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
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
      setOpen(false);
      setActiveIdx(-1);
      return;
    }

    setLoading(true);
    setOpen(true);
    timerRef.current = setTimeout(() => {
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      fetch(`/api/search?q=${encodeURIComponent(s)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((data: SearchHit[]) => {
          setHits(Array.isArray(data) ? data : []);
          setActiveIdx(Array.isArray(data) && data.length > 0 ? 0 : -1);
          setLoading(false);
        })
        .catch((e) => {
          if (e?.name !== "AbortError") setLoading(false);
        });
    }, 180);
  }

  // Trigger search when externalQuery is updated programmatically (e.g. example pills)
  const prevExtRef = useRef<string | undefined>(externalQuery);
  useEffect(() => {
    if (externalQuery !== undefined && externalQuery !== prevExtRef.current) {
      prevExtRef.current = externalQuery;
      const t = setTimeout(() => triggerSearch(externalQuery), 0);
      return () => clearTimeout(t);
    }
  }, [externalQuery]);

  // Close on outside click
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

  const isHero = variant === "hero";
  const showDropdown = open && q.trim().length >= 2;
  const activeOptionId =
    showDropdown && activeIdx >= 0 && hits[activeIdx]
      ? `${listboxId}-opt-${activeIdx}`
      : undefined;

  return (
    <div ref={containerRef} className={`relative w-full ${isHero ? "z-40 max-w-2xl" : "z-30"}`}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div
        className={
          isHero
            ? "flex items-center rounded-2xl border border-white/25 bg-white/95 p-1.5 shadow-2xl shadow-emerald-950/30 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95"
            : "flex items-center rounded-xl border border-slate-300 bg-white p-1 shadow-sm focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900"
        }
      >
        <input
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
              ? "w-full bg-transparent px-4 py-3 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
              : "w-full bg-transparent px-3 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          }
        />
        {q && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery("")}
            className="mr-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            ✕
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
              ? "shrink-0 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 active:scale-95"
              : "shrink-0 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 active:scale-95"
          }
        >
          {onSelect ? "Add" : "Search"}
        </button>
      </div>

      {showDropdown && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Medicine search results"
          className="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 text-left shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        >
          {loading && (
            <li className="px-4 py-3 text-sm text-slate-500">Searching 246,000+ medicines…</li>
          )}
          {!loading && hits.length === 0 && (
            <li className="px-4 py-3 text-sm text-slate-500">
              No matches for &ldquo;{q.trim()}&rdquo;. Try the salt name (e.g. paracetamol, pantoprazole).
            </li>
          )}
          {!loading &&
            hits.map((h, i) => {
              const selected = i === activeIdx;
              const isSave = h.tag.startsWith("Save ");
              return (
                <li
                  key={h.href}
                  id={`${listboxId}-opt-${i}`}
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActiveIdx(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(h);
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 transition ${
                    selected
                      ? "bg-emerald-50 dark:bg-emerald-950/50"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-bold text-slate-900 dark:text-white">
                        {h.label}
                      </span>
                      {h.isNti && (
                        <span
                          title="Narrow therapeutic index medicine"
                          className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                        >
                          NTI
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">{h.sub}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                      isSave
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {h.tag}
                  </span>
                </li>
              );
            })}
        </ul>
      )}
    </div>
  );
}
