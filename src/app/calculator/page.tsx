"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SearchCombobox from "@/components/search-combobox";
import CountUp from "@/components/count-up";
import Pillbox3D from "@/components/pillbox-3d";
import ShareSavingsCard from "@/components/share-savings-card";
import { MedicalDisclaimer, NtiCaution } from "@/components/disclaimer-banner";
import { calculatePortfolioSavings, clampUnitsPerDay, formatInrWhole } from "@/lib/savings";
import { playSfx } from "@/lib/sound";
import type { SearchHit } from "@/lib/drugs";

const STORAGE_KEY = "medsaver_my_medicines_v1";
const MAX_ITEMS = 10;

type CalcItem = {
  slug: string;
  href: string;
  name: string;
  saltComposition: string;
  pricePerUnit: number;
  unitLabel: string;
  janPricePerUnit: number | null;
  isNti: boolean;
  ntiMolecules: string[];
  unitsPerDay: number;
};

const QUICK_ADD = [
  { slug: "telma-40-tablet", label: "Telma 40" },
  { slug: "glycomet-500-sr-tablet", label: "Glycomet 500 SR" },
  { slug: "pan-40-tablet", label: "Pan 40" },
  { slug: "ecosprin-75-tablet", label: "Ecosprin 75" },
  { slug: "thyronorm-50mcg-tablet", label: "Thyronorm 50" },
];

const inrExact = (n: number) => "₹" + n.toFixed(2);

function loadStored(): CalcItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
}

