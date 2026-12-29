"use client";

import { useState } from "react";
import Link from "next/link";
import ShaderHero from "@/components/shader-hero";
import SearchCombobox from "@/components/search-combobox";
import CapsuleScanner3D from "@/components/capsule-scanner-3d";
import { MedicalDisclaimer } from "@/components/disclaimer-banner";

const EXAMPLES = [
  "Dolo 650",
  "Pan 40",
  "Telma 40",
  "Augmentin 625",
  "Thyronorm 50",
  "Glycomet 500",
];

const POPULAR = [
  {
    idx: "01",
    slug: "dolo-650-tablet",
    brand: "Dolo 650",
    mol: "Paracetamol 650mg",
    savePct: 59,
    nti: false,
  },
  {
    idx: "02",
    slug: "pan-40-tablet",
    brand: "Pan 40",
    mol: "Pantoprazole 40mg",
    savePct: 89,
    nti: false,
  },
  {
    idx: "03",
    slug: "telma-40-tablet",
    brand: "Telma 40",
    mol: "Telmisartan 40mg",
    savePct: 86,
    nti: false,
  },
  {
    idx: "04",
    slug: "augmentin-625-duo-tablet",
    brand: "Augmentin 625",
    mol: "Amoxicillin + Clavulanic",
    savePct: 61,
    nti: false,
  },
  {
    idx: "05",
    slug: "glycomet-500-sr-tablet",
    brand: "Glycomet 500 SR",
    mol: "Metformin 500mg · SR",
    savePct: 57,
    nti: false,
  },
  {
    idx: "06",
    slug: "azithral-500-tablet",
    brand: "Azithral 500",
    mol: "Azithromycin 500mg",
    savePct: 50,
    nti: false,
  },
  {
    idx: "07",
    slug: "ecosprin-75-tablet",
    brand: "Ecosprin 75",
    mol: "Aspirin 75mg",
    savePct: 47,
    nti: false,
  },
  {
    idx: "08",
    slug: "thyronorm-50mcg-tablet",
    brand: "Thyronorm 50",
    mol: "Levothyroxine 50mcg",
    savePct: 58,
    nti: true,
  },
];

const RULES = [
  {
    code: "R-01",
    title: "Exact salt & strength",
    detail:
      "Matched on active ingredient, milligram strength, and dosage form — never by loose category.",
  },
  {
    code: "R-02",
    title: "Release lock (SR ≠ IR)",
    detail:
      "Sustained, extended, and delayed-release tablets are never paired with plain immediate-release generics.",
  },
  {
    code: "R-03",
    title: "NTI drugs flagged",
    detail:
      "Narrow therapeutic index medicines like Levothyroxine carry a visible doctor-consultation caution.",
  },
];

