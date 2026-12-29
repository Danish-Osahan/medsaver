"use client";

import { useState } from "react";
import CountUp from "@/components/count-up";
import PillStacks3D from "@/components/pill-stacks-3d";
import ShareSavingsCard from "@/components/share-savings-card";
import { calculateYearlySavings, clampUnitsPerDay, formatInrWhole } from "@/lib/savings";
import { playSfx } from "@/lib/sound";

type Props = {
  brandPricePerUnit: number;
  genericPricePerUnit: number;
  unitLabel: string;
};

const PRESETS = [0.5, 1, 2, 3];

export default function MedicineYearlyEstimator({
  brandPricePerUnit,
  genericPricePerUnit,
  unitLabel,
}: Props) {
  const [unitsPerDay, setUnitsPerDay] = useState<number>(1);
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

  return (
    <section className="mt-6 space-y-4">
      <div className="reticle-box grid grid-cols-1 gap-6 border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-6 md:grid-cols-12 md:items-center">
        <div className="md:col-span-6">
          <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
            Estimated Yearly Savings · Relative Cost Scale
          </div>

          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-tech text-4xl font-bold tabular-nums tracking-tight text-[var(--phosphor)] sm:text-5xl">
              <CountUp value={Math.round(stats.yearlySaved)} prefix="₹" decimals={0} />
            </span>
            <span className="font-mono-tech text-xs uppercase tracking-wider text-[var(--ink-secondary)]">
              / year saved
            </span>
          </div>

          <div className="font-mono-tech mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)]">
            <span>
              Brand: <strong className="text-[var(--thermal)]">{formatInrWhole(stats.yearlyBrand)}/yr</strong>
            </span>
            <span>
              PMBJP: <strong className="text-[var(--phosphor)]">{formatInrWhole(stats.yearlyGeneric)}/yr</strong>
            </span>
            <span>
              Monthly: <strong className="text-[var(--ink-primary)]">{formatInrWhole(stats.monthlySaved)}/mo</strong>
            </span>
          </div>

          {/* Dose per day controls */}
          <div className="mt-4 border-t border-[var(--border-hairline)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                Typical dose ({unitLabel}s / day)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Decrease daily dose"
                  onClick={() => setDose(unitsPerDay - 0.5)}
                  className="font-mono-tech h-7 w-7 border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-sm font-bold text-[var(--ink-primary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]"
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
                  className="font-mono-tech h-7 w-7 border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-sm font-bold text-[var(--ink-primary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]"
                >
                  +
                </button>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {PRESETS.map((p) => {
                const active = Math.abs(unitsPerDay - p) < 0.01;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setDose(p)}
                    className={"font-mono-tech border px-2.5 py-1 text-[11px] font-semibold transition " + (active ? "border-[var(--phosphor)] bg-[var(--phosphor)] text-[var(--phosphor-ink)]" : "border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]")}
                  >
                    {p} {unitLabel}{p > 1 ? "s" : ""}/day
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-[var(--ink-muted)]">
            Estimate only: calculated at {unitsPerDay} {unitLabel}(s)/day × 365 days using current reference MRPs. Actual yearly spend depends on your prescribed course duration.
          </p>
        </div>

        <div className="md:col-span-6">
          <PillStacks3D
            brandValue={brandPricePerUnit}
            genericValue={genericPricePerUnit}
            brandLabel={"BRAND " + inr2(brandPricePerUnit)}
            genericLabel={"PMBJP " + inr2(genericPricePerUnit)}
          />
          <div className="font-mono-tech mt-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
            <span>3D Pill Stacks · True Relative Cost</span>
            <span>Drag to orbit</span>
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