function CalculatorInner() {
  const searchParams = useSearchParams();
  const [items, setItems] = useState<CalcItem[]>(() => loadStored());
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  const addSlug = searchParams.get("add");
  useEffect(() => {
    if (!addSlug) return;
    let dead = false;
    fetch("/api/medicine/" + encodeURIComponent(addSlug))
      .then((r) => (r.ok ? r.json() : null))
      .then((hit: SearchHit | null) => {
        if (dead || !hit) return;
        addFromHit(hit);
      })
      .catch(() => {});
    return () => {
      dead = true;
    };
  }, [addSlug]);

  function addFromHit(hit: SearchHit) {
    setItems((prev) => {
      if (prev.some((x) => x.slug === hit.slug)) {
        setNotice(hit.label + " is already in your pillbox.");
        return prev;
      }
      if (prev.length >= MAX_ITEMS) {
        setNotice("You can compare up to " + MAX_ITEMS + " medicines at a time.");
        return prev;
      }
      setNotice(null);
      playSfx("pill");
      return [
        ...prev,
        {
          slug: hit.slug,
          href: hit.href,
          name: hit.label,
          saltComposition: hit.saltComposition || hit.sub,
          pricePerUnit: hit.pricePerUnit ?? 0,
          unitLabel: hit.unitLabel || "tab",
          janPricePerUnit: hit.janPricePerUnit ?? null,
          isNti: Boolean(hit.isNti),
          ntiMolecules: hit.ntiMolecules ?? [],
          unitsPerDay: 1,
        },
      ];
    });
  }

  async function quickAdd(slug: string) {
    try {
      const r = await fetch("/api/medicine/" + encodeURIComponent(slug));
      if (!r.ok) return;
      const hit: SearchHit = await r.json();
      addFromHit(hit);
    } catch {
      // ignore
    }
  }

  function updateDose(slug: string, nextVal: number) {
    playSfx("click");
    const clamped = clampUnitsPerDay(nextVal);
    setItems((prev) =>
      prev.map((it) => (it.slug === slug ? { ...it, unitsPerDay: clamped } : it))
    );
  }

  function removeItem(slug: string) {
    playSfx("click");
    setItems((prev) => prev.filter((it) => it.slug !== slug));
    setNotice(null);
  }

  function clearAll() {
    playSfx("click");
    setItems([]);
    setNotice(null);
  }

  const stats = calculatePortfolioSavings(items, 365);
  const ntiList = Array.from(
    new Set(items.flatMap((it) => (it.isNti ? it.ntiMolecules : [])))
  );

  return (
    <main className="film-wipe-enter mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
            3D Weekly Pillbox · Family Prescription Calculator
          </div>
          <h1 className="font-display mt-1 text-3xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] sm:text-4xl">
            My Medicines Pillbox
          </h1>
        </div>
        <Link
          href="/"
          className="font-mono-tech text-xs font-medium uppercase tracking-wider text-[var(--ink-secondary)] transition hover:text-[var(--phosphor)]"
        >
          ← Back to Scanner
        </Link>
      </div>

      {/* Interactive 3D Weekly Pillbox Organizer */}
      <section className="mt-6">
        <Pillbox3D
          items={items.map((it) => ({ slug: it.slug, name: it.name, unitsPerDay: it.unitsPerDay }))}
          yearlySaved={stats.yearlySaved}
        />
      </section>

      {/* Search & Quick Add */}
      <section className="mt-5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="font-mono-tech mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
          Drop a medicine into your weekly organizer
        </div>
        <SearchCombobox
          variant="inline"
          placeholder="Search any brand to add: Telma 40, Pan 40, Dolo 650…"
          onSelect={addFromHit}
          clearOnSelect
        />
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="font-mono-tech mr-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
            QUICK DROP:
          </span>
          {QUICK_ADD.map((q) => (
            <button
              key={q.slug}
              type="button"
              onClick={() => quickAdd(q.slug)}
              className="font-mono-tech border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]"
            >
              + {q.label}
            </button>
          ))}
        </div>
        {notice && (
          <p role="status" className="font-mono-tech mt-2.5 text-xs text-[var(--thermal)]">
            {notice}
          </p>
        )}
      </section>

      {ntiList.length > 0 && (
        <div className="mt-5">
          <NtiCaution molecules={ntiList} />
        </div>
      )}

      {/* Totals Readout + Share Card */}
      {items.length > 0 && (
        <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="reticle-box border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 md:col-span-6">
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
              Estimated Yearly Savings
            </div>
            <div className="font-mono-tech mt-2 text-4xl font-bold tabular-nums tracking-tight text-[var(--phosphor)] sm:text-5xl">
              <CountUp value={Math.round(stats.yearlySaved)} prefix="₹" decimals={0} />
              <span className="text-base font-normal text-[var(--ink-secondary)]">/yr</span>
            </div>
            <div className="font-mono-tech mt-3 grid grid-cols-3 gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
              <div>
                <div className="text-[10px] uppercase text-[var(--ink-muted)]">Monthly Saved</div>
                <div className="mt-0.5 font-bold tabular-nums text-[var(--phosphor)]">
                  {formatInrWhole(stats.monthlySaved)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[var(--ink-muted)]">Branded / Yr</div>
                <div className="mt-0.5 font-bold tabular-nums text-[var(--thermal)]">
                  {formatInrWhole(stats.yearlyBrand)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[var(--ink-muted)]">Jan Aushadhi / Yr</div>
                <div className="mt-0.5 font-bold tabular-nums text-[var(--ink-primary)]">
                  {formatInrWhole(stats.yearlyGeneric)}
                </div>
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-[var(--ink-muted)]">
              Estimate based on 365 days/year at your entered daily doses using current PMBJP &amp; branded reference MRPs.
            </p>
          </div>

          <div className="md:col-span-6">
            <ShareSavingsCard
              yearlySaved={stats.yearlySaved}
              savingsPct={stats.savingsPct}
              medicineCount={items.length}
              brandYearly={stats.yearlyBrand}
            />
          </div>
        </section>
      )}

      {/* Prescription Ledger */}
      {items.length > 0 ? (
        <section className="mt-6">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
            <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
              Pillbox Ledger ({items.length}/{MAX_ITEMS})
            </span>
            <button
              type="button"
              onClick={clearAll}
              className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-muted)] transition hover:text-[var(--alert)]"
            >
              Clear all
            </button>
          </div>

          <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
            {items.map((it) => {
              const moNow = it.pricePerUnit * it.unitsPerDay * 30;
              const effJan =
                it.janPricePerUnit != null && it.janPricePerUnit < it.pricePerUnit
                  ? it.janPricePerUnit
                  : it.pricePerUnit;
              const moSave = Math.max(0, moNow - effJan * it.unitsPerDay * 30);
              return (
                <div
                  key={it.slug}
                  className="flex flex-wrap items-center justify-between gap-4 bg-[var(--bg-surface)] px-4 py-3.5 transition hover:bg-[var(--bg-hover)]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link
                        href={it.href}
                        className="truncate font-display text-sm font-bold text-[var(--ink-primary)] transition hover:text-[var(--phosphor)]"
                      >
                        {it.name}
                      </Link>
                      {it.isNti && (
                        <span className="font-mono-tech border border-[var(--thermal)]/50 bg-[var(--thermal-soft)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--thermal)]">
                          NTI
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--ink-secondary)]">
                      {it.saltComposition}
                    </p>
                    <p className="font-mono-tech mt-1 text-[11px] text-[var(--ink-muted)]">
                      Brand {inrExact(it.pricePerUnit)}/{it.unitLabel}
                      {it.janPricePerUnit != null
                        ? " · PMBJP " + inrExact(it.janPricePerUnit) + "/" + it.unitLabel
                        : " · No exact PMBJP match"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-0.5">
                      <button
                        type="button"
                        aria-label={"Decrease daily dose for " + it.name}
                        onClick={() => updateDose(it.slug, it.unitsPerDay - 0.5)}
                        className="font-mono-tech h-7 w-7 text-sm font-bold text-[var(--ink-primary)] transition hover:text-[var(--phosphor)]"
                      >
                        −
                      </button>
                      <span className="font-mono-tech min-w-[3.4rem] text-center text-xs font-bold tabular-nums text-[var(--ink-primary)]">
                        {it.unitsPerDay}/day
                      </span>
                      <button
                        type="button"
                        aria-label={"Increase daily dose for " + it.name}
                        onClick={() => updateDose(it.slug, it.unitsPerDay + 0.5)}
                        className="font-mono-tech h-7 w-7 text-sm font-bold text-[var(--ink-primary)] transition hover:text-[var(--phosphor)]"
                      >
                        +
                      </button>
                    </div>

                    <div className="min-w-[5.5rem] text-right">
                      {moSave > 0 ? (
                        <>
                          <div className="font-mono-tech text-sm font-bold tabular-nums text-[var(--phosphor)]">
                            Save {formatInrWhole(moSave)}
                          </div>
                          <div className="font-mono-tech text-[10px] uppercase text-[var(--ink-muted)]">
                            per month
                          </div>
                        </>
                      ) : (
                        <div className="font-mono-tech text-xs tabular-nums text-[var(--ink-secondary)]">
                          {formatInrWhole(moNow)}/mo
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label={"Remove " + it.name}
                      onClick={() => removeItem(it.slug)}
                      className="font-mono-tech border border-[var(--border-hairline)] px-2 py-1 text-[11px] text-[var(--ink-muted)] transition hover:border-[var(--alert)] hover:text-[var(--alert)]"
                    >
                      RM
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="mt-6 border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-10 text-center">
          <p className="font-display text-base font-bold text-[var(--ink-primary)]">
            Your weekly pillbox is empty
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Search above or tap any Quick Drop medicine to watch pills drop into the 3D organizer and stack your yearly savings.
          </p>
        </div>
      )}

      <div className="mt-8">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}

export default function CalculatorPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
          <div className="h-10 w-64 animate-pulse bg-[var(--bg-panel)]" />
          <div className="mt-6 h-56 animate-pulse border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
        </main>
      }
    >
      <CalculatorInner />
    </Suspense>
  );
}