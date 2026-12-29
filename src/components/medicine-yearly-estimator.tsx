"use client";

import { useState } from "react";
import CountUp from "@/components/count-up";
import PillStacks3D from "@/components/pill-stacks-3d";
import ShareSavingsCard from "@/components/share-savings-card";
import { useDose } from "@/components/dose-context";
import { calculateYearlySavings, clampUnitsPerDay, formatInrWhole } from "@/lib/savings";
import { computePillStacks } from "@/lib/pill-stack-scale";
import { doseUnitFor, doseUnitWords } from "@/lib/dose-unit";
import { playSfx } from "@/lib/sound";
import PriceDetail from "@/components/price-detail";
import { savingDetail } from "@/lib/price-detail";

const inr2 = (n: number) => "₹" + n.toFixed(2);

type Props = {
  brandName: string;
  janName?: string;
  brandPricePerUnit: number;
  genericPricePerUnit: number;
  unitLabel: string;
  dosageForm?: string;
  layout?: "wide" | "panel";
};

const PRESETS = [0.5, 1, 2, 3];

export function MedicineShareAction({
  brandPricePerUnit,
  genericPricePerUnit,
}: {
  brandPricePerUnit: number;
  genericPricePerUnit: number;
}) {
  const sharedDose = useDose();
  const unitsPerDay = sharedDose ? sharedDose.unitsPerDay : 1;
  const stats = calculateYearlySavings({
    brandPricePerUnit,
    genericPricePerUnit,
    unitsPerDay,
  });
  if (stats.yearlySaved <= 0) return null;
  return (
    <ShareSavingsCard
      yearlySaved={stats.yearlySaved}
      savingsPct={stats.savingsPct}
      medicineCount={1}
      brandYearly={stats.yearlyBrand}
      inline
    />
  );
}

