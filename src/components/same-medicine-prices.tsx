"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import { useDose } from "@/components/dose-context";
import {
  monthlySaving,
  pickChoiceCards,
  unitWord,
  type ExcludedUnit,
  type PriceRow,
} from "@/lib/price-compare";
import { clampUnitsPerDay } from "@/lib/savings";
import PriceDetail from "@/components/price-detail";
import { priceDetail, savingDetail } from "@/lib/price-detail";

// Loaded only when the user opens the comparison, so it costs nothing on first render.
const CompareDrawer = dynamic(() => import("@/components/compare-drawer"), { ssr: false });

export const KENDRA_LOCATOR_URL = "https://janaushadhi.gov.in/locate-kendra";

export type ReferenceInfo = {
  kind: "brand" | "jan";
  name: string;
  manufacturer: string;
  packLabel: string;
  mrp: number;
  pricePerUnit: number;
  unitLabel: string;
};

type Props = {
  reference: ReferenceInfo;
  rows: PriceRow[];
  excluded: ExcludedUnit[];
  janNotCheaper?: { code: string; product: string; pricePerUnit: number }[];
  brandBeatsJan: boolean;
  ownDoseControl?: boolean;
  /** When true, renders as the primary hero on /medicine/[slug] with a poster-scale savings headline. */
  hero?: boolean;
};

const inr = (n: number) => "₹" + n.toFixed(2);

function rupees(n: number): string {
  if (n >= 10) return "₹" + Math.round(n).toLocaleString("en-IN");
  if (n >= 1) return "₹" + (Math.round(n * 10) / 10).toString();
  return "₹" + n.toFixed(2);
}

function doseText(dose: number, unit: string): string {
  const n = Number.isInteger(dose) ? String(dose) : dose.toFixed(2).replace(/0$/, "");
  return n + " " + unitWord(unit, dose !== 1) + "/day";
}

function InfoTip({ text, label = "More information" }: { text: string; label?: string }) {
  return (
    <span className="group relative inline-flex align-middle">
      <button
        type="button"
        aria-label={label + ": " + text}
        className="font-mono-tech inline-flex h-4 w-4 items-center justify-center rounded-full border border-current text-[10px] leading-none text-[var(--ink-muted)] transition hover:text-[var(--phosphor)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--ink-primary)]"
      >
        i
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-56 -translate-x-1/2 border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs font-normal normal-case leading-snug tracking-normal text-[var(--ink-primary)] shadow-[var(--shadow-panel)] group-hover:block group-focus-within:block"
      >
        {text}
      </span>
    </span>
  );
}

function Price({ value, unit, tone, hero }: { value: number; unit: string; tone: string; hero?: boolean }) {
  return (
    <div
      className={
        "font-mono-tech mt-4 font-bold leading-none tabular-nums tracking-tight " +
        (hero ? "text-[2.35rem] sm:text-[2.75rem] " : "text-[2rem] sm:text-[2.25rem] ") +
        tone
      }
    >
      {inr(value)}
      <span className="ml-1 text-sm font-medium text-[var(--ink-secondary)]">/{unit}</span>
    </div>
  );
}

