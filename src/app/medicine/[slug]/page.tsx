import Link from "next/link";
import { notFound } from "next/navigation";
import { getMedicine } from "@/lib/drugs";
import MoleculeSection from "@/components/molecules";
import CountUp from "@/components/count-up";
import { MedicalDisclaimer, NtiCaution } from "@/components/disclaimer-banner";

export const dynamic = "force-dynamic";

const inr = (n: number) => "₹" + n.toFixed(2);

const RELEASE_LABEL: Record<string, string> = {
  ir: "Immediate Release",
  sr: "Sustained / Extended Release",
  dr: "Delayed Release",
};

const FORM_LABEL: Record<string, string> = {
  tablet: "Tablet",
  capsule: "Capsule",
  syrup: "Syrup / Suspension",
  drops: "Drops",
  injection: "Injection",
  cream: "Topical / Cream / Gel",
  inhaler: "Inhaler / Spray",
  powder: "Powder / Sachet",
  other: "Medicine",
};

export default async function MedicinePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const med = await getMedicine(slug);
  if (!med) notFound();

  const bestJan = med.janMatches[0];
  const updatedDate = new Date(med.updatedAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-emerald-700 dark:text-slate-400"
        >
          ← Search another medicine
        </Link>
        <Link
          href={`/calculator?add=${encodeURIComponent(med.slug)}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700"
        >
          + Add to My Medicines
        </Link>
      </div>

      {med.isNti && (
        <div className="mt-4">
          <NtiCaution molecules={med.ntiMolecules} />
        </div>
      )}

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-5 py-5 sm:px-6 dark:border-slate-700">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                {med.name}
              </h1>
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Branded
              </span>
            </div>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Active ingredient:{" "}
              <span className="font-semibold text-slate-900 dark:text-white">
                {med.saltComposition}
              </span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{med.manufacturer}</span>
              <span>·</span>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {FORM_LABEL[med.dosageForm] ?? med.dosageForm}
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {RELEASE_LABEL[med.releaseType] ?? med.releaseType}
              </span>
            </div>
          </div>

          <div className="text-right">
            <div className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-white">
              {inr(med.pricePerUnit)}
              <span className="text-sm font-semibold text-slate-400">/{med.unitLabel}</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              MRP {inr(med.mrp)} · {med.packSizeLabel}
            </div>
          </div>
        </div>

        {/* Hero savings banner if Jan Aushadhi equivalent exists */}
        {bestJan ? (
          <div className="border-b border-slate-200 bg-gradient-to-b from-emerald-50 to-transparent px-5 py-7 text-center sm:px-6 dark:border-slate-700 dark:from-emerald-950/40">
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
              Same-molecule Jan Aushadhi price difference
            </div>
            {bestJan.savingsPerUnit > 0 ? (
              <>
                <div className="mt-1 text-4xl font-black tabular-nums tracking-tight text-emerald-600 sm:text-5xl dark:text-emerald-400">
                  <CountUp value={bestJan.savingsPerUnit} />
                  <span className="text-xl font-bold text-emerald-500/80 sm:text-2xl">
                    /{med.unitLabel}
                  </span>
                </div>
                <div className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {bestJan.savingsPct}% lower per {med.unitLabel}
                  </span>{" "}
                  · {bestJan.product} ({inr(bestJan.pricePerUnit)}/{bestJan.unitLabel})
                </div>
              </>
            ) : (
              <div className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                Jan Aushadhi equivalent ({bestJan.product}) is listed at{" "}
                {inr(bestJan.pricePerUnit)}/{bestJan.unitLabel}.
              </div>
            )}
          </div>
        ) : (
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-5 text-center text-sm text-slate-600 sm:px-6 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
            No exact Jan Aushadhi (PMBJP) match found for this exact strength, dosage form, and
            release profile.
            {med.cheaperBrands.length > 0 && " See same-composition branded options below."}
          </div>
        )}

        {/* Jan Aushadhi equivalent(s) */}
        {med.janMatches.length > 0 && (
          <div className="border-b border-slate-200 px-4 py-4 sm:px-5 dark:border-slate-700">
            <div className="px-2 pb-2 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              Jan Aushadhi (PMBJP) equivalent{med.janMatches.length > 1 ? "s" : ""}
            </div>
            <ul className="space-y-2">
              {med.janMatches.map((j) => (
                <li
                  key={j.code}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 dark:border-emerald-900/70 dark:bg-emerald-950/30"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/generic/${j.code}`}
                      className="font-bold text-slate-900 hover:text-emerald-700 hover:underline dark:text-white dark:hover:text-emerald-400"
                    >
                      {j.product}
                    </Link>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      PMBJP Code #{j.code} · Official Jan Aushadhi · {j.unit} (MRP {inr(j.mrp)})
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {inr(j.pricePerUnit)}
                      <span className="text-xs font-semibold text-emerald-600/70">
                        /{j.unitLabel}
                      </span>
                    </div>
                    {j.savingsPct > 0 && (
                      <span className="inline-block rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                        {j.savingsPct}% cheaper
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Cheapest same-composition branded alternatives */}
        {med.cheaperBrands.length > 0 && (
          <div className="border-b border-slate-200 px-4 py-4 sm:px-5 dark:border-slate-700">
            <div className="px-2 pb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Cheapest same-composition branded alternatives
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {med.cheaperBrands.map((alt) => (
                <li
                  key={alt.slug}
                  className="flex flex-wrap items-center justify-between gap-3 px-2 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/medicine/${alt.slug}`}
                      className="font-semibold text-slate-900 hover:text-emerald-700 hover:underline dark:text-white dark:hover:text-emerald-400"
                    >
                      {alt.name}
                    </Link>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {alt.manufacturer} · {alt.packSizeLabel} (MRP {inr(alt.mrp)})
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {inr(alt.pricePerUnit)}
                      <span className="text-xs font-normal text-slate-400">/{alt.unitLabel}</span>
                    </div>
                    {alt.savingsPct > 0 && (
                      <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {alt.savingsPct}% lower
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Lightweight 2D molecule viewer (3D loads on tap) */}
        <MoleculeSection molecule={med.saltComposition} cids={med.cids} />

        {/* Source & Last Updated */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 px-5 py-3 text-xs text-slate-500 sm:px-6 dark:bg-slate-950/50 dark:text-slate-400">
          <span>
            Sources: PMBJP official catalog (pmbi.co.in) &amp; Indian Medicine Dataset
          </span>
          <span>Last updated: {updatedDate}</span>
        </div>
      </div>

      <div className="mt-5">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}
