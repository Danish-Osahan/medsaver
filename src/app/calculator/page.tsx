"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SearchCombobox from "@/components/search-combobox";
import CountUp from "@/components/count-up";
import SavingsGauge3D from "@/components/savings-gauge-3d";
import BlisterProp3D from "@/components/blister-prop-3d";
import { MedicalDisclaimer, NtiCaution } from "@/components/disclaimer-banner";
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

const inr = (n: number) =>
  "₹" +
  n.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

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
    fetch(`/api/medicine/${encodeURIComponent(addSlug)}`)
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
        setNotice(`${hit.label} is already in your list.`);
        return prev;
      }
      if (prev.length >= MAX_ITEMS) {
        setNotice(`You can compare up to ${MAX_ITEMS} medicines at a time.`);
        return prev;
      }
      setNotice(null);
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
      const r = await fetch(`/api/medicine/${encodeURIComponent(slug)}`);
      if (!r.ok) return;
      const hit: SearchHit = await r.json();
      addFromHit(hit);
    } catch {
      // ignore
    }
  }

  function updateDose(slug: string, nextVal: number) {
    const clamped = Math.max(0.25, Math.min(20, Math.round(nextVal * 4) / 4));
    setItems((prev) =>
      prev.map((it) => (it.slug === slug ? { ...it, unitsPerDay: clamped } : it))
    );
  }

  function removeItem(slug: string) {
    setItems((prev) => prev.filter((it) => it.slug !== slug));
    setNotice(null);
  }

  function clearAll() {
    setItems([]);
    setNotice(null);
  }

  const monthlyCurrent = items.reduce(
    (sum, it) => sum + it.pricePerUnit * it.unitsPerDay * 30,
    0
  );
  const monthlyJan = items.reduce((sum, it) => {
    const effPrice =
      it.janPricePerUnit != null && it.janPricePerUnit < it.pricePerUnit
        ? it.janPricePerUnit
        : it.pricePerUnit;
    return sum + effPrice * it.unitsPerDay * 30;
  }, 0);
  const monthlySaved = Math.max(0, monthlyCurrent - monthlyJan);
  const yearlySaved = monthlySaved * 12;
  const yearlyCurrent = monthlyCurrent * 12;
  const yearlyJan = monthlyJan * 12;
  const totalPct =
    monthlyCurrent > 0 ? Math.round((monthlySaved / monthlyCurrent) * 100) : 0;

  const allNtiMolecules = [
    ...new Set(items.filter((i) => i.isNti).flatMap((i) => i.ntiMolecules)),
  ];

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex items-center justify-between gap-2 border-b border-[#6bff8e]/15 pb-4">
        <Link
          href="/"
          className="font-mono-tech text-xs font-medium uppercase tracking-wider text-[#9bb5a5] transition hover:text-[#6bff8e]"
        >
          ← Scanner Home
        </Link>
        {items.length > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[#769282] transition hover:text-[#ff5c5c]"
          >
            Clear ledger
          </button>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-12 md:items-center">
        <div className="md:col-span-7">
          <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6bff8e]">
            Family Prescription Ledger · Local Only
          </div>
          <h1 className="font-display mt-1 text-3xl font-extrabold uppercase tracking-tight text-[#edf5ef] sm:text-5xl">
            My Medicines
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#9bb5a5]">
            Add up to {MAX_ITEMS} regular medicines your household takes to calculate 30-day and
            annual price differences at Jan Aushadhi. Stored locally on your device — no login.
          </p>
        </div>
        <div className="md:col-span-5">
          <BlisterProp3D />
        </div>
      </div>

      {/* Add medicine combobox */}
      <div className="mt-6 border border-[#6bff8e]/20 bg-[#0a120e] p-4 sm:p-5">
        <div className="font-mono-tech mb-2.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-[#769282]">
          <span>ADD MEDICINE TO LEDGER</span>
          <span className="text-[#6bff8e]">
            {items.length}/{MAX_ITEMS} SLOTS
          </span>
        </div>
        <SearchCombobox
          variant="inline"
          label="Search to add a medicine to your savings calculator"
          placeholder="Search brand or salt (e.g. Telma 40, Glycomet 500, Pan 40)…"
          onSelect={addFromHit}
          clearOnSelect
        />
        {notice && (
          <p className="font-mono-tech mt-2.5 text-xs font-medium text-[#ffb547]">{notice}</p>
        )}

        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-mono-tech mr-1 text-[11px] uppercase tracking-wider text-[#769282]">
            Quick add:
          </span>
          {QUICK_ADD.map((q) => (
            <button
              key={q.slug}
              type="button"
              onClick={() => quickAdd(q.slug)}
              className="font-mono-tech border border-[#6bff8e]/20 bg-[#0e1812] px-2.5 py-1 text-xs text-[#9bb5a5] transition hover:border-[#6bff8e] hover:text-[#6bff8e]"
            >
              + {q.label}
            </button>
          ))}
        </div>
      </div>

      {/* Totals summary stage with 3D comparison gauge */}
      {items.length > 0 && (
        <section
          aria-label="Estimated savings summary"
          className="reticle-box mt-6 grid grid-cols-1 gap-6 border border-[#6bff8e]/35 bg-[#0a140f] p-5 sm:p-6 md:grid-cols-12 md:items-center"
        >
          <div className="md:col-span-7">
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6bff8e]">
              Estimated Monthly Rescue · Jan Aushadhi
            </div>
            <div className="font-mono-tech mt-2 text-4xl font-bold tabular-nums tracking-tight text-[#6bff8e] sm:text-5xl">
              <CountUp value={monthlySaved} />
              <span className="text-lg font-medium text-[#9bb5a5]">/month</span>
            </div>
            <div className="font-mono-tech mt-1 text-sm font-semibold text-[#edf5ef]">
              {inr(yearlySaved)} / YEAR · {totalPct}% LOWER OVERALL
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#6bff8e]/15 pt-4">
              <div>
                <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#ffb547]">
                  Current Branded Cost
                </div>
                <div className="font-mono-tech mt-0.5 text-xl font-bold tabular-nums text-[#ffb547]">
                  {inr(monthlyCurrent)}
                  <span className="text-xs font-normal text-[#9bb5a5]">/mo</span>
                </div>
                <div className="font-mono-tech text-[11px] text-[#769282]">
                  {inr(yearlyCurrent)}/yr
                </div>
              </div>
              <div>
                <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#6bff8e]">
                  With Jan Aushadhi
                </div>
                <div className="font-mono-tech mt-0.5 text-xl font-bold tabular-nums text-[#6bff8e]">
                  {inr(monthlyJan)}
                  <span className="text-xs font-normal text-[#9bb5a5]">/mo</span>
                </div>
                <div className="font-mono-tech text-[11px] text-[#769282]">
                  {inr(yearlyJan)}/yr
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-5">
            <SavingsGauge3D
              brandValue={monthlyCurrent}
              genericValue={monthlyJan}
              brandLabel={`BRAND ${inr(monthlyCurrent)}/MO`}
              genericLabel={`PMBJP ${inr(monthlyJan)}/MO`}
              heightClass="h-[180px]"
            />
          </div>
        </section>
      )}

      {allNtiMolecules.length > 0 && (
        <div className="mt-5">
          <NtiCaution molecules={allNtiMolecules} />
        </div>
      )}

      {/* Per-item breakdown ledger */}
      {items.length > 0 ? (
        <section className="mt-6" aria-label="Medicine breakdown">
          <div className="font-mono-tech border-b border-[#6bff8e]/20 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9bb5a5]">
            Prescription Line Items ({items.length})
          </div>
          <div className="divide-y divide-[#6bff8e]/15 border-b border-[#6bff8e]/15">
            {items.map((it) => {
              const moNow = it.pricePerUnit * it.unitsPerDay * 30;
              const hasCheaperJan =
                it.janPricePerUnit != null && it.janPricePerUnit < it.pricePerUnit;
              const moJan =
                (hasCheaperJan ? it.janPricePerUnit! : it.pricePerUnit) * it.unitsPerDay * 30;
              const moSave = Math.max(0, moNow - moJan);

              return (
                <div
                  key={it.slug}
                  className="flex flex-col gap-4 bg-[#090f0c] px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={it.href}
                        className="font-display text-base font-bold text-[#edf5ef] transition hover:text-[#6bff8e]"
                      >
                        {it.name}
                      </Link>
                      {it.isNti && (
                        <span className="font-mono-tech border border-[#ffb547]/50 bg-[#ffb547]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#ffb547]">
                          NTI
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#769282]">{it.saltComposition}</p>
                    <p className="font-mono-tech mt-1 text-xs text-[#9bb5a5]">
                      Branded {inrExact(it.pricePerUnit)}/{it.unitLabel}
                      {hasCheaperJan ? (
                        <>
                          {" "}
                          →{" "}
                          <span className="font-bold text-[#6bff8e]">
                            Jan Aushadhi {inrExact(it.janPricePerUnit!)}/{it.unitLabel}
                          </span>
                        </>
                      ) : (
                        <span className="text-[#769282]"> · No cheaper PMBJP match</span>
                      )}
                    </p>
                  </div>

                  {/* Dose stepper + monthly savings */}
                  <div className="flex items-center justify-between gap-2.5 sm:justify-end sm:gap-4">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-tech mr-1 text-[10px] uppercase tracking-wider text-[#769282]">
                        {it.unitLabel}s/day
                      </span>
                      <button
                        type="button"
                        aria-label={`Decrease daily dose for ${it.name}`}
                        onClick={() => updateDose(it.slug, it.unitsPerDay - 1)}
                        className="font-mono-tech h-8 w-8 border border-[#6bff8e]/25 bg-[#0e1812] text-sm font-bold text-[#edf5ef] transition hover:border-[#6bff8e] hover:text-[#6bff8e]"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        aria-label={`Daily dose for ${it.name}`}
                        min={0.25}
                        max={20}
                        step={0.5}
                        value={it.unitsPerDay}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!Number.isNaN(v)) updateDose(it.slug, v);
                        }}
                        className="font-mono-tech h-8 w-14 border border-[#6bff8e]/25 bg-[#070b09] text-center text-xs font-bold tabular-nums text-[#edf5ef] focus:border-[#6bff8e] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label={`Increase daily dose for ${it.name}`}
                        onClick={() => updateDose(it.slug, it.unitsPerDay + 1)}
                        className="font-mono-tech h-8 w-8 border border-[#6bff8e]/25 bg-[#0e1812] text-sm font-bold text-[#edf5ef] transition hover:border-[#6bff8e] hover:text-[#6bff8e]"
                      >
                        +
                      </button>
                    </div>

                    <div className="min-w-[74px] text-right">
                      {moSave > 0 ? (
                        <>
                          <div className="font-mono-tech text-sm font-bold tabular-nums text-[#6bff8e]">
                            Save {inr(moSave)}
                          </div>
                          <div className="font-mono-tech text-[10px] uppercase text-[#769282]">
                            per month
                          </div>
                        </>
                      ) : (
                        <div className="font-mono-tech text-xs tabular-nums text-[#9bb5a5]">
                          {inr(moNow)}/mo
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label={`Remove ${it.name}`}
                      onClick={() => removeItem(it.slug)}
                      className="font-mono-tech border border-[#6bff8e]/15 px-2 py-1 text-[11px] text-[#769282] transition hover:border-[#ff5c5c]/50 hover:text-[#ff5c5c]"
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
        <div className="mt-6 border border-dashed border-[#6bff8e]/25 bg-[#09100c] px-5 py-10 text-center">
          <p className="font-display text-base font-bold text-[#edf5ef]">
            Your prescription ledger is empty
          </p>
          <p className="mt-1 text-xs text-[#9bb5a5]">
            Search above or tap any Quick Add medicine to compute monthly and yearly savings.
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
          <div className="h-10 w-64 animate-pulse bg-[#121e18]" />
          <div className="mt-6 h-48 animate-pulse border border-[#6bff8e]/15 bg-[#0a120e]" />
        </main>
      }
    >
      <CalculatorInner />
    </Suspense>
  );
}
