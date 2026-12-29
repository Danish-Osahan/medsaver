"use client";

import { useState } from "react";
import CountUp from "@/components/count-up";
import PillStacks3D from "@/components/pill-stacks-3d";
import ShareSavingsCard from "@/components/share-savings-card";
import { calculateYearlySavings, clampUnitsPerDay, formatInrWhole } from "@/lib/savings";
import { playSfx } from "@/lib/sound";
import { useDose } from "@/components/dose-context";
import { computePillStacks } from "@/lib/pill-stack-scale";
import { doseUnitFor, doseUnitWords } from "@/lib/dose-unit";
import PriceDetail from "@/components/price-detail";
import { savingDetail } from "@/lib/price-detail";

type Props = {
  brandName?: string;
  janName?: string;
  brandPricePerUnit: number;
  genericPricePerUnit: number;
  unitLabel: string;
  /** Dosage form; decides the dose-unit words (tablets / caps). */
  dosageForm?: string;
  /** "panel" stacks the 3D pill stacks under the numbers, for a narrow side column. */
  layout?: "wide" | "panel";
};

const PRESETS = [0.5, 1, 2, 3];

export default function MedicineYearlyEstimator({
  brandName,
  janName,
  brandPricePerUnit,
  genericPricePerUnit,
  unitLabel,
  dosageForm,
  layout = "wide",
}: Props) {
  const [localUnitsPerDay, setLocalUnitsPerDay] = useState<number>(1);
  const sharedDose = useDose();
  const unitsPerDay = sharedDose ? sharedDose.unitsPerDay : localUnitsPerDay;
  const setUnitsPerDay = sharedDose ? sharedDose.setUnitsPerDay : setLocalUnitsPerDay;
  const stats = calculateYearlySavings({
    brandPricePerUnit,
    genericPricePerUnit,
    unitsPerDay,
    daysPerYear: 365,
  });

  function setDose(next: number) {
    playSfx("click");
    setUnitsPerDay(clampUnitsPerDay(next));
  }

  const inr2 = (n: number) => "₹" + n.toFixed(2);
  const unitWords = doseUnitWords(unitLabel, dosageForm);
  const stackScale = computePillStacks(stats.yearlyBrand, stats.yearlyGeneric, unitsPerDay);
  const panel = layout === "panel";

  return (
    <section className="space-y-4" aria-labelledby="yearly-savings-heading">
      <div
        className={
          "grid grid-cols-1 gap-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 " +
          (panel ? "md:grid-cols-2 lg:grid-cols-1 lg:gap-5" : "md:grid-cols-12 md:items-center")
        }
      >
        <div className={panel ? "min-w-0" : "md:col-span-6"}>
          <h2
            id="yearly-savings-heading"
            className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]"
          >
            Estimated yearly savings
          </h2>

          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <PriceDetail
              detail={savingDetail({
                title: "Estimated yearly savings",
                brandName,
                brandPricePerUnit,
                janPricePerUnit: genericPricePerUnit,
                unitLabel,
                unitsPerDay,
                janName,
              })}
            >
              <span className="font-mono-tech text-4xl font-bold tabular-nums tracking-tight text-[var(--phosphor)] sm:text-[2.75rem]">
                <CountUp value={Math.round(stats.yearlySaved)} prefix="₹" decimals={0} />
              </span>
            </PriceDetail>
            <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-secondary)]">
              / year saved
            </span>
          </div>

          <dl className="font-mono-tech mt-4 grid grid-cols-3 gap-3 border-t border-[var(--border-hairline)] pt-4 text-xs">
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Brand / yr</dt>
              <dd className="mt-0.5 font-bold tabular-nums text-[var(--thermal)]">{formatInrWhole(stats.yearlyBrand)}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Jan Aushadhi / yr</dt>
              <dd className="mt-0.5 font-bold tabular-nums text-[var(--phosphor)]">{formatInrWhole(stats.yearlyGeneric)}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Saved / mo</dt>
              <dd className="mt-0.5 font-bold tabular-nums text-[var(--phosphor)]">
                <PriceDetail
                  label="Details for monthly savings"
                  detail={savingDetail({
                    title: "Estimated monthly savings",
                    brandName,
                    brandPricePerUnit,
                    janPricePerUnit: genericPricePerUnit,
                    unitLabel,
                    unitsPerDay,
                    janName,
                  })}
                >
                  {formatInrWhole(stats.monthlySaved)}
                </PriceDetail>
              </dd>
            </div>
          </dl>

          {/* Dose per day controls */}
          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                Typical dose ({unitWords.many} / day)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Decrease daily dose"
                  onClick={() => setDose(unitsPerDay - 0.5)}
                  className="font-mono-tech h-8 w-8 border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-sm font-bold text-[var(--ink-primary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]"
                >
                  −
                </button>
                <span className="font-mono-tech min-w-[3.2rem] text-center text-xs font-bold tabular-nums text-[var(--ink-primary)]">
                  {unitsPerDay}/day
                </span>
                <button
                  type="button"
                  aria-label="Increase daily dose"
                  onClick={() => setDose(unitsPerDay + 0.5)}
                  className="font-mono-tech h-8 w-8 border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-sm font-bold text-[var(--ink-primary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]"
                >
                  +
                </button>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-4 gap-1.5">
              {PRESETS.map((p) => {
                const active = Math.abs(unitsPerDay - p) < 0.01;
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDose(p)}
                    className={"font-mono-tech border px-1 py-1.5 text-center text-[11px] font-semibold transition " + (active ? "border-[var(--phosphor)] bg-[var(--phosphor)] text-[var(--phosphor-ink)]" : "border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]")}
                  >
                    {p} {doseUnitFor(p, unitWords)}/day
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-4 text-[11px] leading-relaxed text-[var(--ink-muted)]">
            Estimate only: calculated at {unitsPerDay} {doseUnitFor(unitsPerDay, unitWords)}/day × 365 days using current reference MRPs. Actual yearly spend depends on your prescribed course duration.
          </p>
        </div>

        <div className={panel ? "min-w-0" : "md:col-span-6"}>
          <PillStacks3D
            brandValue={stats.yearlyBrand}
            genericValue={stats.yearlyGeneric}
            unitsPerDay={unitsPerDay}
            brandLabel={"BRAND " + formatInrWhole(stats.yearlyBrand) + "/yr"}
            genericLabel={"PMBJP " + formatInrWhole(stats.yearlyGeneric) + "/yr"}
          />
          <div className="font-mono-tech mt-2 flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
            <span data-testid="pill-stack-caption">
              {stackScale.capped
                ? "1 pill ≈ " + formatInrWhole(stackScale.rupeesPerPill) + "/yr · "
                : "Yearly cost · "}
              {inr2(brandPricePerUnit) + " vs " + inr2(genericPricePerUnit) + "/" + unitLabel}
            </span>
            <span className="shrink-0 whitespace-nowrap">Drag to orbit</span>
          </div>
        </div>
      </div>

      {stats.yearlySaved > 0 && (
        <ShareSavingsCard
          yearlySaved={stats.yearlySaved}
          savingsPct={stats.savingsPct}
          medicineCount={1}
          brandYearly={stats.yearlyBrand}
          compact
        />
      )}
    </section>
  );
}
