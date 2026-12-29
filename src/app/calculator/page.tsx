"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SearchCombobox from "@/components/search-combobox";
import CountUp from "@/components/count-up";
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

  // Sync to localStorage whenever items change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  // Handle ?add=<slug> query param from a /medicine/[slug] page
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

  // Monthly (30 days) and yearly (365 days) totals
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
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="text-sm font-medium text-slate-500 hover:text-emerald-700 dark:text-slate-400"
        >
          ← Home
        </Link>
        {items.length > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="text-xs font-semibold text-slate-400 hover:text-red-600"
          >
            Clear list
          </button>
        )}
      </div>

      <div className="mt-4">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          My Medicines Savings Calculator
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Add up to {MAX_ITEMS} regular medicines your family takes. Saved on your device — no login
          needed.
        </p>
      </div>

      {/* Add medicine combobox */}
      <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <span>Add a medicine ({items.length}/{MAX_ITEMS})</span>
        </div>
        <SearchCombobox
          variant="inline"
          label="Search to add a medicine to your savings calculator"
          placeholder="Search brand or salt (e.g. Telma 40, Glycomet 500, Pan 40)…"
          onSelect={addFromHit}
          clearOnSelect
        />
        {notice && (
          <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-400">{notice}</p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-semibold text-slate-400">Quick add:</span>
          {QUICK_ADD.map((q) => (
            <button
              key={q.slug}
              type="button"
              onClick={() => quickAdd(q.slug)}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              + {q.label}
            </button>
          ))}
        </div>
      </div>

      {/* Totals summary card */}
      {items.length > 0 && (
        <section
          aria-label="Estimated savings summary"
          className="mt-5 overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-md sm:p-6 dark:border-emerald-800"
        >
          <div className="text-xs font-bold uppercase tracking-widest text-emerald-100">
            Estimated savings with Jan Aushadhi equivalents
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <div>
              <div className="text-4xl font-black tabular-nums tracking-tight sm:text-5xl">
                <CountUp value={monthlySaved} />
                <span className="text-lg font-bold text-emerald-100">/month</span>
              </div>
              <div className="mt-0.5 text-sm font-semibold text-emerald-100">
                {inr(yearlySaved)} / year ({totalPct}% lower overall)
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-white/10 p-3.5 text-sm backdrop-blur">
            <div>
              <div className="text-xs text-emerald-100/80">Current branded cost</div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums">
                {inr(monthlyCurrent)}
                <span className="text-xs font-normal text-emerald-100">/mo</span>
              </div>
              <div className="text-[11px] text-emerald-100/80">{inr(yearlyCurrent)}/yr</div>
            </div>
            <div>
              <div className="text-xs text-emerald-100/80">With Jan Aushadhi</div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums">
                {inr(monthlyJan)}
                <span className="text-xs font-normal text-emerald-100">/mo</span>
              </div>
              <div className="text-[11px] text-emerald-100/80">{inr(yearlyJan)}/yr</div>
            </div>
          </div>
        </section>
      )}

      {/* NTI warning if any selected medicine is NTI */}
      {allNtiMolecules.length > 0 && (
        <div className="mt-4">
          <NtiCaution molecules={allNtiMolecules} />
        </div>
      )}

      {/* Per-item breakdown */}
      {items.length > 0 ? (
        <section className="mt-5 space-y-3" aria-label="Medicine breakdown">
          {items.map((it) => {
            const moNow = it.pricePerUnit * it.unitsPerDay * 30;
            const hasCheaperJan =
              it.janPricePerUnit != null && it.janPricePerUnit < it.pricePerUnit;
            const moJan = (hasCheaperJan ? it.janPricePerUnit! : it.pricePerUnit) * it.unitsPerDay * 30;
            const moSave = Math.max(0, moNow - moJan);

            return (
              <div
                key={it.slug}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={it.href}
                        className="font-extrabold text-slate-900 hover:text-emerald-700 hover:underline dark:text-white"
                      >
                        {it.name}
                      </Link>
                      {it.isNti && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          NTI · Ask doctor
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {it.saltComposition}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${it.name}`}
                    onClick={() => removeItem(it.slug)}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                  >
                    Remove
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {it.unitLabel}s / day:
                    </span>
                    <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        aria-label={`Decrease daily dose for ${it.name}`}
                        onClick={() => updateDose(it.slug, it.unitsPerDay - 0.5)}
                        className="px-2.5 py-1 text-sm font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        step="0.5"
                        min="0.25"
                        max="20"
                        aria-label={`Daily ${it.unitLabel}s for ${it.name}`}
                        value={it.unitsPerDay}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (Number.isFinite(v)) updateDose(it.slug, v);
                        }}
                        className="w-12 bg-transparent text-center text-sm font-bold tabular-nums text-slate-900 focus:outline-none dark:text-white"
                      />
                      <button
                        type="button"
                        aria-label={`Increase daily dose for ${it.name}`}
                        onClick={() => updateDose(it.slug, it.unitsPerDay + 0.5)}
                        className="px-2.5 py-1 text-sm font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="text-right text-xs">
                    <div className="text-slate-500 dark:text-slate-400">
                      Now <span className="font-bold text-slate-800 dark:text-slate-200">{inrExact(moNow)}/mo</span>
                      {it.janPricePerUnit != null ? (
                        <>
                          {" "}
                          → Jan Aushadhi{" "}
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            {inrExact(moJan)}/mo
                          </span>
                        </>
                      ) : (
                        <span className="ml-1 text-slate-400">(no Jan Aushadhi match)</span>
                      )}
                    </div>
                    {moSave > 0 && (
                      <div className="mt-0.5 font-extrabold text-emerald-600 dark:text-emerald-400">
                        Save {inrExact(moSave)}/mo ({inr(moSave * 12)}/yr)
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
          <p className="font-bold text-slate-800 dark:text-slate-200">
            Your medicine list is empty
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Search above or tap a quick-add button to see monthly and yearly Jan Aushadhi savings.
          </p>
        </div>
      )}

      <div className="mt-6">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}

export default function CalculatorPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 text-sm text-slate-500">
          Loading calculator…
        </main>
      }
    >
      <CalculatorInner />
    </Suspense>
  );
}
