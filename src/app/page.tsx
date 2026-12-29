"use client";

import { useState } from "react";
import Link from "next/link";
import ShaderHero from "@/components/shader-hero";
import SearchCombobox from "@/components/search-combobox";
import { MedicalDisclaimer } from "@/components/disclaimer-banner";

const EXAMPLES = ["Dolo 650", "Pan 40", "Telma 40", "Augmentin 625", "Thyronorm 50", "Glycomet 500"];

const POPULAR = [
  { slug: "dolo-650-tablet", brand: "Dolo 650", mol: "Paracetamol 650mg", save: "Save ~59%" },
  { slug: "pan-40-tablet", brand: "Pan 40", mol: "Pantoprazole 40mg", save: "Save ~89%" },
  { slug: "telma-40-tablet", brand: "Telma 40", mol: "Telmisartan 40mg", save: "Save ~86%" },
  { slug: "augmentin-625-duo-tablet", brand: "Augmentin 625", mol: "Amoxicillin + Clavulanic", save: "Save ~61%" },
  { slug: "glycomet-500-sr-tablet", brand: "Glycomet 500 SR", mol: "Metformin 500mg SR", save: "Save ~57%" },
  { slug: "azithral-500-tablet", brand: "Azithral 500", mol: "Azithromycin 500mg", save: "Save ~50%" },
  { slug: "ecosprin-75-tablet", brand: "Ecosprin 75", mol: "Aspirin 75mg", save: "Save ~47%" },
  { slug: "thyronorm-50mcg-tablet", brand: "Thyronorm 50", mol: "Levothyroxine 50mcg · NTI", save: "Save ~58%" },
];

const STEPS = [
  {
    n: "1",
    t: "Search any Indian medicine",
    d: "Type a brand name (even with typos like paracetmol or Dolo-650) or a salt composition.",
  },
  {
    n: "2",
    t: "Compare exact equivalents",
    d: "Matched by same active molecules, same strength, same dosage form, and same release type (SR never mixed with IR).",
  },
  {
    n: "3",
    t: "Calculate monthly savings",
    d: "Add your family's regular medicines to see monthly and yearly cost differences at Jan Aushadhi.",
  },
];

export default function Home() {
  const [exampleQuery, setExampleQuery] = useState("");

  return (
    <main className="flex-1">
      {/* HERO — full-bleed animated shader */}
      <section className="relative isolate z-20 flex min-h-[78vh] flex-col items-center justify-center px-5 py-16 text-center sm:py-20">
        <ShaderHero />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_50%_10%,rgba(6,14,20,0.28),rgba(6,14,20,0.74))]" />

        <span
          className="stagger inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-emerald-100 backdrop-blur"
          style={{ animationDelay: "0.05s" }}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          246,000+ Indian brands · Official Jan Aushadhi (PMBJP) prices
        </span>

        <h1
          className="stagger mx-auto mt-5 max-w-4xl text-balance text-4xl font-extrabold leading-[1.04] tracking-tight text-white sm:text-6xl md:text-7xl"
          style={{ animationDelay: "0.12s" }}
        >
          The same molecule.
          <br />
          <span className="bg-gradient-to-r from-emerald-300 to-teal-200 bg-clip-text text-transparent">
            Up to 90% cheaper.
          </span>
        </h1>

        <p
          className="stagger mx-auto mt-4 max-w-xl text-balance text-base text-white/85 sm:text-lg"
          style={{ animationDelay: "0.2s" }}
        >
          Search almost any branded medicine in India to see its same-composition Jan Aushadhi
          generic equivalent and per-unit price comparison.
        </p>

        <div className="mt-8 w-full max-w-2xl">
          <SearchCombobox
            variant="hero"
            externalQuery={exampleQuery}
            onQueryChange={setExampleQuery}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-white/80">
          <span className="font-semibold text-white/60">Try:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setExampleQuery(ex)}
              className="rounded-full border border-white/20 bg-white/10 px-3 py-1 font-medium text-white backdrop-blur transition hover:bg-white/20"
            >
              {ex}
            </button>
          ))}
        </div>

        {/* Main CTA: My Medicines Savings Calculator */}
        <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
          <Link
            href="/calculator"
            className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-300 active:scale-95"
          >
            Calculate your family&apos;s monthly savings →
          </Link>
        </div>
      </section>

      {/* Popular comparisons */}
      <section className="mx-auto max-w-5xl px-5 py-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Common Indian medicines
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Tap any brand to see its matched Jan Aushadhi generic and cheaper alternatives.
            </p>
          </div>
          <Link
            href="/calculator"
            className="text-sm font-bold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            Open savings calculator →
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {POPULAR.map((p) => (
            <Link
              key={p.slug}
              href={`/medicine/${p.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-emerald-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900 group-hover:text-emerald-700 dark:text-white dark:group-hover:text-emerald-400">
                    {p.brand}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    {p.save}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{p.mol}</p>
              </div>
              <span className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Compare prices →
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-5xl px-5 pb-12">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <div
              key={s.n}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-xs font-extrabold text-white">
                {s.n}
              </span>
              <h3 className="mt-3 font-bold text-slate-900 dark:text-white">{s.t}</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{s.d}</p>
            </div>
          ))}
        </div>

        <div className="mt-8">
          <MedicalDisclaimer />
        </div>
      </section>
    </main>
  );
}
