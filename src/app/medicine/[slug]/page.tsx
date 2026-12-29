import Link from "next/link";
import { notFound } from "next/navigation";
import { getMedicine } from "@/lib/drugs";
import MoleculeSection from "@/components/molecules";
import CountUp from "@/components/count-up";
import SavingsGauge3D from "@/components/savings-gauge-3d";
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
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      {/* Top utility strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#6bff8e]/15 pb-4">
        <Link
          href="/"
          className="font-mono-tech inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#9bb5a5] transition hover:text-[#6bff8e]"
        >
          ← Scan another medicine
        </Link>
        <Link
          href={`/calculator?add=${encodeURIComponent(med.slug)}`}
          className="font-mono-tech inline-flex items-center gap-1.5 border border-[#6bff8e] bg-[#6bff8e] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#041209] transition hover:bg-[#93ffad]"
        >
          + Add to My Medicines
        </Link>
      </div>

      {med.isNti && (
        <div className="mt-5">
          <NtiCaution molecules={med.ntiMolecules} />
        </div>
      )}

      {/* Split Poster-Scale Branded Readout */}
      <section className="mt-6 grid grid-cols-1 gap-6 border-b border-[#6bff8e]/15 pb-7 md:grid-cols-12 md:items-end">
        <div className="md:col-span-8">
          <div className="font-mono-tech flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wider">
            <span className="border border-[#ffb547]/50 bg-[#ffb547]/15 px-2 py-0.5 font-bold text-[#ffb547]">
              BRANDED SKU
            </span>
            <span className="border border-[#6bff8e]/20 bg-[#0d1511] px-2 py-0.5 text-[#9bb5a5]">
              {FORM_LABEL[med.dosageForm] ?? med.dosageForm}
            </span>
            <span className="border border-[#6bff8e]/20 bg-[#0d1511] px-2 py-0.5 text-[#9bb5a5]">
              {RELEASE_LABEL[med.releaseType] ?? med.releaseType}
            </span>
          </div>

          <h1 className="font-display mt-3 text-3xl font-extrabold uppercase leading-[0.98] tracking-tight text-[#edf5ef] sm:text-5xl">
            {med.name}
          </h1>

          <p className="mt-3 text-sm text-[#9bb5a5]">
            Active salt:{" "}
            <span className="font-semibold text-[#edf5ef]">{med.saltComposition}</span>
          </p>
          <p className="font-mono-tech mt-1 text-xs text-[#769282]">{med.manufacturer}</p>
        </div>

        <div className="border-t border-[#6bff8e]/15 pt-4 md:col-span-4 md:border-t-0 md:border-l md:pt-0 md:pl-6 md:text-right">
          <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#ffb547]">
            Branded Reference MRP
          </div>
          <div className="font-mono-tech mt-1 text-3xl font-bold tabular-nums tracking-tight text-[#ffb547] sm:text-4xl">
            {inr(med.pricePerUnit)}
            <span className="text-sm font-normal text-[#9bb5a5]">/{med.unitLabel}</span>
          </div>
          <div className="font-mono-tech mt-1 text-xs text-[#769282]">
            MRP {inr(med.mrp)} · {med.packSizeLabel}
          </div>
        </div>
      </section>

      {/* Spectral Savings Dissection Stage with 3D Comparison Gauge */}
      {bestJan ? (
        <section className="reticle-box mt-6 grid grid-cols-1 gap-6 border border-[#6bff8e]/30 bg-[#0a130e] p-5 sm:p-6 md:grid-cols-12 md:items-center">
          <div className="md:col-span-7">
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6bff8e]">
              Same-Molecule Jan Aushadhi Delta
            </div>
            {bestJan.savingsPerUnit > 0 ? (
              <>
                <div className="font-mono-tech mt-2 text-4xl font-bold tabular-nums tracking-tight text-[#6bff8e] sm:text-6xl">
                  <CountUp value={bestJan.savingsPerUnit} />
                  <span className="text-xl font-medium text-[#9bb5a5] sm:text-2xl">
                    /{med.unitLabel}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#9bb5a5]">
                  <span className="font-bold text-[#edf5ef]">
                    {bestJan.savingsPct}% lower per {med.unitLabel}
                  </span>{" "}
                  with{" "}
                  <Link
                    href={`/generic/${bestJan.code}`}
                    className="font-semibold text-[#6bff8e] underline underline-offset-4 hover:text-[#93ffad]"
                  >
                    {bestJan.product}
                  </Link>{" "}
                  ({inr(bestJan.pricePerUnit)}/{bestJan.unitLabel})
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm font-medium text-[#edf5ef]">
                Jan Aushadhi equivalent ({bestJan.product}) is listed at{" "}
                <span className="font-mono-tech font-bold text-[#6bff8e]">
                  {inr(bestJan.pricePerUnit)}/{bestJan.unitLabel}
                </span>
                .
              </p>
            )}
          </div>

          <div className="md:col-span-5">
            <SavingsGauge3D
              brandValue={med.pricePerUnit}
              genericValue={bestJan.pricePerUnit}
              brandLabel={`BRAND ${inr(med.pricePerUnit)}`}
              genericLabel={`PMBJP ${inr(bestJan.pricePerUnit)}`}
            />
          </div>
        </section>
      ) : (
        <section className="mt-6 border border-[#6bff8e]/15 bg-[#0a120e] px-5 py-5 text-sm text-[#9bb5a5]">
          No exact Jan Aushadhi (PMBJP) match found for this exact strength, dosage form, and
          release profile.
          {med.cheaperBrands.length > 0 && " See same-composition branded options below."}
        </section>
      )}

      {/* Jan Aushadhi (PMBJP) Equivalents Ledger */}
      {med.janMatches.length > 0 && (
        <section className="mt-8">
          <div className="font-mono-tech border-b border-[#6bff8e]/20 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6bff8e]">
            Official Jan Aushadhi (PMBJP) Match{med.janMatches.length > 1 ? "es" : ""}
          </div>
          <ul className="divide-y divide-[#6bff8e]/15 border-b border-[#6bff8e]/15">
            {med.janMatches.map((j) => (
              <li
                key={j.code}
                className="flex flex-wrap items-center justify-between gap-4 bg-[#0b1510] px-4 py-4 transition hover:bg-[#102018]"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/generic/${j.code}`}
                    className="font-display text-base font-bold text-[#edf5ef] transition hover:text-[#6bff8e]"
                  >
                    {j.product}
                  </Link>
                  <p className="font-mono-tech mt-1 text-xs text-[#769282]">
                    PMBJP #{j.code} · {j.unit} · PACK MRP {inr(j.mrp)}
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono-tech text-xl font-bold tabular-nums text-[#6bff8e]">
                    {inr(j.pricePerUnit)}
                    <span className="text-xs font-normal text-[#9bb5a5]">/{j.unitLabel}</span>
                  </div>
                  {j.savingsPct > 0 && (
                    <span className="font-mono-tech mt-1 inline-block border border-[#6bff8e]/50 bg-[#6bff8e]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#6bff8e]">
                      {j.savingsPct}% LOWER
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Cheapest Same-Composition Branded Alternatives */}
      {med.cheaperBrands.length > 0 && (
        <section className="mt-8">
          <div className="font-mono-tech border-b border-[#6bff8e]/15 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9bb5a5]">
            Cheapest Same-Composition Branded Alternatives
          </div>
          <ul className="divide-y divide-[#6bff8e]/10 border-b border-[#6bff8e]/15">
            {med.cheaperBrands.map((alt) => {
              const barPct =
                med.pricePerUnit > 0
                  ? Math.max(8, Math.min(100, Math.round((alt.pricePerUnit / med.pricePerUnit) * 100)))
                  : 100;
              return (
                <li
                  key={alt.slug}
                  className="flex flex-wrap items-center justify-between gap-4 px-2 py-3.5 transition hover:bg-[#0d1611]"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/medicine/${alt.slug}`}
                      className="font-display text-sm font-bold text-[#edf5ef] transition hover:text-[#6bff8e]"
                    >
                      {alt.name}
                    </Link>
                    <p className="truncate text-xs text-[#769282]">
                      {alt.manufacturer} · {alt.packSizeLabel} (MRP {inr(alt.mrp)})
                    </p>
                    <div className="mt-1.5 h-1 w-full max-w-xs bg-[#15221b]">
                      <div className="h-full bg-[#9bb5a5]/65" style={{ width: `${barPct}%` }} />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-tech text-base font-bold tabular-nums text-[#edf5ef]">
                      {inr(alt.pricePerUnit)}
                      <span className="text-xs font-normal text-[#769282]">/{alt.unitLabel}</span>
                    </div>
                    {alt.savingsPct > 0 && (
                      <div className="font-mono-tech text-[11px] font-semibold text-[#6bff8e]">
                        -{alt.savingsPct}%
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Molecular Identity (2D + on-tap 3D) */}
      <div className="mt-6">
        <MoleculeSection molecule={med.saltComposition} cids={med.cids} />
      </div>

      {/* Provenance & Disclaimer */}
      <div className="font-mono-tech mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#6bff8e]/15 pt-4 text-[11px] text-[#769282]">
        <span>SOURCES: PMBJP (PMBI.CO.IN) &amp; INDIAN MEDICINE DATASET</span>
        <span>UPDATED: {updatedDate}</span>
      </div>

      <div className="mt-5">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}
