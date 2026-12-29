import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getGeneric, getAllGenericCodes } from "@/lib/drugs";
import MoleculeSection from "@/components/molecules";
import { MedicalDisclaimer, NtiCaution } from "@/components/disclaimer-banner";
import ReportPriceButton from "@/components/report-price-button";
import NppaCeiling from "@/components/nppa-ceiling";
import ClassAlternativesSection from "@/components/class-alternatives";
import { getNppaCeilingFor } from "@/lib/nppa-queries";
import { getClassAlternatives } from "@/lib/alternatives-queries";
import SameMedicinePrices from "@/components/same-medicine-prices";
import { loadPriceComparison } from "@/lib/price-compare-queries";
import PriceDetail from "@/components/price-detail";
import { priceDetail } from "@/lib/price-detail";

export const dynamicParams = true;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const generic = await getGeneric(code);
  if (!generic) return { title: "Jan Aushadhi product not found" };
  const title = generic.product + " — Jan Aushadhi price";
  const description =
    "Official PMBJP Jan Aushadhi price for " + generic.product + ": " +
    inr(generic.mrp / Math.max(1, generic.unitCount)) + "/" + (generic.unitLabel || "unit") +
    ". Compare branded medicines with the same salt.";
  return {
    title,
    description,
    alternates: { canonical: "/generic/" + generic.code },
    openGraph: { title: title + " | MedSaver", description, url: "/generic/" + generic.code },
    twitter: { card: "summary_large_image", title: title + " | MedSaver", description },
  };
}

const inr = (n: number) => "₹" + n.toFixed(2);

export async function generateStaticParams() {
  try {
    const codes = await getAllGenericCodes();
    return codes.map((code) => ({ code }));
  } catch {
    return [];
  }
}

