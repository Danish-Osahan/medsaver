"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { SearchHit } from "@/lib/drugs";
import ShaderHero from "@/components/shader-hero";
import Mascot from "@/components/mascot";

const EXAMPLES = ["Dolo 650", "Pan 40", "Augmentin", "Cetzine", "Nicip"];

const POPULAR = [
  { slug: "paracetamol-650", brand: "Dolo 650", mol: "Paracetamol 650mg" },
  { slug: "pantoprazole-40", brand: "Pan 40", mol: "Pantoprazole 40mg" },
  { slug: "amoxicillin-clavulanate-625", brand: "Augmentin 625", mol: "Amoxicillin + Clav" },
  { slug: "azithromycin-500", brand: "Azithral 500", mol: "Azithromycin 500mg" },
  { slug: "cetirizine-10", brand: "Cetzine 10", mol: "Cetirizine 10mg" },
  { slug: "metformin-500", brand: "Glycomet 500", mol: "Metformin 500mg" },
  { slug: "amlodipine-5", brand: "Amlopres 5", mol: "Amlodipine 5mg" },
];

const STEPS = [
  { n: "1", t: "Search your medicine", d: "Type a brand (Dolo, Pan, Nicip) or a molecule name." },
  { n: "2", t: "See the same molecule", d: "The identical active ingredient, rendered in 3D, across every option." },
  { n: "3", t: "Save at Jan Aushadhi", d: "Real government generic prices, compared per tablet — save up to 90%." },
];

export default function Home() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const s = q.trim();
    if (!s) {
      setHits([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(s)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => {
          setHits(d);
          setLoading(false);
        })
        .catch((e) => {
          if (e.name !== "AbortError") setLoading(false);
        });
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const showDropdown = q.trim().length > 0;
  const goTo = (href: string) => router.push(href);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (hits[0]) goTo(hits[0].href);
  }

  return (
    <main className="flex-1">
      {/* HERO — full-bleed animated shader */}
      <section className="relative isolate z-20 flex min-h-[86vh] flex-col items-center justify-center px-5 py-20 text-center">
        <ShaderHero />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_50%_10%,rgba(6,14,20,0.25),rgba(6,14,20,0.7))]" />

        <span className="stagger inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-emerald-100 backdrop-blur" style={{ animationDelay: "0.05s" }}>
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          Real Jan Aushadhi + NPPA price data
        </span>

        <h1 className="stagger mx-auto mt-6 max-w-4xl text-balance text-5xl font-extrabold leading-[1.02] tracking-tight text-white sm:text-6xl md:text-7xl" style={{ animationDelay: "0.15s" }}>
          The same medicine.<br />
          <span className="bg-gradient-to-r from-emerald-300 to-teal-200 bg-clip-text text-transparent">Up to 90% cheaper.</span>
        </h1>

        <p className="stagger mx-auto mt-5 max-w-xl text-balance text-lg text-white/80" style={{ animationDelay: "0.28s" }}>
          Search any branded drug. See the identical generic, the government price, and exactly how much you overpay — down to the tablet.
        </p>

        {showDropdown && (
          <button
            type="button"
            aria-label="Close search"
            onClick={() => setQ("")}
            className="fixed inset-0 z-30 cursor-default bg-slate-950/60 backdrop-blur-sm"
          />
        )}

        <form onSubmit={onSubmit} className="stagger relative z-40 mx-auto mt-9 w-full max-w-xl" style={{ animationDelay: "0.4s" }}>
          <div className="flex items-center gap-2 rounded-full border border-white/60 bg-white p-2 pl-5 shadow-2xl focus-within:ring-4 focus-within:ring-emerald-400/40">
            <svg className="h-5 w-5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Try Dolo 650, Nicip, or paracetamol…"
              className="min-w-0 flex-1 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400"
            />
            <button type="submit" className="shrink-0 rounded-full bg-emerald-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 active:scale-95">
              Search
            </button>
          </div>

          {showDropdown && (
            <div className="absolute left-0 right-0 top-[calc(100%+8px)] overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-2xl">
              {loading ? (
                <div className="flex items-center gap-3 px-5 py-4 text-sm text-slate-500">
                  <Mascot size={26} loading />
                  Searching medicines…
                </div>
              ) : hits.length > 0 ? (
                <ul className="max-h-[22rem] divide-y divide-slate-100 overflow-y-auto overscroll-contain">
                  {hits.map((h) => (
                    <li key={h.href}>
                      <button type="button" onClick={() => goTo(h.href)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-emerald-50">
                        <span className={"grid h-9 w-9 shrink-0 place-items-center rounded-lg " + (h.tag === "Jan Aushadhi" ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600")}>
                          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                            <path d="M4.5 12.5l8-8a4 4 0 015.5 5.5l-8 8a4 4 0 01-5.5-5.5z" />
                            <path d="M8.5 8.5l7 7" />
                          </svg>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-slate-900">{h.label}</span>
                          <span className="block truncate text-xs text-slate-500">{h.sub}</span>
                        </span>
                        <span className={"shrink-0 rounded-md px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-wide " + (h.tag === "Jan Aushadhi" ? "bg-emerald-600 text-white" : "border border-amber-300 bg-amber-50 text-amber-700")}>
                          {h.tag}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="px-5 py-4 text-sm text-slate-500">
                  No match for “{q.trim()}”. Try the <span className="font-semibold text-slate-700">generic name</span> (e.g. paracetamol).
                </div>
              )}
            </div>
          )}

          {!showDropdown && (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {EXAMPLES.map((c) => (
                <button key={c} type="button" onClick={() => setQ(c)} className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-emerald-50 backdrop-blur transition hover:bg-white/20">
                  {c}
                </button>
              ))}
            </div>
          )}
        </form>

        <div className="stagger absolute bottom-6 flex flex-col items-center gap-1 text-white/50" style={{ animationDelay: "0.7s" }}>
          <span className="text-xs font-medium uppercase tracking-widest">Popular medicines</span>
          <svg className="h-4 w-4 animate-bounce" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M6 9l6 6 6-6" /></svg>
        </div>
      </section>

      {/* POPULAR medicines */}
      <section className="mx-auto max-w-4xl px-5 py-16">
        <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Popular medicines</h2>
        <p className="mt-1 text-center text-sm text-slate-500 dark:text-slate-400">Tap one to see the same molecule, cheaper.</p>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {POPULAR.map((p) => (
            <Link
              key={p.slug}
              href={`/drug/${p.slug}`}
              className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="text-base font-bold text-slate-900 group-hover:text-emerald-700 dark:text-white dark:group-hover:text-emerald-400">{p.brand}</div>
              <div className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{p.mol}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/50">
        <div className="mx-auto max-w-4xl px-5 py-16">
          <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">How it works</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="text-center">
                <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-emerald-600 text-lg font-black text-white">{s.n}</div>
                <div className="mt-3 font-bold text-slate-900 dark:text-white">{s.t}</div>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{s.d}</p>
              </div>
            ))}
          </div>
          <p className="mt-10 text-center text-xs text-slate-400 dark:text-slate-500">
            Jan Aushadhi prices from the official PMBJP list · molecule structures from PubChem · branded/generic MRPs curated · Not medical advice
          </p>
        </div>
      </section>
    </main>
  );
}
