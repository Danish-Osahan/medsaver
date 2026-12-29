import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMedicine } from "@/lib/drugs";
import MoleculeSection from "@/components/molecules";
import MedicineYearlyEstimator, { MedicineShareAction } from "@/components/medicine-yearly-estimator";
import { MedicalDisclaimer, NtiCaution } from "@/components/disclaimer-banner";
import ReportPriceButton from "@/components/report-price-button";
import NppaCeiling from "@/components/nppa-ceiling";
import ClassAlternativesSection from "@/components/class-alternatives";
import { getNppaCeilingFor } from "@/lib/nppa-queries";
import { getClassAlternatives } from "@/lib/alternatives-queries";
import SameMedicinePrices from "@/components/same-medicine-prices";
import { DoseProvider } from "@/components/dose-context";
import { loadPriceComparison } from "@/lib/price-compare-queries";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const med = await getMedicine(slug);
  if (!med) return { title: "Medicine not found" };
  const jan = med.janMatches[0];
  const title = med.name + " price vs Jan Aushadhi generic";
  const priceBit =
    med.pricePerUnit > 0
      ? "Branded price " + inr(med.pricePerUnit) + "/" + med.unitLabel
      : "Branded MRP not listed";
  const janBit = jan
    ? "; Jan Aushadhi " +
      inr(jan.pricePerUnit) +
      "/" +
      jan.unitLabel +
      (med.pricePerUnit > 0 && jan.pricePerUnit < med.pricePerUnit
        ? " (" + Math.round(((med.pricePerUnit - jan.pricePerUnit) / med.pricePerUnit) * 100) + "% lower)"
        : "")
    : ".";
  const description =
    med.name + ": " + priceBit + janBit + " Same salt, strength and form. Informational only.";
  const image = "/api/share-card?medicine=" + encodeURIComponent(med.slug);
  return {
    title,
    description,
    alternates: { canonical: "/medicine/" + med.slug },
    openGraph: {
      title: title + " | MedSaver",
      description,
      url: "/medicine/" + med.slug,
      images: [{ url: image, width: 1200, height: 630, alt: med.name + " price comparison" }],
    },
    twitter: {
      card: "summary_large_image",
      title: title + " | MedSaver",
      description,
      images: [image],
    },
  };
}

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
  const priceUnknown = med.source === "curated" && med.pricePerUnit <= 0;
  const [nppa, classAlternatives, priceComparison] = await Promise.all([
    getNppaCeilingFor(med.compositionKey, med.pricePerUnit, med.unitLabel, med.name),
    getClassAlternatives(med.compositionKey, med.isNti, med.ntiMolecules, med.dosageForm),
    loadPriceComparison({
      compositionKey: med.compositionKey,
      reference: { pricePerUnit: med.pricePerUnit, unitLabel: med.unitLabel },
      excludeMedicineId: med.id,
    }),
  ]);
  const updatedDate = new Date(med.updatedAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <main className="film-wipe-enter mx-auto w-full max-w-[1080px] flex-1 px-4 py-6 sm:px-8 sm:py-10">
      <DoseProvider>
        {/* Top utility strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-secondary)] transition hover:text-[var(--phosphor)]"
          >
            ← Search another medicine
          </Link>
          <Link
            href={`/calculator?add=${encodeURIComponent(med.slug)}`}
            className="border border-[var(--phosphor)] bg-[var(--phosphor)] px-4 py-2 text-xs font-bold text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)]"
          >
            + Add to calculator
          </Link>
        </div>

        {med.isNti && (
          <div className="mt-6">
            <NtiCaution molecules={med.ntiMolecules} />
          </div>
        )}

        {/* Header: clean name, salt, maker */}
        <header className="mt-10 sm:mt-12">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[var(--ink-muted)]">
            <span>{FORM_LABEL[med.dosageForm] ?? med.dosageForm}</span>
            <span aria-hidden="true">·</span>
            <span>{RELEASE_LABEL[med.releaseType] ?? med.releaseType}</span>
          </div>

          <h1 className="font-display mt-2.5 text-3xl font-extrabold leading-[1.05] tracking-tight text-[var(--ink-primary)] sm:text-5xl">
            {med.name}
          </h1>

          <p className="mt-3.5 flex flex-col gap-y-0.5 text-[15px] text-[var(--ink-secondary)] sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2.5">
            <span className="font-semibold text-[var(--ink-primary)]">{med.saltComposition}</span>
            <span aria-hidden="true" className="hidden text-[var(--ink-muted)] sm:inline">·</span>
            <span>{med.manufacturer}</span>
          </p>
        </header>

        {/* Full-width vertical flow */}
        <div className="mt-10 space-y-14 sm:mt-12 sm:space-y-16">
          {/* Hero: poster-scale savings headline + the three choice cards */}
          {priceComparison && !priceUnknown ? (
            <SameMedicinePrices
              reference={{
                kind: "brand",
                name: med.name,
                manufacturer: med.manufacturer,
                packLabel: med.packSizeLabel,
                mrp: med.mrp,
                pricePerUnit: med.pricePerUnit,
                unitLabel: med.unitLabel,
              }}
              rows={priceComparison.rows}
              excluded={priceComparison.excluded}
              janNotCheaper={priceComparison.janNotCheaper}
              brandBeatsJan={priceComparison.brandBeatsJan}
              ownDoseControl={!bestJan}
              hero
            />
          ) : (
            <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-7 sm:px-8">
              <div className="text-xs font-semibold text-[var(--thermal)]">Branded price</div>
              <div className="font-mono-tech mt-3 text-4xl font-bold leading-none tabular-nums tracking-tight text-[var(--thermal)] sm:text-5xl">
                {priceUnknown ? "MRP not listed" : inr(med.pricePerUnit)}
                {!priceUnknown && (
                  <span className="ml-1 text-base font-medium text-[var(--ink-secondary)]">
                    /{med.unitLabel}
                  </span>
                )}
              </div>
              {bestJan ? (
                <p className="mt-4 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Jan Aushadhi lists{" "}
                  <Link
                    href={"/generic/" + encodeURIComponent(bestJan.code)}
                    className="font-semibold text-[var(--phosphor)] underline underline-offset-4"
                  >
                    {bestJan.product}
                  </Link>{" "}
                  at{" "}
                  <span className="font-mono-tech font-semibold text-[var(--phosphor)]">
                    {inr(bestJan.pricePerUnit)}/{bestJan.unitLabel}
                  </span>
                  . This brand&apos;s MRP is not listed, so no savings figure is shown.
                </p>
              ) : (
                <p className="mt-4 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  No exact Jan Aushadhi (PMBJP) match found for this exact strength, dosage form, and
                  release profile.
                </p>
              )}
            </section>
          )}

          {/* Signature visual: wide "Your year" band with bigger, centered 3D pill stacks */}
          {bestJan && !priceUnknown && (
            <MedicineYearlyEstimator
              brandName={med.name}
              janName="Jan Aushadhi"
              brandPricePerUnit={med.pricePerUnit}
              genericPricePerUnit={bestJan.pricePerUnit}
              unitLabel={med.unitLabel}
              dosageForm={med.dosageForm}
            />
          )}

          {/* Calm NPPA ceiling price line */}
          {nppa && (
            <NppaCeiling
              info={nppa}
              unitLabel={med.unitLabel}
              listedPrice={priceUnknown ? null : med.pricePerUnit}
            />
          )}

          {/* Compact class alternatives */}
          {classAlternatives && <ClassAlternativesSection data={classAlternatives} />}

          {/* Molecular Identity */}
          <MoleculeSection molecule={med.saltComposition} cids={med.cids} />

          {/* Bottom utility band: compact Share action + Report wrong price */}
          <section
            id="report-wrong-price"
            aria-labelledby="report-heading"
            className="border-t border-[var(--border-hairline)] pt-8"
          >
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:items-start">
              {bestJan && !priceUnknown && (
                <div>
                  <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                    Share this comparison
                  </h2>
                  <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                    Send a clean savings card with no personal data.
                  </p>
                  <div className="mt-4">
                    <MedicineShareAction
                      brandPricePerUnit={med.pricePerUnit}
                      genericPricePerUnit={bestJan.pricePerUnit}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2
                    id="report-heading"
                    className="font-display text-base font-bold text-[var(--ink-primary)]"
                  >
                    Spot a wrong price?
                  </h2>
                  <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                    Tell us and we&apos;ll check this listing against the current MRP.
                  </p>
                  <p className="mt-3 text-xs text-[var(--ink-muted)]">
                    Sources: PMBJP (pmbi.co.in) &amp; Indian Medicine Dataset · Updated {updatedDate}
                  </p>
                </div>
                <ReportPriceButton
                  targetType="medicine"
                  medicineSlug={med.slug}
                  medicineName={med.name}
                  currentMrp={med.mrp}
                />
              </div>
            </div>
          </section>
        </div>

        <div className="mt-14">
          <MedicalDisclaimer />
        </div>
      </DoseProvider>
    </main>
  );
}
