"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  filterAndSortRows,
  monthlySaving,
  type PriceRow,
  type SortDir,
  type SortKey,
} from "@/lib/price-compare";
import PriceDetail from "@/components/price-detail";
import { priceDetail } from "@/lib/price-detail";

type Props = {
  title: string;
  rows: PriceRow[];
  referencePrice: number;
  referenceName?: string;
  unitLabel: string;
  unitsPerDay: number;
  onClose: () => void;
};

const inr = (n: number) => "₹" + n.toFixed(2);

function saved(n: number): string {
  if (n >= 10) return "₹" + Math.round(n).toLocaleString("en-IN");
  if (n >= 1) return "₹" + (Math.round(n * 10) / 10).toString();
  return "₹" + n.toFixed(2);
}

const COLUMNS: { key: SortKey; label: string; align: "left" | "right" }[] = [
  { key: "name", label: "Name", align: "left" },
  { key: "manufacturer", label: "Manufacturer", align: "left" },
  { key: "price", label: "₹/unit", align: "right" },
  { key: "saving", label: "₹ saved / month", align: "right" },
];

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export default function CompareDrawer({
  title,
  rows,
  referencePrice,
  referenceName,
  unitLabel,
  unitsPerDay,
  onClose,
}: Props) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("price");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const panelRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const visible = useMemo(
    () => filterAndSortRows(rows, query, sortKey, sortDir),
    [rows, query, sortKey, sortDir]
  );
  const anyUnverified = rows.some((r) => r.unverified);

  // Focus trap, Esc to close, scroll lock.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    searchRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.querySelector("[data-price-detail]")) return;
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const pop = document.querySelector<HTMLElement>("[data-price-detail]");
      if (pop && pop.contains(document.activeElement)) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !panelRef.current.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panelRef.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "saving" ? "desc" : "asc");
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-stretch sm:justify-end" data-testid="compare-drawer">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-drawer-title"
        className="relative flex max-h-[88vh] w-full flex-col border-t border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-panel)] sm:h-full sm:max-h-none sm:max-w-[640px] sm:border-l sm:border-t-0"
      >
        <div className="mx-auto mt-2 h-1 w-10 bg-[var(--border-strong)] sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4 px-4 pb-3 pt-4 sm:px-6 sm:pt-6">
          <div>
            <h2 id="compare-drawer-title" className="font-display text-lg font-bold tracking-tight text-[var(--ink-primary)] sm:text-xl">
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Same salt, strength and form · price per {unitLabel} · savings at {unitsPerDay}/day
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="font-mono-tech flex h-9 w-9 shrink-0 items-center justify-center border border-[var(--border-hairline)] text-lg text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]"
          >
            ×
          </button>
        </div>

        <div className="px-4 pb-3 sm:px-6">
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or manufacturer"
            aria-label="Search brands"
            className="w-full border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--phosphor)] focus:outline-none"
          />
        </div>

        <div className="min-h-0 flex-1 overflow-auto px-4 sm:px-6">
          <table className="w-full border-collapse text-sm" data-testid="compare-table">
            <thead className="sticky top-0 bg-[var(--bg-surface)]">
              <tr className="border-b border-[var(--border-strong)]">
                {COLUMNS.map((c) => {
                  const active = c.key === sortKey;
                  return (
                    <th
                      key={c.key}
                      scope="col"
                      aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
                      className={
                        "py-2 " +
                        (c.align === "right" ? "text-right " : "text-left ") +
                        (c.key === "manufacturer" ? "hidden sm:table-cell " : "")
                      }
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className={
                          "font-mono-tech text-[10px] font-semibold uppercase tracking-wider transition hover:text-[var(--phosphor)] " +
                          (active ? "text-[var(--phosphor)]" : "text-[var(--ink-muted)]")
                        }
                      >
                        {c.key === "price" ? "₹/" + unitLabel : c.label}
                        <span aria-hidden="true">{active ? (sortDir === "asc" ? " ↑" : " ↓") : ""}</span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr
                  key={r.kind + ":" + r.id}
                  data-kind={r.kind}
                  className={
                    "border-b border-[var(--border-hairline)] " +
                    (r.kind === "jan" ? "bg-[var(--phosphor-soft)]/50" : "")
                  }
                >
                  <td className="py-2.5 pr-3 align-top">
                    <div className="flex items-start gap-1.5">
                      {r.unverified && (
                        <span
                          className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--thermal)]"
                          title="Price unverified: unusually low"
                          aria-label="Price unverified"
                          role="img"
                        />
                      )}
                      <div className="min-w-0">
                        <Link href={r.href} className="font-semibold text-[var(--ink-primary)] hover:text-[var(--phosphor)]">
                          {r.name}
                        </Link>
                        {r.kind === "jan" && (
                          <span className="font-mono-tech ml-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--phosphor)]">
                            Govt
                          </span>
                        )}
                        <div className="text-xs text-[var(--ink-muted)] sm:hidden">{r.manufacturer}</div>
                      </div>
                    </div>
                  </td>
                  <td className="hidden py-2.5 pr-3 align-top text-xs text-[var(--ink-secondary)] sm:table-cell">
                    {r.kind === "jan" ? "Jan Aushadhi (" + r.manufacturer + ")" : r.manufacturer}
                  </td>
                  <td className={"font-mono-tech whitespace-nowrap py-2.5 text-right align-top font-bold tabular-nums " + (r.kind === "jan" ? "text-[var(--phosphor)]" : "text-[var(--thermal)]")}>
                    <PriceDetail
                      detail={priceDetail({
                        title: r.name,
                        kind: r.kind,
                        pricePerUnit: r.pricePerUnit,
                        unitLabel,
                        packMrp: r.mrp,
                        packLabel: r.packLabel,
                        unitsPerDay,
                        referencePrice,
                        referenceName,
                        extraNotes: r.unverified
                          ? ["Price unverified: unusually low compared with similar brands."]
                          : undefined,
                      })}
                    >
                      {inr(r.pricePerUnit)}
                    </PriceDetail>
                  </td>
                  <td className="font-mono-tech whitespace-nowrap py-2.5 pl-3 text-right align-top tabular-nums text-[var(--phosphor)]">
                    <PriceDetail
                      label={"Savings details for " + r.name}
                      detail={priceDetail({
                        title: "Saving with " + r.name,
                        kind: r.kind,
                        pricePerUnit: r.pricePerUnit,
                        unitLabel,
                        packMrp: r.mrp,
                        packLabel: r.packLabel,
                        unitsPerDay,
                        referencePrice,
                        referenceName,
                      })}
                    >
                      {saved(monthlySaving(referencePrice, r.pricePerUnit, unitsPerDay))}
                    </PriceDetail>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-sm text-[var(--ink-muted)]">
                    No matches for &ldquo;{query}&rdquo;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-4 py-3 text-xs text-[var(--ink-muted)] sm:px-6">
          <span>
            {visible.length} of {rows.length} shown
          </span>
          {anyUnverified && (
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--thermal)]" />
              Price unverified: unusually low
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
