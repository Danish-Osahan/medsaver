"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import SearchCombobox from "@/components/search-combobox";
import CountUp from "@/components/count-up";
import ShareSavingsCard from "@/components/share-savings-card";
import PriceDetail from "@/components/price-detail";
import { MedicalDisclaimer, NtiCaution } from "@/components/disclaimer-banner";
import { calculatePortfolioSavings, clampUnitsPerDay, formatInrWhole } from "@/lib/savings";
import { portfolioDetail, priceDetail, savingDetail } from "@/lib/price-detail";
import { playSfx } from "@/lib/sound";
import type { SearchHit } from "@/lib/drugs";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

const Pillbox3D = dynamic(() => import("@/components/pillbox-3d"), {
  ssr: false,
  loading: () => (
    <div className="overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)]">
      <div className="stage-radial flex h-[250px] w-full flex-col items-center justify-center px-4 sm:h-[290px]">
        <div className="grid w-full max-w-md grid-cols-7 gap-1.5">
          {DAYS.map((d) => (
            <div key={d} className="border border-[var(--border-hairline)] bg-[var(--bg-panel)] py-3 text-center">
              <div className="font-mono-tech text-[9px] text-[var(--ink-muted)]">{d}</div>
            </div>
          ))}
        </div>
        <p className="font-mono-tech mt-3 text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
          7-Day Weekly Pillbox
        </p>
      </div>
    </div>
  ),
});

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
  janProduct?: string | null;
  isNti: boolean;
  ntiMolecules: string[];
  unitsPerDay: number;
  packSizeLabel?: string;
  mrp?: number;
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

