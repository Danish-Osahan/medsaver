"use client";

import { useState } from "react";
import Link from "next/link";
import ShaderHero from "@/components/shader-hero";
import SearchCombobox from "@/components/search-combobox";
import CapsuleScanner3D from "@/components/capsule-scanner-3d";
import ScrollStory3D from "@/components/scroll-story-3d";
import { MedicalDisclaimer } from "@/components/disclaimer-banner";
import { playSfx } from "@/lib/sound";

const EXAMPLES = [
  "Dolo 650",
  "Pan 40",
  "Telma 40",
  "Augmentin 625",
  "Thyronorm 50",
  "Glycomet 500",
];

const POPULAR = [
  { idx: "01", slug: "dolo-650-tablet", brand: "Dolo 650", mol: "Paracetamol 650mg", savePct: 59, nti: false },
  { idx: "02", slug: "pan-40-tablet", brand: "Pan 40", mol: "Pantoprazole 40mg", savePct: 89, nti: false },
  { idx: "03", slug: "telma-40-tablet", brand: "Telma 40", mol: "Telmisartan 40mg", savePct: 86, nti: false },
  { idx: "04", slug: "augmentin-625-duo-tablet", brand: "Augmentin 625", mol: "Amoxicillin + Clavulanic", savePct: 61, nti: false },
  { idx: "05", slug: "glycomet-500-sr-tablet", brand: "Glycomet 500 SR", mol: "Metformin 500mg · SR", savePct: 57, nti: false },
  { idx: "06", slug: "azithral-500-tablet", brand: "Azithral 500", mol: "Azithromycin 500mg", savePct: 50, nti: false },
  { idx: "07", slug: "ecosprin-75-tablet", brand: "Ecosprin 75", mol: "Aspirin 75mg", savePct: 47, nti: false },
  { idx: "08", slug: "thyronorm-50mcg-tablet", brand: "Thyronorm 50", mol: "Levothyroxine 50mcg", savePct: 58, nti: true },
];

const RULES = [
  { code: "R-01", title: "Exact salt & strength", detail: "Matched on active ingredient, milligram strength, and dosage form — never by loose category." },
  { code: "R-02", title: "Release lock (SR ≠ IR)", detail: "Sustained, extended, and delayed-release tablets are never paired with plain immediate-release generics." },
  { code: "R-03", title: "NTI drugs flagged", detail: "Narrow therapeutic index medicines like Levothyroxine carry a visible doctor-consultation caution." },
];