export default async function GenericPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const g = await getGeneric(code);
  if (!g) notFound();

  const perU = g.mrp / (g.unitCount > 0 ? g.unitCount : 1);
  const [nppa, classAlternatives, priceComparison] = await Promise.all([
    getNppaCeilingFor(g.compositionKey, perU, g.unitLabel, g.product),
    getClassAlternatives(g.compositionKey, g.isNti, [], g.dosageForm),
    loadPriceComparison({
      compositionKey: g.compositionKey ?? "",
      reference: { pricePerUnit: perU, unitLabel: g.unitLabel },
      excludeJanCode: g.code,
    }),
  ]);
  const updatedDate = new Date(g.updatedAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <main className="film-wipe-enter mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-8 sm:py-10">
      <div>
        <Link
          href="/"
          className="font-mono-tech inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[var(--ink-secondary)] transition hover:text-[var(--phosphor)]"
        >
          ← Scan another medicine
        </Link>
      </div>

      {g.isNti && (
        <div className="mt-6">
          <NtiCaution molecules={[]} />
        </div>
      )}

      {/* Header */}
      <header className="mt-8 sm:mt-12">
        <div className="font-mono-tech flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          <span className="font-bold text-[var(--phosphor)]">Official Jan Aushadhi</span>
          <span aria-hidden="true">·</span>
          <span>PMBJP #{g.code}</span>
        </div>
        <h1 className="font-display mt-3 text-[2rem] font-extrabold uppercase leading-[1.02] tracking-tight text-[var(--ink-primary)] sm:text-5xl lg:text-[3.4rem]">
          {g.product}
        </h1>
        <p className="font-mono-tech mt-4 text-xs uppercase tracking-wider text-[var(--ink-muted)]">
          PACK: {g.unit} · UPDATED: {updatedDate}
        </p>
      </header>

      <div className="mt-10 sm:mt-12">
        {/* Price */}
        <section
          aria-labelledby="generic-price-heading"
          className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-6 sm:px-8 sm:py-8"
        >
          <h2
            id="generic-price-heading"
            className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]"
          >
            Jan Aushadhi price · PMBJP unit rate
          </h2>
          <div className="font-mono-tech mt-3 text-[2.6rem] font-bold leading-none tabular-nums tracking-tight text-[var(--phosphor)] sm:text-5xl">
            <PriceDetail
              detail={priceDetail({
                title: g.product,
                kind: "jan",
                pricePerUnit: perU,
                unitLabel: g.unitLabel,
                packMrp: g.mrp,
                packLabel: g.unit,
                unitsPerDay: 1,
              })}
            >
              {inr(perU)}
              <span className="ml-1 text-base font-medium text-[var(--ink-secondary)] sm:text-lg">/{g.unitLabel}</span>
            </PriceDetail>
          </div>
          <p className="font-mono-tech mt-3 text-xs text-[var(--ink-muted)]">
            MRP {inr(g.mrp)} · {g.unit}
          </p>
        </section>

        {nppa && (
          <div className="mt-6">
            <NppaCeiling info={nppa} unitLabel={g.unitLabel} listedPrice={perU} />
          </div>
        )}

        <div className="mt-14 space-y-14 sm:mt-16 lg:space-y-16">
          <MoleculeSection molecule={g.product} cids={g.cids} />

          {classAlternatives && <ClassAlternativesSection data={classAlternatives} />}

          {priceComparison && (
            <SameMedicinePrices
              reference={{
                kind: "jan",
                name: g.product,
                manufacturer: "Jan Aushadhi · PMBJP #" + g.code,
                packLabel: g.unit,
                mrp: g.mrp,
                pricePerUnit: perU,
                unitLabel: g.unitLabel,
              }}
              rows={priceComparison.rows}
              excluded={priceComparison.excluded}
              janNotCheaper={priceComparison.janNotCheaper}
              brandBeatsJan={priceComparison.brandBeatsJan}
              ownDoseControl
            />
          )}

          {g.siblings.length > 0 && (
            <section aria-labelledby="siblings-heading">
              <div className="mb-5">
                <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                  Jan Aushadhi · PMBJP
                </div>
                <h2
                  id="siblings-heading"
                  className="font-display mt-1.5 text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl"
                >
                  Other Jan Aushadhi packs · same composition
                </h2>
              </div>
              <ul className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                {g.siblings.map((s) => (
                  <li key={s.code} className="flex items-center justify-between gap-4 px-1 py-4 text-sm sm:px-2">
                    <Link
                      href={`/generic/${s.code}`}
                      className="font-display font-bold text-[var(--ink-primary)] transition hover:text-[var(--phosphor)]"
                    >
                      {s.product} <span className="font-mono-tech text-xs font-normal text-[var(--ink-muted)]">({s.unit})</span>
                    </Link>
                    <PriceDetail
                      detail={priceDetail({
                        title: s.product,
                        kind: "jan",
                        pricePerUnit: s.mrp / (s.unitCount > 0 ? s.unitCount : 1),
                        unitLabel: s.unitLabel,
                        packMrp: s.mrp,
                        packLabel: s.unit,
                        unitsPerDay: 1,
                      })}
                    >
                      <span className="font-mono-tech shrink-0 font-bold tabular-nums text-[var(--phosphor)]">
                        {inr(s.mrp / (s.unitCount > 0 ? s.unitCount : 1))}/{s.unitLabel}
                      </span>
                    </PriceDetail>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="generic-report-heading" className="border-t border-[var(--border-hairline)] pt-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="generic-report-heading" className="font-display text-lg font-bold tracking-tight text-[var(--ink-primary)]">
                  Spot a wrong price?
                </h2>
                <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                  Tell us and we&apos;ll check this listing against the official PMBJP price list.
                </p>
                <div className="font-mono-tech mt-3 text-[11px] text-[var(--ink-muted)]">
                  SOURCE: PMBJP OFFICIAL PRICE LIST (PMBI.CO.IN)
                </div>
              </div>
              <ReportPriceButton
                targetType="generic"
                medicineSlug={g.code}
                medicineName={g.product}
                currentMrp={g.mrp}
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