function doseText(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, "");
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
        setNotice(hit.label + " is already in your list.");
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
          janProduct: hit.janProduct ?? null,
          isNti: Boolean(hit.isNti),
          ntiMolecules: hit.ntiMolecules ?? [],
          unitsPerDay: 1,
          packSizeLabel: hit.packSizeLabel,
          mrp: hit.mrp,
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
  const unmatched = items.filter(
    (it) => !(it.janPricePerUnit != null && it.janPricePerUnit < it.pricePerUnit)
  ).length;

  return (
    <main className="film-wipe-enter mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8 sm:py-12">
      <header>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl">
          Savings calculator
        </h1>
        <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-[var(--ink-secondary)]">
          Load your weekly medicines to see what you&apos;d save each month with Jan Aushadhi.
        </p>
      </header>

      {/* Hero visual: 3D Weekly Pillbox at the top, open by default, paired with the savings total */}
      <section
        aria-label="Weekly pillbox and savings total"
        data-testid="calc-hero"
        className="mt-8 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
      >
        <div className="min-w-0" data-testid="calc-pillbox-stage">
          <Pillbox3D
            items={items.map((it) => ({
              slug: it.slug,
              name: it.name,
              unitsPerDay: it.unitsPerDay,
            }))}
            yearlySaved={stats.yearlySaved}
            heightClass="h-[250px] sm:h-[290px]"
          />
        </div>

        <div
          data-testid="calc-total"
          className="flex flex-col justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-5 sm:px-8 sm:py-7"
        >
          {items.length === 0 ? (
            <>
              <p className="text-xs font-semibold text-[var(--phosphor)]">Your weekly pillbox</p>
              <p className="font-display mt-2 text-2xl font-bold leading-snug text-[var(--ink-primary)] sm:text-3xl">
                Add medicines below to fill your week
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                Each medicine drops into Mon–Sun compartments and stacks your yearly savings in coins.
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold text-[var(--ink-muted)]">
                Estimated savings · {items.length} medicine{items.length === 1 ? "" : "s"}
              </p>
              <div className="mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <PriceDetail
                  detail={portfolioDetail({
                    monthlyBrand: stats.monthlyBrand,
                    monthlyGeneric: stats.monthlyGeneric,
                    monthlySaved: stats.monthlySaved,
                    yearlyBrand: stats.yearlyBrand,
                    yearlyGeneric: stats.yearlyGeneric,
                    yearlySaved: stats.yearlySaved,
                    savingsPct: stats.savingsPct,
                    count: items.length,
                  })}
                >
                  <span className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tight text-[var(--phosphor)] sm:text-6xl">
                    <CountUp value={Math.round(stats.monthlySaved)} prefix="₹" decimals={0} />
                  </span>
                </PriceDetail>
                <span className="font-display text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
                  /month
                </span>
              </div>
              <p className="mt-2 text-base font-medium text-[var(--ink-secondary)]">
                {formatInrWhole(stats.yearlySaved)} / year saved
                {stats.savingsPct > 0 && (
                  <span className="text-[var(--phosphor)]"> · {stats.savingsPct}% lower</span>
                )}
              </p>
              <p className="mt-4 border-t border-[var(--border-hairline)] pt-4 text-sm text-[var(--ink-secondary)]">
                Brands{" "}
                <span className="font-mono-tech font-semibold tabular-nums text-[var(--thermal)]">
                  {formatInrWhole(stats.monthlyBrand)}
                </span>
                /mo → Jan Aushadhi{" "}
                <span className="font-mono-tech font-semibold tabular-nums text-[var(--phosphor)]">
                  {formatInrWhole(stats.monthlyGeneric)}
                </span>
                /mo
              </p>
              {unmatched > 0 && (
                <p className="mt-2 text-xs text-[var(--ink-muted)]">
                  {unmatched} medicine{unmatched === 1 ? "" : "s"} with no cheaper Jan Aushadhi match{" "}
                  {unmatched === 1 ? "is" : "are"} counted at the brand price.
                </p>
              )}
            </>
          )}
        </div>
      </section>

      {/* Add medicines */}
      <section aria-labelledby="calc-add-heading" className="mt-10">
        <h2 id="calc-add-heading" className="font-display text-lg font-bold text-[var(--ink-primary)]">
          Add your medicines
        </h2>
        <div className="mt-3">
          <SearchCombobox
            variant="inline"
            placeholder="Search a brand: Telma 40, Pan 40…"
            onSelect={addFromHit}
            clearOnSelect
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs text-[var(--ink-muted)]">Try</span>
          {QUICK_ADD.map((q) => {
            const added = items.some((it) => it.slug === q.slug);
            return (
              <button
                key={q.slug}
                type="button"
                onClick={() => quickAdd(q.slug)}
                disabled={added}
                className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] disabled:cursor-default disabled:opacity-45"
              >
                {added ? "✓ " : "+ "}
                {q.label}
              </button>
            );
          })}
        </div>
        {notice && (
          <p role="status" className="mt-2.5 text-xs text-[var(--ink-secondary)]">
            {notice}
          </p>
        )}
      </section>

      {items.length > 0 && (
        <>
          {ntiList.length > 0 && (
            <div className="mt-6">
              <NtiCaution molecules={ntiList} />
            </div>
          )}

          {/* Medicine rows & doses */}
          <section aria-labelledby="calc-list-heading" className="mt-10">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="calc-list-heading" className="font-display text-lg font-bold text-[var(--ink-primary)]">
                Your medicines
                <span className="ml-2 font-sans text-sm font-normal text-[var(--ink-muted)]">
                  {items.length} of {MAX_ITEMS}
                </span>
              </h2>
              <button
                type="button"
                onClick={clearAll}
                className="text-xs text-[var(--ink-muted)] underline-offset-4 transition hover:text-[var(--alert)] hover:underline"
              >
                Clear all
              </button>
            </div>

            <ul className="mt-3 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
              {items.map((it) => {
                const hasJan = it.janPricePerUnit != null && it.janPricePerUnit < it.pricePerUnit;
                const effJan = hasJan ? (it.janPricePerUnit as number) : it.pricePerUnit;
                const moSave = Math.max(0, (it.pricePerUnit - effJan) * it.unitsPerDay * 30);
                return (
                  <li
                    key={it.slug}
                    data-testid="calc-row"
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto_8rem_auto] sm:gap-x-5"
                  >
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-2">
                        <Link
                          href={it.href}
                          className="truncate text-[15px] font-semibold text-[var(--ink-primary)] hover:underline"
                        >
                          {it.name}
                        </Link>
                        {it.isNti && (
                          <span className="shrink-0 border border-[var(--thermal)]/50 bg-[var(--thermal-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--thermal)]">
                            Ask doctor
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                        <PriceDetail
                          detail={priceDetail({
                            title: it.name,
                            kind: "brand",
                            pricePerUnit: it.pricePerUnit,
                            unitLabel: it.unitLabel,
                            packMrp: it.mrp,
                            packLabel: it.packSizeLabel,
                            unitsPerDay: it.unitsPerDay,
                          })}
                        >
                          <span className="font-mono-tech text-[var(--thermal)]">
                            {inrExact(it.pricePerUnit)}
                          </span>
                        </PriceDetail>
                        <span>/{it.unitLabel}</span>
                        {it.janPricePerUnit != null ? (
                          <>
                            <span> · Jan Aushadhi </span>
                            <PriceDetail
                              detail={priceDetail({
                                title: it.janProduct || "Jan Aushadhi equivalent",
                                kind: "jan",
                                pricePerUnit: it.janPricePerUnit,
                                unitLabel: it.unitLabel,
                                unitsPerDay: it.unitsPerDay,
                                referencePrice: it.pricePerUnit,
                                referenceName: it.name,
                              })}
                            >
                              <span className="font-mono-tech text-[var(--phosphor)]">
                                {inrExact(it.janPricePerUnit)}
                              </span>
                            </PriceDetail>
                            <span>/{it.unitLabel}</span>
                          </>
                        ) : (
                          <span> · No Jan Aushadhi match</span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1" aria-label={"Daily dose for " + it.name}>
                      <button
                        type="button"
                        aria-label={"Decrease daily dose for " + it.name}
                        onClick={() => updateDose(it.slug, it.unitsPerDay - 0.5)}
                        className="font-mono-tech h-8 w-8 border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-sm font-bold text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
                      >
                        −
                      </button>
                      <span className="font-mono-tech min-w-[3.75rem] text-center text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
                        {doseText(it.unitsPerDay)}/day
                      </span>
                      <button
                        type="button"
                        aria-label={"Increase daily dose for " + it.name}
                        onClick={() => updateDose(it.slug, it.unitsPerDay + 0.5)}
                        className="font-mono-tech h-8 w-8 border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-sm font-bold text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
                      >
                        +
                      </button>
                    </div>

                    <div className="col-start-1 row-start-2 sm:col-start-3 sm:row-start-1 sm:text-right">
                      {hasJan ? (
                        <PriceDetail
                          detail={savingDetail({
                            title: "Saving on " + it.name,
                            brandName: it.name,
                            brandPricePerUnit: it.pricePerUnit,
                            janPricePerUnit: effJan,
                            unitLabel: it.unitLabel,
                            unitsPerDay: it.unitsPerDay,
                            janName: it.janProduct || "Jan Aushadhi",
                          })}
                        >
                          <span className="font-mono-tech text-sm font-semibold tabular-nums text-[var(--phosphor)]">
                            Save {formatInrWhole(moSave)}
                            <span className="font-sans font-normal text-[var(--ink-muted)]">/mo</span>
                          </span>
                        </PriceDetail>
                      ) : (
                        <span className="text-xs text-[var(--ink-muted)]">No saving</span>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label={"Remove " + it.name}
                      onClick={() => removeItem(it.slug)}
                      className="col-start-2 row-start-2 justify-self-end px-1 text-lg leading-none text-[var(--ink-muted)] transition hover:text-[var(--alert)] sm:col-start-4 sm:row-start-1"
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Compact share action */}
          {stats.yearlySaved > 0 && (
            <section className="mt-8 border-t border-[var(--border-hairline)] pt-7">
              <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                Share your savings
              </h2>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Send a clean savings card with no personal data.
              </p>
              <div className="mt-4">
                <ShareSavingsCard
                  yearlySaved={stats.yearlySaved}
                  savingsPct={stats.savingsPct}
                  medicineCount={items.length}
                  brandYearly={stats.yearlyBrand}
                  inline
                />
              </div>
            </section>
          )}
        </>
      )}

      <div className="mt-12">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}

export default function CalculatorPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8">
          <div className="h-10 w-64 animate-pulse bg-[var(--bg-panel)]" />
          <div className="mt-8 h-64 animate-pulse border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
        </main>
      }
    >
      <CalculatorInner />
    </Suspense>
  );
}
