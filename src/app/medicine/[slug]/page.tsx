import Link from "next/link";
import { notFound } from "next/navigation";
import { getMedicine } from "@/lib/drugs";
import MoleculeSection from "@/components/molecules";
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

function SectionHeading({
  id,
  eyebrow,
  title,
  tone = "muted",
}: {
  id: string;
  eyebrow: string;
  title: string;
  tone?: "muted" | "phosphor";
}) {
  return (
    <div className="mb-5">
      <div
        className={
          "font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] " +
          (tone === "phosphor" ? "text-[var(--phosphor)]" : "text-[var(--ink-muted)]")
        }
      >
        {eyebrow}
      </div>
      <h2
        id={id}
        className="font-display mt-1.5 text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl"
      >
        {title}
      </h2>
    </div>
  );
}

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

  const saves = Boolean(bestJan && bestJan.savingsPerUnit > 0);
  const jaBarPct = bestJan
    ? Math.max(6, Math.min(100, Math.round((bestJan.pricePerUnit / Math.max(0.01, med.pricePerUnit)) * 100)))
    : 100;

  return (
    <main className="film-wipe-enter mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-8 sm:py-10">
      {/* Top utility strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="font-mono-tech inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[var(--ink-secondary)] transition hover:text-[var(--phosphor)]"
        >
          ← Scan another medicine
        </Link>
        <Link
          href={`/calculator?add=${encodeURIComponent(med.slug)}`}
          className="font-mono-tech inline-flex items-center gap-1.5 border border-[var(--phosphor)] bg-[var(--phosphor)] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)]"
        >
          + Add to My Medicines
        </Link>
      </div>

      {med.isNti && (
        <div className="mt-6">
          <NtiCaution molecules={med.ntiMolecules} />
        </div>
      )}

      {/* Header: name first, one quiet meta line */}
      <header className="mt-8 sm:mt-12">
        <div className="font-mono-tech flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          <span className="font-bold text-[var(--thermal)]">Branded</span>
          <span aria-hidden="true">·</span>
          <span>{FORM_LABEL[med.dosageForm] ?? med.dosageForm}</span>
          <span aria-hidden="true">·</span>
          <span>{RELEASE_LABEL[med.releaseType] ?? med.releaseType}</span>
        </div>

        <h1 className="font-display mt-3 text-[2rem] font-extrabold uppercase leading-[1.02] tracking-tight text-[var(--ink-primary)] sm:text-5xl lg:text-[3.4rem]">
          {med.name}
        </h1>

        <p className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[15px] text-[var(--ink-secondary)]">
          <span>
            Active salt: <span className="font-semibold text-[var(--ink-primary)]">{med.saltComposition}</span>
          </span>
          <span aria-hidden="true" className="text-[var(--ink-muted)]">·</span>
          <span>{med.manufacturer}</span>
        </p>
        <p className="font-mono-tech mt-1.5 text-xs text-[var(--ink-muted)]">
          Pack MRP {inr(med.mrp)} · {med.packSizeLabel} · {inr(med.pricePerUnit)}/{med.unitLabel}
        </p>
      </header>

      <div
        className={
          "mt-10 grid grid-cols-1 gap-y-12 sm:mt-12 " +
          (bestJan ? "lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-12 xl:grid-cols-[minmax(0,1fr)_400px]" : "")
        }
      >
        {/* Primary comparison */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          {bestJan ? (
            <section
              data-testid="price-comparison"
              aria-labelledby="price-comparison-heading"
              className="border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4 sm:px-8">
                <h2
                  id="price-comparison-heading"
                  className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-secondary)]"
                >
                  Price comparison · same salt, strength &amp; form
                </h2>
                {saves && (
                  <span className="font-mono-tech inline-flex shrink-0 items-center whitespace-nowrap border border-[var(--phosphor)]/40 bg-[var(--phosphor-soft)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--phosphor)]">
                    {bestJan.savingsPct}% lower
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2">
                {/* Branded */}
                <div className="px-5 py-6 sm:px-8 sm:py-8">
                  <div className="font-mono-tech flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--thermal)]">
                    <span aria-hidden="true" className="inline-block h-2 w-2 bg-[var(--thermal)]" />
                    Branded price
                  </div>
                  <div className="font-mono-tech mt-3 text-[2.6rem] font-bold leading-none tabular-nums tracking-tight text-[var(--thermal)] sm:text-5xl">
                    {inr(med.pricePerUnit)}
                    <span className="ml-1 text-base font-medium text-[var(--ink-secondary)] sm:text-lg">/{med.unitLabel}</span>
                  </div>
                  <p className="font-display mt-4 text-base font-bold leading-snug text-[var(--ink-primary)] sm:text-lg">
                    {med.name}
                  </p>
                  <p className="font-mono-tech mt-1 text-xs text-[var(--ink-muted)]">
                    MRP {inr(med.mrp)} · {med.packSizeLabel}
                  </p>
                  <div className="mt-5 h-1.5 w-full bg-[var(--bg-panel)]" aria-hidden="true">
                    <div className="h-full bg-[var(--thermal)]" style={{ width: "100%" }} />
                  </div>
                </div>

                {/* Jan Aushadhi */}
                <div className="border-t border-[var(--border-hairline)] bg-[var(--phosphor-soft)]/40 px-5 py-6 sm:border-l sm:border-t-0 sm:px-8 sm:py-8">
                  <div className="font-mono-tech flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
                    <span aria-hidden="true" className="inline-block h-2 w-2 bg-[var(--phosphor)]" />
                    Jan Aushadhi price
                  </div>
                  <div className="font-mono-tech mt-3 text-[2.6rem] font-bold leading-none tabular-nums tracking-tight text-[var(--phosphor)] sm:text-5xl">
                    {inr(bestJan.pricePerUnit)}
                    <span className="ml-1 text-base font-medium text-[var(--ink-secondary)] sm:text-lg">/{bestJan.unitLabel}</span>
                  </div>
                  <p className="mt-4">
                    <Link
                      href={`/generic/${bestJan.code}`}
                      className="font-display text-base font-bold leading-snug text-[var(--ink-primary)] underline decoration-[var(--phosphor)]/60 underline-offset-4 transition hover:text-[var(--phosphor)] sm:text-lg"
                    >
                      {bestJan.product} <span aria-hidden="true">→</span>
                    </Link>
                  </p>
                  <p className="font-mono-tech mt-1 text-xs text-[var(--ink-muted)]">
                    PMBJP #{bestJan.code} · {bestJan.unit} · PACK MRP {inr(bestJan.mrp)}
                  </p>
                  <div className="mt-5 h-1.5 w-full bg-[var(--bg-panel)]" aria-hidden="true">
                    <div className="h-full bg-[var(--phosphor)]" style={{ width: jaBarPct + "%" }} />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--border-hairline)] px-5 py-4 text-sm text-[var(--ink-secondary)] sm:px-8">
                {saves ? (
                  <>
                    <span className="font-mono-tech text-base font-bold tabular-nums text-[var(--phosphor)]">
                      Save {inr(bestJan.savingsPerUnit)}/{med.unitLabel}
                    </span>
                    <span>
                      · {bestJan.savingsPct}% lower per {med.unitLabel} with the Jan Aushadhi equivalent
                    </span>
                  </>
                ) : (
                  <span>
                    The Jan Aushadhi equivalent is listed at {inr(bestJan.pricePerUnit)}/{bestJan.unitLabel}, which is not
                    lower than this brand.
                  </span>
                )}
              </div>
            </section>
          ) : (
            <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-6 sm:px-8 sm:py-8">
              <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--thermal)]">
                Branded price
              </div>
              <div className="font-mono-tech mt-3 text-[2.6rem] font-bold leading-none tabular-nums tracking-tight text-[var(--thermal)] sm:text-5xl">
                {inr(med.pricePerUnit)}
                <span className="ml-1 text-base font-medium text-[var(--ink-secondary)] sm:text-lg">/{med.unitLabel}</span>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                No exact Jan Aushadhi (PMBJP) match found for this exact strength, dosage form, and
                release profile.
                {med.cheaperBrands.length > 0 && " See same-composition branded options below."}
              </p>
            </section>
          )}

          {nppa && (
            <div className="mt-6">
              <NppaCeiling info={nppa} unitLabel={med.unitLabel} />
            </div>
          )}
        </div>

        {/* Yearly savings panel: after NPPA on mobile, sticky right column on desktop */}
        {bestJan && (
          <aside
            aria-labelledby="yearly-savings-heading"
            className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2"
          >
            <div className="lg:sticky lg:top-24">
              <MedicineYearlyEstimator
                brandPricePerUnit={med.pricePerUnit}
                genericPricePerUnit={bestJan.pricePerUnit}
                unitLabel={med.unitLabel}
                layout="panel"
              />
            </div>
          </aside>
        )}

        {/* Detail sections */}
        <div className="min-w-0 space-y-14 lg:col-start-1 lg:row-start-2 lg:space-y-16">
          {/* Jan Aushadhi (PMBJP) Equivalents Ledger */}
          {med.janMatches.length > 0 && (
            <section aria-labelledby="jan-matches-heading">
              <SectionHeading
                id="jan-matches-heading"
                eyebrow="Jan Aushadhi · PMBJP"
                title={`Official Jan Aushadhi match${med.janMatches.length > 1 ? "es" : ""}`}
                tone="phosphor"
              />
              <ul className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                {med.janMatches.map((j) => (
                  <li
                    key={j.code}
                    className="flex flex-wrap items-center justify-between gap-4 px-1 py-5 transition hover:bg-[var(--bg-hover)] sm:px-2"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/generic/${j.code}`}
                        className="font-display text-base font-bold text-[var(--ink-primary)] transition hover:text-[var(--phosphor)] sm:text-lg"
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
                        <span className="font-mono-tech mt-1 inline-block text-[11px] font-bold uppercase tracking-wider text-[var(--phosphor)]">
                          {j.savingsPct}% lower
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
            <section aria-labelledby="cheaper-brands-heading">
              <SectionHeading
                id="cheaper-brands-heading"
                eyebrow="Same composition · other brands"
                title="Cheaper branded alternatives"
              />
              <ul className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                {med.cheaperBrands.map((alt) => {
                  const barPct =
                    med.pricePerUnit > 0
                      ? Math.max(8, Math.min(100, Math.round((alt.pricePerUnit / med.pricePerUnit) * 100)))
                      : 100;
                  return (
                    <li
                      key={alt.slug}
                      className="flex flex-wrap items-center justify-between gap-4 px-1 py-4 transition hover:bg-[var(--bg-hover)] sm:px-2"
                    >
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/medicine/${alt.slug}`}
                          className="font-display text-[15px] font-bold text-[var(--ink-primary)] transition hover:text-[var(--phosphor)]"
                        >
                          {alt.name}
                        </Link>
                        <p className="truncate text-xs text-[var(--ink-muted)]">
                          {alt.manufacturer} · {alt.packSizeLabel} (MRP {inr(alt.mrp)})
                        </p>
                        <div className="mt-2 h-1 w-full max-w-xs bg-[var(--bg-panel)]" aria-hidden="true">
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
          <MoleculeSection molecule={med.saltComposition} cids={med.cids} />

          {/* Provenance & Report Wrong Price */}
          <section aria-labelledby="report-heading" className="border-t border-[var(--border-hairline)] pt-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="report-heading" className="font-display text-lg font-bold tracking-tight text-[var(--ink-primary)]">
                  Spot a wrong price?
                </h2>
                <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                  Tell us and we&apos;ll check this listing against the current MRP.
                </p>
                <div className="font-mono-tech mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--ink-muted)]">
                  <span>SOURCES: PMBJP (PMBI.CO.IN) &amp; INDIAN MEDICINE DATASET</span>
                  <span>UPDATED: {updatedDate}</span>
                </div>
              </div>
              <ReportPriceButton
                targetType="medicine"
                medicineSlug={med.slug}
                medicineName={med.name}
                currentMrp={med.mrp}
              />
            </div>
          </section>
        </div>
      </div>

      <div className="mt-14">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}