export default function Home() {
  const [exampleQuery, setExampleQuery] = useState("");

  return (
    <main className="flex-1">
      {/* HERO — Asymmetric Optical Price Scanner Stage + Interactive 3D Split Capsule */}
      <section className="relative isolate z-20 overflow-hidden border-b border-[#6bff8e]/15">
        <ShaderHero />
        <div
          aria-hidden="true"
          className="optical-grid pointer-events-none absolute inset-0 -z-10 opacity-70"
        />
        <div
          aria-hidden="true"
          className="scanlines pointer-events-none absolute inset-0 -z-10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(7,11,9,0.35)_0%,rgba(7,11,9,0.9)_100%)]"
        />

        <div className="mx-auto w-full max-w-6xl px-4 pt-8 pb-14 sm:px-6 sm:pt-12 sm:pb-20">
          {/* Top telemetry strip */}
          <div className="font-mono-tech stagger flex flex-wrap items-center justify-between gap-2 border-b border-[#6bff8e]/15 pb-3 text-[11px] uppercase tracking-[0.14em] text-[#9bb5a5]">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 bg-[#6bff8e]" aria-hidden="true" />
              <span>246,064 INDIAN BRANDS INDEXED</span>
            </div>
            <span className="text-[#769282]">2,439 OFFICIAL PMBJP JAN AUSHADHI SKUS</span>
          </div>

          {/* Main asymmetric grid: Stacked poster headline + Search on left, Interactive 3D Split Capsule on right */}
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <h1
                className="font-display stagger text-[clamp(2.75rem,8.5vw,5.75rem)] font-extrabold uppercase leading-[0.9] tracking-[-0.03em] text-[#edf5ef]"
                style={{ animationDelay: "0.05s" }}
              >
                CHECK THE
                <br />
                <span className="text-[#6bff8e]">SALT,</span> NOT
                <br />
                THE BRAND.
              </h1>

              <p
                className="stagger mt-5 max-w-xl text-sm leading-relaxed text-[#9bb5a5] sm:text-base"
                style={{ animationDelay: "0.1s" }}
              >
                Split open the brand markup. Search any Indian medicine to inspect its exact
                same-molecule PMBJP Jan Aushadhi generic price per tablet, capsule, or ml.
              </p>

              {/* Primary Search Instrument */}
              <div className="mt-7 max-w-2xl">
                <SearchCombobox
                  variant="hero"
                  externalQuery={exampleQuery}
                  onQueryChange={setExampleQuery}
                />

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-tech mr-1 text-[11px] uppercase tracking-wider text-[#769282]">
                    Samples:
                  </span>
                  {EXAMPLES.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setExampleQuery(ex)}
                      className="font-mono-tech border border-[#6bff8e]/20 bg-[#0d1511]/90 px-2.5 py-1 text-xs text-[#9bb5a5] transition hover:border-[#6bff8e] hover:text-[#6bff8e]"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action strip */}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/calculator"
                  className="font-mono-tech inline-flex items-center gap-2 border border-[#6bff8e] bg-[#6bff8e] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#041209] transition hover:bg-[#93ffad] active:scale-[0.98]"
                >
                  Calculate family monthly savings →
                </Link>
                <Link
                  href="/generic/511"
                  className="font-mono-tech inline-flex items-center gap-2 border border-[#6bff8e]/25 bg-[#0d1511]/80 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#edf5ef] transition hover:border-[#6bff8e] hover:text-[#6bff8e]"
                >
                  Browse PMBJP #511
                </Link>
              </div>
            </div>

            {/* Interactive Three.js 3D Split Capsule Centerpiece */}
            <div className="stagger lg:col-span-5" style={{ animationDelay: "0.14s" }}>
              <CapsuleScanner3D />
            </div>
          </div>
        </div>
      </section>

      {/* CROWD OF SMALL PARTS — Dense Pharmacy Shelf Ledger */}
      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#6bff8e]/20 pb-4">
          <div>
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6bff8e]">
              High-Frequency Indian Prescriptions
            </div>
            <h2 className="font-display mt-1 text-2xl font-extrabold uppercase tracking-tight text-[#edf5ef] sm:text-3xl">
              Pharmacy Shelf Index
            </h2>
          </div>
          <Link
            href="/calculator"
            className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[#6bff8e] hover:underline"
          >
            Open savings ledger →
          </Link>
        </div>

        <div className="grid grid-cols-1 border-l border-[#6bff8e]/15 sm:grid-cols-2 lg:grid-cols-4">
          {POPULAR.map((p) => {
            const genericWidth = Math.max(10, 100 - p.savePct);
            return (
              <Link
                key={p.slug}
                href={`/medicine/${p.slug}`}
                className="group relative flex flex-col justify-between border-r border-b border-[#6bff8e]/15 bg-[#090f0c] p-4 transition hover:bg-[#101c15]"
              >
                <div>
                  <div className="font-mono-tech flex items-center justify-between text-[11px] text-[#769282]">
                    <span>{p.idx}</span>
                    <div className="flex items-center gap-1.5">
                      {p.nti && (
                        <span className="border border-[#ffb547]/50 bg-[#ffb547]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#ffb547]">
                          NTI
                        </span>
                      )}
                      <span className="font-bold text-[#6bff8e]">-{p.savePct}%</span>
                    </div>
                  </div>

                  <h3 className="font-display mt-2.5 text-lg font-extrabold tracking-tight text-[#edf5ef] transition-colors group-hover:text-[#6bff8e]">
                    {p.brand}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9bb5a5]">{p.mol}</p>
                </div>

                <div className="mt-4">
                  <div className="h-1.5 w-full bg-[#ffb547]/35">
                    <div
                      className="h-full bg-[#6bff8e] transition-all group-hover:bg-[#93ffad]"
                      style={{ width: `${genericWidth}%` }}
                    />
                  </div>
                  <div className="font-mono-tech mt-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-[#769282]">
                    <span>PMBJP MATCH</span>
                    <span className="text-[#9bb5a5] group-hover:text-[#6bff8e]">OPEN →</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* MATCHING PROTOCOL SPEC STRIP */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
        <div className="border border-[#6bff8e]/20 bg-[#0a120e]">
          <div className="font-mono-tech border-b border-[#6bff8e]/15 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#769282]">
            Equivalence Matching Rules
          </div>
          <div className="grid grid-cols-1 divide-y divide-[#6bff8e]/15 md:grid-cols-3 md:divide-x md:divide-y-0">
            {RULES.map((r) => (
              <div key={r.code} className="p-5">
                <span className="font-mono-tech text-xs font-bold text-[#6bff8e]">{r.code}</span>
                <h3 className="font-display mt-1.5 text-base font-bold text-[#edf5ef]">
                  {r.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#9bb5a5]">{r.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <MedicalDisclaimer />
        </div>
      </section>
    </main>
  );
}
