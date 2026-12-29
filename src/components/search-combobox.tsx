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
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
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

  // Trigger search when externalQuery is updated programmatically (e.g. example buttons)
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

  // Press "/" to focus the hero search bar from anywhere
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
    <div ref={containerRef} className={`relative w-full ${isHero ? "z-40" : "z-30"}`}>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <div
        className={
          isHero
            ? "reticle-box flex items-center border border-[#6bff8e]/35 bg-[#0a120e]/95 p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)] transition focus-within:border-[#6bff8e]"
            : "flex items-center border border-[#6bff8e]/25 bg-[#0a120e] p-1 transition focus-within:border-[#6bff8e]"
        }
      >
        <span
          aria-hidden="true"
          className="font-mono-tech hidden pl-3 pr-1 text-xs font-semibold uppercase tracking-widest text-[#6bff8e] sm:inline"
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
              ? "w-full min-w-0 bg-transparent px-3 py-3 text-base font-medium text-[#edf5ef] placeholder:text-[#769282] focus:outline-none"
              : "w-full min-w-0 bg-transparent px-3 py-2.5 text-sm font-medium text-[#edf5ef] placeholder:text-[#769282] focus:outline-none"
          }
        />
        {!q && isHero && (
          <kbd
            aria-hidden="true"
            className="font-mono-tech mr-2 hidden border border-[#6bff8e]/20 bg-[#121e18] px-2 py-0.5 text-[11px] text-[#769282] sm:inline-block"
          >
            /
          </kbd>
        )}
        {q && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery("")}
            className="font-mono-tech mr-1 px-2 py-1 text-xs text-[#769282] transition hover:text-[#edf5ef]"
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
              ? "font-mono-tech shrink-0 bg-[#6bff8e] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#041209] transition hover:bg-[#93ffad] active:scale-[0.98]"
              : "font-mono-tech shrink-0 bg-[#6bff8e] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#041209] transition hover:bg-[#93ffad] active:scale-[0.98]"
          }
        >
          {onSelect ? "Add" : "Scan"}
        </button>
      </div>

      {showDropdown && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Medicine search results"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-80 overflow-y-auto border border-[#6bff8e]/35 bg-[#0a120e] text-left shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
        >
          {loading && (
            <li className="font-mono-tech px-4 py-3 text-xs uppercase tracking-wider text-[#6bff8e]">
              Scanning 246,064 Indian brands…
            </li>
          )}
          {!loading && hits.length === 0 && (
            <li className="px-4 py-3.5 text-sm text-[#9bb5a5]">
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
                  key={h.href}
                  id={`${listboxId}-opt-${i}`}
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActiveIdx(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(h);
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-3 border-b border-[#6bff8e]/10 px-4 py-3 last:border-b-0 transition ${
                    selected
                      ? "bg-[#15281e]"
                      : "hover:bg-[#111e17]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-display text-sm font-bold text-[#edf5ef]">
                        {h.label}
                      </span>
                      {h.isNti && (
                        <span
                          title="Narrow therapeutic index medicine"
                          className="font-mono-tech shrink-0 border border-[#ffb547]/50 bg-[#ffb547]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#ffb547]"
                        >
                          NTI
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#9bb5a5]">{h.sub}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span
                      className={`font-mono-tech px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                        isSave
                          ? "border border-[#6bff8e]/40 bg-[#6bff8e]/15 text-[#6bff8e]"
                          : "border border-[#6bff8e]/15 bg-[#121e18] text-[#9bb5a5]"
                      }`}
                    >
                      {h.tag}
                    </span>
                    {h.pricePerUnit != null && h.pricePerUnit > 0 && (
                      <span className="font-mono-tech text-[11px] tabular-nums text-[#ffb547]">
                        ₹{h.pricePerUnit.toFixed(2)}/{h.unitLabel || "unit"}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
        </ul>
      )}
    </div>
  );
}