export default function MedicineYearlyEstimator({
  brandName,
  janName = "Jan Aushadhi",
  brandPricePerUnit,
  genericPricePerUnit,
  unitLabel,
  dosageForm,
}: Props) {
  const sharedDose = useDose();
  const [localDose, setLocalDose] = useState(1);
  const unitsPerDay = sharedDose ? sharedDose.unitsPerDay : localDose;

  const stats = calculateYearlySavings({
    brandPricePerUnit,
    genericPricePerUnit,
    unitsPerDay,
  });

  const unitWords = doseUnitWords(unitLabel, dosageForm);
  const stackScale = computePillStacks(stats.yearlyBrand, stats.yearlyGeneric, unitsPerDay);
  const isPreset = PRESETS.some((p) => Math.abs(unitsPerDay - p) < 0.01);

  function setDose(v: number) {
    playSfx("click");
    const next = clampUnitsPerDay(v);
    if (sharedDose) sharedDose.setUnitsPerDay(next);
    else setLocalDose(next);
  }

  const estimateNote =
    "Calculated at " +
    unitsPerDay +
    " " +
    doseUnitFor(unitsPerDay, unitWords) +
    "/day × 365 days using current reference MRPs. Actual yearly spend depends on your prescribed course duration.";

  return (
    <section
      aria-labelledby="yearly-savings-heading"
      data-testid="yearly-estimator"
      className="border-y border-[var(--border-hairline)] py-12 sm:py-16"
    >
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-12">
        {/* Left: poster-scale yearly answer + single inline segmented dose control */}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2
              id="yearly-savings-heading"
              className="text-sm font-semibold text-[var(--ink-secondary)]"
            >
              Your year at this dose
            </h2>
            <span className="group relative inline-flex">
              <button
                type="button"
                aria-label={"How this is calculated: " + estimateNote}
                className="font-mono-tech inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--border-strong)] text-[10px] leading-none text-[var(--ink-muted)] transition hover:border-[var(--phosphor)] hover:text-[var(--phosphor)] focus:outline-none"
              >
                i
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-64 -translate-x-1/2 border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs font-normal leading-relaxed text-[var(--ink-primary)] shadow-[var(--shadow-panel)] group-hover:block group-focus-within:block"
              >
                {estimateNote}
              </span>
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <PriceDetail
              detail={savingDetail({
                title: "Estimated yearly saving",
                brandName,
                brandPricePerUnit,
                janPricePerUnit: genericPricePerUnit,
                unitLabel,
                unitsPerDay,
                janName,
              })}
            >
              <span className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tight text-[var(--phosphor)] sm:text-6xl">
                <CountUp value={Math.round(stats.yearlySaved)} prefix="₹" decimals={0} />
              </span>
            </PriceDetail>
            <span className="text-base font-medium text-[var(--ink-secondary)]">/ year saved</span>
          </div>

          <p className="mt-4 text-sm text-[var(--ink-secondary)]">
            Brand{" "}
            <span className="font-mono-tech font-semibold tabular-nums text-[var(--thermal)]">
              {formatInrWhole(stats.yearlyBrand)}
            </span>
            /yr → Jan Aushadhi{" "}
            <span className="font-mono-tech font-semibold tabular-nums text-[var(--phosphor)]">
              {formatInrWhole(stats.yearlyGeneric)}
            </span>
            /yr
            <span className="whitespace-nowrap text-[var(--ink-muted)]">
              {" "}
              · {formatInrWhole(stats.monthlySaved)}/mo
            </span>
          </p>

          {/* Single inline segmented dose control */}
          <div className="mt-7">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Daily dose ({unitWords.many}/day)
              </span>
              {!isPreset && (
                <span className="font-mono-tech text-xs font-semibold tabular-nums text-[var(--phosphor)]">
                  {unitsPerDay}/day
                </span>
              )}
            </div>

            <div
              role="group"
              aria-label="Daily dose"
              className="inline-flex max-w-full flex-wrap items-stretch border border-[var(--border-hairline)] bg-[var(--bg-panel)]"
            >
              {PRESETS.map((p) => {
                const active = Math.abs(unitsPerDay - p) < 0.01;
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDose(p)}
                    className={
                      "font-mono-tech min-w-[3.25rem] border-r border-[var(--border-hairline)] px-3.5 py-2.5 text-xs font-semibold tabular-nums transition " +
                      (active
                        ? "bg-[var(--phosphor)] text-[var(--phosphor-ink)]"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]")
                    }
                  >
                    {p}
                  </button>
                );
              })}
              <button
                type="button"
                aria-label="Decrease daily dose"
                onClick={() => setDose(unitsPerDay - 0.5)}
                className="font-mono-tech w-9 border-r border-[var(--border-hairline)] text-sm font-bold text-[var(--ink-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                −
              </button>
              <button
                type="button"
                aria-label="Increase daily dose"
                onClick={() => setDose(unitsPerDay + 0.5)}
                className="font-mono-tech w-9 text-sm font-bold text-[var(--ink-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Right: bigger, centered 3D Pill Stacks */}
        <div className="min-w-0">
          <PillStacks3D
            brandValue={stats.yearlyBrand}
            genericValue={stats.yearlyGeneric}
            unitsPerDay={unitsPerDay}
            brandLabel={"BRAND " + formatInrWhole(stats.yearlyBrand) + "/yr"}
            genericLabel={"PMBJP " + formatInrWhole(stats.yearlyGeneric) + "/yr"}
            heightClass="h-[260px] sm:h-[310px]"
          />
          <div className="font-mono-tech mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
            <span data-testid="pill-stack-caption">
              {stackScale.capped
                ? "1 tablet ≈ " + formatInrWhole(stackScale.rupeesPerPill) + "/yr · "
                : "Yearly cost · "}
              {inr2(brandPricePerUnit) + " vs " + inr2(genericPricePerUnit) + "/" + unitLabel}
            </span>
            <span className="shrink-0 whitespace-nowrap">Drag to orbit</span>
          </div>
        </div>
      </div>
    </section>
  );
}
