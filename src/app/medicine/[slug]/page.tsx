import Link from "next/link";
import { notFound } from "next/navigation";
import { getMedicine } from "@/lib/drugs";
import MoleculeSection from "@/components/molecules";
import CountUp from "@/components/count-up";
import MedicineYearlyEstimator from "@/components/medicine-yearly-estimator";
import { MedicalDisclaimer, NtiCaution } from "@/components/disclaimer-banner";
import ReportPriceButton from "@/components/report-price-button";
import NppaCeiling from "@/components/nppa-ceiling";
import ClassAlternativesSection from "@/components/class-alternatives";
import { getNppaCeilingFor } from "@/lib/nppa-queries";
import { getClassAlternatives } from "@/lib/alternatives-queries";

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
  const [nppa, classAlternatives] = await Promise.all([
    getNppaCeilingFor(med.compositionKey, med.pricePerUnit, med.unitLabel, med.name),
    getClassAlternatives(med.compositionKey, med.isNti, med.ntiMolecules, med.dosageForm),
  ]);
  const updatedDate = new Date(med.updatedAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <main className="film-wipe-enter mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      {/* Top utility strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <Link
          href="/"
          className="font-mono-tech inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[var(--ink-secondary)] transition hover:text-[var(--phosphor)]"
        >
          ← Scan another medicine
        </Link>
        <Link
          href={`/calculator?add=${encodeURIComponent(med.slug)}`}
          className="font-mono-tech inline-flex items-center gap-1.5 border border-[var(--phosphor)] bg-[var(--phosphor)] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)]"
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
      <section className="mt-6 grid grid-cols-1 gap-6 border-b border-[var(--border-hairline)] pb-7 md:grid-cols-12 md:items-end">
        <div className="md:col-span-8">
          <div className="font-mono-tech flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wider">
            <span className="border border-[var(--thermal)]/50 bg-[var(--thermal-soft)] px-2 py-0.5 font-bold text-[var(--thermal)]">
              BRANDED SKU
            </span>
            <span className="border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2 py-0.5 text-[var(--ink-secondary)]">
              {FORM_LABEL[med.dosageForm] ?? med.dosageForm}
            </span>
            <span className="border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2 py-0.5 text-[var(--ink-secondary)]">
              {RELEASE_LABEL[med.releaseType] ?? med.releaseType}
            </span>
          </div>

          <h1 className="font-display mt-3 text-3xl font-extrabold uppercase leading-[0.98] tracking-tight text-[var(--ink-primary)] sm:text-5xl">
            {med.name}
          </h1>

          <p className="mt-3 text-sm text-[var(--ink-secondary)]">
            Active salt:{" "}
            <span className="font-semibold text-[var(--ink-primary)]">{med.saltComposition}</span>
          </p>
          <p className="font-mono-tech mt-1 text-xs text-[var(--ink-muted)]">{med.manufacturer}</p>
        </div>

        <div className="border-t border-[var(--border-hairline)] pt-4 md:col-span-4 md:border-t-0 md:border-l md:pt-0 md:pl-6 md:text-right">
          <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--thermal)]">
            Branded Reference MRP
          </div>
          <div className="font-mono-tech mt-1 text-3xl font-bold tabular-nums tracking-tight text-[var(--thermal)] sm:text-4xl">
            {inr(med.pricePerUnit)}
            <span className="text-sm font-normal text-[var(--ink-secondary)]">/{med.unitLabel}</span>
          </div>
          <div className="font-mono-tech mt-1 text-xs text-[var(--ink-muted)]">
            MRP {inr(med.mrp)} · {med.packSizeLabel}
          </div>
        </div>
      </section>

      {/* Spectral Savings Dissection Stage with 3D Comparison Gauge */}
      {bestJan ? (
        <section className="reticle-box mt-6 grid grid-cols-1 gap-6 border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-6 md:grid-cols-12 md:items-center">
          <div className="md:col-span-7">
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
              Same-Molecule Jan Aushadhi Delta
            </div>
            {bestJan.savingsPerUnit > 0 ? (
              <>
                <div className="font-mono-tech mt-2 text-4xl font-bold tabular-nums tracking-tight text-[var(--phosphor)] sm:text-6xl">
                  <CountUp value={bestJan.savingsPerUnit} />
                  <span className="text-xl font-medium text-[var(--ink-secondary)] sm:text-2xl">
                    /{med.unitLabel}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                  <span className="font-bold text-[var(--ink-primary)]">
                    {bestJan.savingsPct}% lower per {med.unitLabel}
                  </span>{" "}
                  with{" "}
                  <Link
                    href={`/generic/${bestJan.code}`}
                    className="font-semibold text-[var(--phosphor)] underline underline-offset-4 hover:text-[var(--phosphor-hover)]"
                  >
                    {bestJan.product}
                  </Link>{" "}
                  ({inr(bestJan.pricePerUnit)}/{bestJan.unitLabel})
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm font-medium text-[var(--ink-primary)]">
                Jan Aushadhi equivalent ({bestJan.product}) is listed at{" "}
                <span className="font-mono-tech font-bold text-[var(--phosphor)]">
                  {inr(bestJan.pricePerUnit)}/{bestJan.unitLabel}
                </span>
                .
              </p>
            )}
          </div>

          <div className="md:col-span-5 flex flex-col justify-center gap-2 border-t border-[var(--border-hairline)] pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6">
            <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Unit Cost Comparison
            </div>
            <div className="space-y-2">
              <div>
                <div className="font-mono-tech flex justify-between text-xs">
                  <span className="text-[var(--thermal)]">BRANDED</span>
                  <span className="font-bold tabular-nums text-[var(--thermal)]">{inr(med.pricePerUnit)}/{med.unitLabel}</span>
                </div>
                <div className="mt-1 h-2 w-full bg-[var(--thermal)]" />
              </div>
              <div>
                <div className="font-mono-tech flex justify-between text-xs">
                  <span className="text-[var(--phosphor)]">JAN AUSHADHI</span>
                  <span className="font-bold tabular-nums text-[var(--phosphor)]">{inr(bestJan.pricePerUnit)}/{bestJan.unitLabel}</span>
                </div>
                <div className="mt-1 h-2 w-full bg-[var(--bg-panel)]">
                  <div
                    className="h-full bg-[var(--phosphor)]"
                    style={{ width: Math.max(8, Math.min(100, Math.round((bestJan.pricePerUnit / Math.max(0.01, med.pricePerUnit)) * 100))) + "%" }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="mt-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-5 text-sm text-[var(--ink-secondary)]">
          No exact Jan Aushadhi (PMBJP) match found for this exact strength, dosage form, and
          release profile.
          {med.cheaperBrands.length > 0 && " See same-composition branded options below."}
        </section>
      )}

      {nppa && <NppaCeiling info={nppa} unitLabel={med.unitLabel} />}

      {bestJan && (
        <MedicineYearlyEstimator
          brandPricePerUnit={med.pricePerUnit}
          genericPricePerUnit={bestJan.pricePerUnit}
          unitLabel={med.unitLabel}
        />
      )}

      {/* Jan Aushadhi (PMBJP) Equivalents Ledger */}
      {med.janMatches.length > 0 && (
        <section className="mt-8">
          <div className="font-mono-tech border-b border-[var(--border-hairline)] pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
            Official Jan Aushadhi (PMBJP) Match{med.janMatches.length > 1 ? "es" : ""}
          </div>
          <ul className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
            {med.janMatches.map((j) => (
              <li
                key={j.code}
                className="flex flex-wrap items-center justify-between gap-4 bg-[var(--bg-surface)] px-4 py-4 transition hover:bg-[var(--bg-hover)]"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/generic/${j.code}`}
                    className="font-display text-base font-bold text-[var(--ink-primary)] transition hover:text-[var(--phosphor)]"
                  >
                    {j.product}
                  </Link>
                  <p className="font-mono-tech mt-1 text-xs text-[var(--ink-muted)]">
                    PMBJP #{j.code} · {j.unit} · PACK MRP {inr(j.mrp)}
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono-tech text-xl font-bold tabular-nums text-[var(--phosphor)]">
                    {inr(j.pricePerUnit)}
                    <span className="text-xs font-normal text-[var(--ink-secondary)]">/{j.unitLabel}</span>
                  </div>
                  {j.savingsPct > 0 && (
                    <span className="font-mono-tech mt-1 inline-block border border-[var(--border-strong)] bg-[var(--phosphor-soft)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--phosphor)]">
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
          <div className="font-mono-tech border-b border-[var(--border-hairline)] pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
            Cheapest Same-Composition Branded Alternatives
          </div>
          <ul className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
            {med.cheaperBrands.map((alt) => {
              const barPct =
                med.pricePerUnit > 0
                  ? Math.max(8, Math.min(100, Math.round((alt.pricePerUnit / med.pricePerUnit) * 100)))
                  : 100;
              return (
                <li
                  key={alt.slug}
                  className="flex flex-wrap items-center justify-between gap-4 px-2 py-3.5 transition hover:bg-[var(--bg-hover)]"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/medicine/${alt.slug}`}
                      className="font-display text-sm font-bold text-[var(--ink-primary)] transition hover:text-[var(--phosphor)]"
                    >
                      {alt.name}
                    </Link>
                    <p className="truncate text-xs text-[var(--ink-muted)]">
                      {alt.manufacturer} · {alt.packSizeLabel} (MRP {inr(alt.mrp)})
                    </p>
                    <div className="mt-1.5 h-1 w-full max-w-xs bg-[var(--bg-panel)]">
                      <div className="h-full bg-[var(--ink-secondary)]/65" style={{ width: `${barPct}%` }} />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-tech text-base font-bold tabular-nums text-[var(--ink-primary)]">
                      {inr(alt.pricePerUnit)}
                      <span className="text-xs font-normal text-[var(--ink-muted)]">/{alt.unitLabel}</span>
                    </div>
                    {alt.savingsPct > 0 && (
                      <div className="font-mono-tech text-[11px] font-semibold text-[var(--phosphor)]">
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

      {classAlternatives && <ClassAlternativesSection data={classAlternatives} />}

      {/* Molecular Identity (2D + on-tap 3D) */}
      <div className="mt-6">
        <MoleculeSection molecule={med.saltComposition} cids={med.cids} />
      </div>

      {/* Provenance & Report Wrong Price */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
        <div className="font-mono-tech flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--ink-muted)]">
          <span>SOURCES: PMBJP (PMBI.CO.IN) &amp; INDIAN MEDICINE DATASET</span>
          <span>UPDATED: {updatedDate}</span>
        </div>
        <ReportPriceButton
          targetType="medicine"
          medicineSlug={med.slug}
          medicineName={med.name}
          currentMrp={med.mrp}
        />
      </div>

      <div className="mt-5">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}