export default function SameMedicinePrices({
  reference,
  rows,
  excluded,
  janNotCheaper = [],
  brandBeatsJan,
  ownDoseControl = false,
  hero = false,
}: Props) {
  const dose = useDose();
  const [localDose, setLocalDose] = useState(1);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  const unitsPerDay = dose ? dose.unitsPerDay : localDose;
  const unit = reference.unitLabel;
  const cards = pickChoiceCards(rows);
  const isGenericPage = reference.kind === "jan";
  const jan = isGenericPage ? null : cards.jan;

  const save = (price: number) => monthlySaving(reference.pricePerUnit, price, unitsPerDay);

  function changeDose(next: number) {
    const v = clampUnitsPerDay(next);
    if (dose) dose.setUnitsPerDay(v);
    else setLocalDose(v);
  }

  const cardCount = 1 + (jan ? 1 : 0) + (cards.brand ? 1 : 0);
  const gridCols =
    cardCount === 3 ? "md:grid-cols-3" : cardCount === 2 ? "md:grid-cols-2" : "md:grid-cols-1";

  const compareLabel =
    cards.brandCount > 0
      ? "Compare all " + cards.brandCount + " brand" + (cards.brandCount === 1 ? "" : "s")
      : "Compare all options";

  const excludedCount = excluded.reduce((s, e) => s + e.count, 0);

  // Primary headline saving for hero mode (prefer Jan Aushadhi when available, else cheapest brand)
  const headlineTarget = jan ?? cards.brand;
  const headlineSavePerUnit =
    headlineTarget && reference.pricePerUnit > headlineTarget.pricePerUnit
      ? reference.pricePerUnit - headlineTarget.pricePerUnit
      : 0;
  const headlineSavePct =
    headlineSavePerUnit > 0 && reference.pricePerUnit > 0
      ? Math.round((headlineSavePerUnit / reference.pricePerUnit) * 100)
      : 0;

  return (
    <section data-testid="same-medicine-prices" aria-labelledby="same-medicine-heading">
      {hero ? (
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            {headlineSavePerUnit > 0 && headlineTarget ? (
              <>
                <h2 id="same-medicine-heading" className="sr-only">
                  Same medicine, lower price
                </h2>
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <PriceDetail
                    detail={savingDetail({
                      title: "Saving with " + (jan ? "Jan Aushadhi" : headlineTarget.name),
                      brandName: reference.name,
                      brandPricePerUnit: reference.pricePerUnit,
                      janPricePerUnit: headlineTarget.pricePerUnit,
                      unitLabel: unit,
                      unitsPerDay,
                      janName: jan ? "Jan Aushadhi" : headlineTarget.name,
                    })}
                  >
                    <span className="font-display text-4xl font-extrabold leading-none tracking-tight text-[var(--phosphor)] sm:text-5xl lg:text-[3.35rem]">
                      Save {inr(headlineSavePerUnit)}/{unit}
                    </span>
                  </PriceDetail>
                  <span className="text-base font-medium text-[var(--ink-secondary)] sm:text-lg">
                    {headlineSavePct}% lower {jan ? "with Jan Aushadhi" : "with " + headlineTarget.name}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">
                  Same active salt, strength and form. Hover or tap any price for the full breakdown.
                </p>
              </>
            ) : (
              <>
                <h2
                  id="same-medicine-heading"
                  className="font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl"
                >
                  Price comparison
                </h2>
                <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                  Same salt, strength and form.
                </p>
              </>
            )}
          </div>

          {ownDoseControl && rows.length > 0 && (
            <div className="flex items-center gap-1" data-testid="inline-dose">
              <span className="mr-1.5 text-xs text-[var(--ink-muted)]">Dose</span>
              <button
                type="button"
                aria-label="Decrease daily dose"
                onClick={() => changeDose(unitsPerDay - 0.5)}
                className="font-mono-tech h-8 w-8 border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-sm font-bold text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
              >
                −
              </button>
              <span className="font-mono-tech min-w-[5.5rem] text-center text-xs font-bold tabular-nums text-[var(--ink-primary)]">
                {doseText(unitsPerDay, unit)}
              </span>
              <button
                type="button"
                aria-label="Increase daily dose"
                onClick={() => changeDose(unitsPerDay + 0.5)}
                className="font-mono-tech h-8 w-8 border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-sm font-bold text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
              >
                +
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="same-medicine-heading"
              className="font-display text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl"
            >
              Same medicine, lower price
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">Same salt, strength and form.</p>
          </div>
          {ownDoseControl && rows.length > 0 && (
            <div className="flex items-center gap-1" data-testid="inline-dose">
              <span className="mr-1 text-xs text-[var(--ink-muted)]">Dose</span>
              <button
                type="button"
                aria-label="Decrease daily dose"
                onClick={() => changeDose(unitsPerDay - 0.5)}
                className="font-mono-tech h-8 w-8 border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-sm font-bold text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
              >
                −
              </button>
              <span className="font-mono-tech min-w-[5.5rem] text-center text-xs font-bold tabular-nums text-[var(--ink-primary)]">
                {doseText(unitsPerDay, unit)}
              </span>
              <button
                type="button"
                aria-label="Increase daily dose"
                onClick={() => changeDose(unitsPerDay + 0.5)}
                className="font-mono-tech h-8 w-8 border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-sm font-bold text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
              >
                +
              </button>
            </div>
          )}
        </div>
      )}

      <div
        className={"grid grid-cols-1 " + (hero ? "gap-4 sm:gap-5 " : "gap-3 ") + gridCols}
        data-testid="choice-cards"
      >
        {/* Card A: your medicine */}
        <div
          data-testid="card-reference"
          className={
            "flex flex-col border " +
            (hero ? "p-6 sm:p-7 " : "p-4 sm:p-5 ") +
            (isGenericPage
              ? "border-[var(--phosphor)]/40 bg-[var(--phosphor-soft)]/40"
              : "border-[var(--thermal)]/30 bg-[var(--thermal-soft)]/35")
          }
        >
          <div
            className={
              "text-xs font-semibold " +
              (isGenericPage ? "text-[var(--phosphor)]" : "text-[var(--thermal)]")
            }
          >
            {isGenericPage ? "This Jan Aushadhi product" : "Your medicine"}
          </div>
          <div className="font-display mt-2 text-lg font-bold leading-snug text-[var(--ink-primary)]">
            {reference.name}
          </div>
          <div className="mt-1 text-xs text-[var(--ink-muted)]">
            MRP {inr(reference.mrp)} · {reference.packLabel}
          </div>
          <div className="mt-auto pt-4">
            <PriceDetail
              detail={priceDetail({
                title: reference.name,
                kind: isGenericPage ? "jan" : "brand",
                pricePerUnit: reference.pricePerUnit,
                unitLabel: unit,
                packMrp: reference.mrp,
                packLabel: reference.packLabel,
                unitsPerDay,
              })}
            >
              <Price
                value={reference.pricePerUnit}
                unit={unit}
                tone={isGenericPage ? "text-[var(--phosphor)]" : "text-[var(--thermal)]"}
                hero={hero}
              />
            </PriceDetail>
            <div className="mt-2.5 text-sm text-[var(--ink-muted)]">Current price</div>
          </div>
        </div>

        {/* Card B: Jan Aushadhi (primary) */}
        {jan && (
          <div
            data-testid="card-jan"
            className={
              "relative flex flex-col border-2 border-[var(--phosphor)] bg-[var(--phosphor-soft)] " +
              (hero ? "p-6 sm:p-7" : "p-4 sm:p-5")
            }
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--phosphor)]">
              Govt · Jan Aushadhi
              {brandBeatsJan && (
                <InfoTip
                  label="About Jan Aushadhi prices"
                  text="Jan Aushadhi is government-run and its medicines are quality-tested. Some private brands are priced lower, but their availability varies by chemist."
                />
              )}
            </div>
            <Link
              href={jan.href}
              className="font-display mt-2 text-lg font-bold leading-snug text-[var(--ink-primary)] transition hover:text-[var(--phosphor)]"
            >
              {jan.name}
            </Link>
            <div className="mt-1 text-xs text-[var(--ink-muted)]">
              MRP {inr(jan.mrp)} · {jan.packLabel}
            </div>
            <div className="mt-auto pt-4">
              <PriceDetail
                detail={priceDetail({
                  title: jan.name,
                  kind: "jan",
                  pricePerUnit: jan.pricePerUnit,
                  unitLabel: unit,
                  packMrp: jan.mrp,
                  packLabel: jan.packLabel,
                  unitsPerDay,
                  referencePrice: reference.pricePerUnit,
                  referenceName: reference.name,
                })}
              >
                <Price value={jan.pricePerUnit} unit={unit} tone="text-[var(--phosphor)]" hero={hero} />
              </PriceDetail>
              <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                <PriceDetail
                  detail={savingDetail({
                    title: "Saving with " + jan.name,
                    brandName: reference.name,
                    brandPricePerUnit: reference.pricePerUnit,
                    janPricePerUnit: jan.pricePerUnit,
                    unitLabel: unit,
                    unitsPerDay,
                    janName: "Jan Aushadhi",
                  })}
                >
                  <span className="font-semibold text-[var(--phosphor)]">
                    Save {rupees(save(jan.pricePerUnit))}/month
                  </span>
                </PriceDetail>
                <a
                  href={KENDRA_LOCATOR_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[var(--phosphor)] underline underline-offset-4"
                >
                  Find a Kendra ↗
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Card C: cheapest brand */}
        {cards.brand && (
          <div
            data-testid="card-brand"
            data-unverified={cards.brand.unverified ? "true" : "false"}
            className={
              "flex flex-col border border-[var(--border-hairline)] bg-[var(--bg-surface)] " +
              (hero ? "p-6 sm:p-7" : "p-4 sm:p-5")
            }
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
              Cheapest brand · any chemist
              {cards.brand.unverified && (
                <InfoTip
                  label="Price unverified"
                  text="Price unverified: this listed price is unusually low compared with similar brands. Check the pack before buying."
                />
              )}
            </div>
            <Link
              href={cards.brand.href}
              className="font-display mt-2 text-lg font-bold leading-snug text-[var(--ink-primary)] transition hover:text-[var(--phosphor)]"
            >
              {cards.brand.name}
            </Link>
            <div className="mt-1 text-xs text-[var(--ink-muted)]">
              MRP {inr(cards.brand.mrp)} · {cards.brand.packLabel}
            </div>
            <div className="mt-auto pt-4">
              <PriceDetail
                detail={priceDetail({
                  title: cards.brand.name,
                  kind: "brand",
                  pricePerUnit: cards.brand.pricePerUnit,
                  unitLabel: unit,
                  packMrp: cards.brand.mrp,
                  packLabel: cards.brand.packLabel,
                  unitsPerDay,
                  referencePrice: reference.pricePerUnit,
                  referenceName: reference.name,
                  extraNotes: cards.brand.unverified
                    ? ["Price unverified: unusually low compared with similar brands."]
                    : undefined,
                })}
              >
                <Price value={cards.brand.pricePerUnit} unit={unit} tone="text-[var(--thermal)]" hero={hero} />
              </PriceDetail>
              <div className="mt-2.5">
                <PriceDetail
                  detail={savingDetail({
                    title: "Saving with " + cards.brand.name,
                    brandName: reference.name,
                    brandPricePerUnit: reference.pricePerUnit,
                    janPricePerUnit: cards.brand.pricePerUnit,
                    unitLabel: unit,
                    unitsPerDay,
                    janName: cards.brand.name,
                  })}
                >
                  <span className="text-sm font-semibold text-[var(--phosphor)]">
                    Save {rupees(save(cards.brand.pricePerUnit))}/month
                  </span>
                </PriceDetail>
              </div>
            </div>
          </div>
        )}
      </div>

      {rows.length === 0 && (
        <p className="mt-4 text-sm text-[var(--ink-secondary)]">
          No cheaper same-composition option found in our catalogue for this exact strength and form.
          {janNotCheaper.length > 0 && (
            <>
              {" "}
              Jan Aushadhi lists{" "}
              <Link
                href={"/generic/" + encodeURIComponent(janNotCheaper[0].code)}
                className="underline underline-offset-2"
              >
                {janNotCheaper[0].product}
              </Link>{" "}
              at {inr(janNotCheaper[0].pricePerUnit)}/{unit}.
            </>
          )}
        </p>
      )}

      {rows.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2.5">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            data-testid="compare-all-button"
            className="border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-primary)] transition hover:border-[var(--phosphor)] hover:text-[var(--phosphor)]"
          >
            {compareLabel} →
          </button>
          <span className="text-xs text-[var(--ink-muted)]" data-testid="dose-note">
            Monthly savings at {doseText(unitsPerDay, unit)}
            {excludedCount > 0 && (
              <>
                {" · "}
                {excludedCount} listing{excludedCount === 1 ? "" : "s"} in another unit hidden{" "}
                <InfoTip
                  label="Hidden listings"
                  text={
                    excluded.map((e) => e.count + " priced per " + unitWord(e.unitLabel)).join(", ") +
                    ". A price per different unit can't be compared per " +
                    unitWord(unit) +
                    "."
                  }
                />
              </>
            )}
          </span>
        </div>
      )}

      {open && (
        <CompareDrawer
          title={compareLabel}
          rows={rows}
          referencePrice={reference.pricePerUnit}
          referenceName={reference.name}
          unitLabel={unit}
          unitsPerDay={unitsPerDay}
          onClose={close}
        />
      )}
    </section>
  );
}