export default function Home() {
  const [exampleQuery, setExampleQuery] = useState("");

  return (
    <main className="film-wipe-enter flex-1">
      {/* HERO — Asymmetric Optical Price Scanner Stage + Interactive 3D Split Capsule */}
      <section className="relative isolate z-20 overflow-x-clip border-b border-[var(--border-hairline)]">
        <ShaderHero />
        <div aria-hidden="true" className="optical-grid pointer-events-none absolute inset-0 -z-10 opacity-70" />
        <div aria-hidden="true" className="scanlines pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--bg-void)_45%,transparent)_0%,color-mix(in_srgb,var(--bg-void)_94%,transparent)_100%)]" />

        <div className="mx-auto w-full max-w-6xl px-4 pt-8 pb-14 sm:px-6 sm:pt-12 sm:pb-20">
          <div className="font-mono-tech stagger flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3 text-[11px] uppercase tracking-[0.14em] text-[var(--ink-secondary)]">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 bg-[var(--phosphor)]" aria-hidden="true" />
              <span>246,064 INDIAN BRANDS INDEXED</span>
            </div>
            <span className="text-[var(--ink-muted)]">2,439 OFFICIAL PMBJP JAN AUSHADHI SKUS</span>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
            <div className="lg:col-span-6">
              <h1
                className="font-display stagger text-[clamp(2.75rem,8.5vw,5.75rem)] font-extrabold uppercase leading-[0.9] tracking-[-0.03em] text-[var(--ink-primary)]"
                style={{ animationDelay: "0.05s" }}
              >
                CHECK THE
                <br />
                <span className="text-[var(--phosphor)]">REAL SALT</span>
                <br />
                PRICE.
              </h1>

              <p
                className="stagger mt-5 max-w-xl text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg"
                style={{ animationDelay: "0.12s" }}
              >
                Scan any Indian medicine brand or salt to see its exact same-molecule
                <span className="font-semibold text-[var(--ink-primary)]"> PMBJP Jan Aushadhi </span>
                generic price per unit. Across <span className="font-mono-tech font-bold text-[var(--ink-primary)]">135,202</span> matched brands, the median Jan Aushadhi price is <span className="font-mono-tech font-bold text-[var(--phosphor)]">72% lower</span>.
              </p>

              <div className="stagger mt-6" style={{ animationDelay: "0.18s" }}>
                <SearchCombobox
                  variant="hero"
                  externalQuery={exampleQuery}
                  onQueryChange={setExampleQuery}
                />

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link
                    href="/calculator"
                    data-testid="hero-calculator-cta"
                    className="font-mono-tech inline-flex items-center gap-2 border border-[var(--phosphor)] bg-[var(--phosphor-soft)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--phosphor)] transition hover:bg-[var(--phosphor)] hover:text-[var(--phosphor-ink)]"
                  >
                    Calculate your monthly savings
                    <span aria-hidden="true">→</span>
                  </Link>
                  <span className="text-xs text-[var(--ink-secondary)]">Add all your medicines at once</span>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-tech mr-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                    TRY:
                  </span>
                  {EXAMPLES.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => { playSfx("click"); setExampleQuery(ex); }}
                      className="font-mono-tech border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="stagger lg:col-span-6" style={{ animationDelay: "0.22s" }}>
              <CapsuleScanner3D />
            </div>
          </div>
        </div>
      </section>

      {/* SCROLL STORY — Interactive 3D Capsule Dissection */}
      <ScrollStory3D />

      {/* CALCULATOR TEASER */}
      <section aria-labelledby="calc-teaser-heading" className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between md:py-10">
          <div className="max-w-xl">
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
              Savings calculator
            </div>
            <h2 id="calc-teaser-heading" className="font-display mt-1 text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] sm:text-3xl">
              Take more than one medicine?
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[var(--ink-secondary)]">
              Add everything you or your family take, set the daily doses, and get one monthly savings total.
            </p>
          </div>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <div className="border-l-2 border-[var(--border-strong)] pl-4 text-sm text-[var(--ink-secondary)]">
              <div>Example: Telma 40 + Glycomet 500 SR + Pan 40, 1 tablet a day each</div>
              <div className="mt-1">
                You&apos;d save{" "}
                <span className="font-display text-xl font-extrabold tabular-nums text-[var(--phosphor)]">₹529</span>
                <span className="text-[var(--ink-primary)]">/month</span>
              </div>
            </div>
            <Link href="/calculator" className="font-mono-tech inline-flex shrink-0 items-center justify-center gap-2 border border-[var(--phosphor)] bg-[var(--phosphor)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)]">
              Open the calculator <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* PHARMACY SHELF GRID — Common Indian Brands */}

      <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
              Pharmacy Shelf · Instant Benchmarks
            </div>
            <h2 className="font-display mt-1 text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] sm:text-3xl">
              Common Indian prescriptions
            </h2>
          </div>
          <Link
            href="/calculator"
            className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[var(--phosphor)] underline underline-offset-4 hover:text-[var(--phosphor-hover)]"
          >
            Open 3D Pillbox Calculator →
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {POPULAR.map((p) => {
            const genericWidth = Math.max(10, 100 - p.savePct);
            return (
              <Link
                key={p.slug}
                href={"/medicine/" + p.slug}
                className="group flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
              >
                <div>
                  <div className="font-mono-tech flex items-center justify-between text-[10px] uppercase tracking-wider">
                    <span className="text-[var(--ink-muted)]">SKU {p.idx}</span>
                    <span className="border border-[var(--border-strong)] bg-[var(--phosphor-soft)] px-1.5 py-0.5 font-bold text-[var(--phosphor)]">
                      -{p.savePct}%
                    </span>
                  </div>
                  <h3 className="font-display mt-2.5 text-lg font-bold text-[var(--ink-primary)] transition group-hover:text-[var(--phosphor)]">
                    {p.brand}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{p.mol}</p>
                  {p.nti && (
                    <span className="font-mono-tech mt-1.5 inline-block border border-[var(--thermal)]/50 bg-[var(--thermal-soft)] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[var(--thermal)]">
                      NTI · DOCTOR REQUIRED
                    </span>
                  )}
                </div>

                <div className="mt-4">
                  <div className="h-1.5 w-full bg-[var(--thermal)]/35">
                    <div
                      className="h-full bg-[var(--phosphor)] transition-all group-hover:bg-[var(--phosphor-hover)]"
                      style={{ width: genericWidth + "%" }}
                    />
                  </div>
                  <div className="font-mono-tech mt-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                    <span>PMBJP MATCH</span>
                    <span className="text-[var(--ink-secondary)] group-hover:text-[var(--phosphor)]">OPEN →</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* MATCHING PROTOCOL SPEC STRIP */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="font-mono-tech border-b border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
            Equivalence Matching Rules
          </div>
          <div className="grid grid-cols-1 divide-y divide-[var(--border-hairline)] md:grid-cols-3 md:divide-x md:divide-y-0">
            {RULES.map((r) => (
              <div key={r.code} className="p-5">
                <span className="font-mono-tech text-xs font-bold text-[var(--phosphor)]">{r.code}</span>
                <h3 className="font-display mt-1.5 text-base font-bold text-[var(--ink-primary)]">
                  {r.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">{r.detail}</p>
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