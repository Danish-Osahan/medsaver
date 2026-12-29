"use client";

import Link from "next/link";
import { useState } from "react";
import { useDose } from "@/components/dose-context";
import {
  monthlySaving,
  unitWord,
  type ExcludedUnit,
  type PriceRow,
} from "@/lib/price-compare";
import { clampUnitsPerDay } from "@/lib/savings";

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
  /** Show a small dose stepper here when the page has no savings panel with one. */
  ownDoseControl?: boolean;
};

const INITIAL = 5;
const STEP = 10;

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

function Tag({ kind }: { kind: "brand" | "jan" }) {
  return kind === "jan" ? (
    <span className="font-mono-tech inline-flex items-center gap-1.5 whitespace-nowrap border border-[var(--phosphor)]/40 bg-[var(--phosphor-soft)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--phosphor)]">
      <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-[var(--phosphor)]" />
      Govt · Jan Aushadhi store
    </span>
  ) : (
    <span className="font-mono-tech inline-flex items-center gap-1.5 whitespace-nowrap border border-[var(--thermal)]/40 bg-[var(--thermal-soft)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--thermal)]">
      <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-[var(--thermal)]" />
      Branded · any chemist
    </span>
  );
}

function Bar({ pct, kind }: { pct: number; kind: "brand" | "jan" | "reference" }) {
  const color =
    kind === "jan"
      ? "bg-[var(--phosphor)]"
      : kind === "reference"
        ? "bg-[var(--thermal)]"
        : "bg-[var(--ink-secondary)]/60";
  return (
    <div className="mt-3 h-2 w-full bg-[var(--bg-panel)]" aria-hidden="true">
      <div className={"h-full " + color} style={{ width: pct + "%" }} />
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
}: Props) {
  const dose = useDose();
  const [localDose, setLocalDose] = useState(1);
  const [visible, setVisible] = useState(INITIAL);

  const unitsPerDay = dose ? dose.unitsPerDay : localDose;
  const unit = reference.unitLabel;
  const refName = reference.name;
  const per = "/" + unit;
  // Short name used in "cheaper than …" so long Jan Aushadhi product names don't swamp the row.
  const vsName = reference.kind === "jan" ? "Jan Aushadhi" : refName;

  const cheapest = rows[0] ?? null;
  const cheapestVerified = rows.find((r) => !r.unverified) ?? null;
  const cheapestJan = rows.find((r) => r.kind === "jan") ?? null;
  // Keep the Jan Aushadhi option in view, right after the top rows, even when cheaper private brands rank above it.
  const pinnedJan = cheapestJan && cheapest && cheapest.kind !== "jan" ? cheapestJan : null;
  const listRows = pinnedJan ? rows.filter((r) => r !== pinnedJan) : rows;
  const shown = listRows.slice(0, visible);
  const remaining = listRows.length - shown.length;
  const flaggedShown = [pinnedJan, ...shown].filter((r) => r?.unverified).length;

  const savingOf = (r: PriceRow) => monthlySaving(reference.pricePerUnit, r.pricePerUnit, unitsPerDay);

  function changeDose(next: number) {
    const v = clampUnitsPerDay(next);
    if (dose) dose.setUnitsPerDay(v);
    else setLocalDose(v);
  }

  const excludedText = excluded
    .map((e) => e.count + " priced per " + unitWord(e.unitLabel))
    .join(", ");

  const renderOption = (r: PriceRow, pinned: boolean) => {
    const saving = savingOf(r);
    return (
      <li
        key={r.kind + ":" + r.id}
        data-testid={pinned ? "price-jan-pinned-row" : "price-option-row"}
        data-kind={r.kind}
        data-unverified={r.unverified ? "true" : "false"}
        className={
          "border-b border-[var(--border-hairline)] px-3 py-4 transition last:border-b-0 sm:px-5 " +
          (pinned ? "bg-[var(--phosphor-soft)]/50" : "hover:bg-[var(--bg-hover)]")
        }
      >
        <div className="flex items-start justify-between gap-3 sm:gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {r.cheapest && (
                <span className="font-mono-tech inline-flex items-center bg-[var(--phosphor)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--phosphor-ink)]">
                  Cheapest
                </span>
              )}
              {pinned && (
                <span className="font-mono-tech inline-flex items-center border border-[var(--phosphor)]/50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--phosphor)]">
                  Jan Aushadhi option
                </span>
              )}
              <Tag kind={r.kind} />
            </div>
            <Link
              href={r.href}
              className="font-display mt-1.5 block text-[15px] font-bold leading-snug text-[var(--ink-primary)] transition hover:text-[var(--phosphor)] sm:text-base"
            >
              {r.name}
            </Link>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              {r.manufacturer} · {r.packLabel} (MRP {inr(r.mrp)})
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div
              className={
                "font-mono-tech text-xl font-bold tabular-nums sm:text-2xl " +
                (r.kind === "jan" ? "text-[var(--phosphor)]" : "text-[var(--ink-primary)]")
              }
            >
              {inr(r.pricePerUnit)}
              <span className="text-xs font-medium text-[var(--ink-secondary)]">{per}</span>
            </div>
          </div>
        </div>

        <Bar pct={r.barPct} kind={r.kind} />

        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[13px]">
          <span className="font-semibold text-[var(--phosphor)]">{rupees(saving)} less per month</span>
          <span aria-hidden="true" className="text-[var(--ink-muted)]">·</span>
          <span className="text-[var(--ink-secondary)]">
            {r.cheaperPct}% cheaper than {vsName}
          </span>
        </div>

        {r.unverified && (
          <p className="mt-1.5 text-xs text-[var(--ink-muted)]" data-testid="unverified-hint">
            <span aria-hidden="true">⚑ </span>Price unverified: unusually low compared with similar brands ·{" "}
            <Link
              href={r.href + "#report-wrong-price"}
              className="underline underline-offset-2 hover:text-[var(--phosphor)]"
            >
              report
            </Link>
          </p>
        )}
      </li>
    );
  };

  return (
    <section data-testid="same-medicine-prices" aria-labelledby="same-medicine-heading">
      <div className="mb-5">
        <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
          Same salt, strength &amp; form
        </div>
        <h2
          id="same-medicine-heading"
          className="font-display mt-1.5 text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl"
        >
          Same medicine, lower price
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
          Same salt, strength and form as <span className="font-semibold text-[var(--ink-primary)]">{refName}</span>.
          Compared per {unitWord(unit)}, cheapest first.
        </p>
        {ownDoseControl && rows.length > 0 && (
          <div className="mt-3 flex items-center gap-1" data-testid="inline-dose">
            <span className="font-mono-tech mr-1 text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              Your dose
            </span>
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

      {/* Takeaway */}
      {cheapest ? (
        <div
          data-testid="price-takeaway"
          className="mb-5 border-l-2 border-[var(--phosphor)] bg-[var(--phosphor-soft)] px-4 py-3.5 text-[15px] leading-relaxed text-[var(--ink-primary)] sm:px-5"
        >
          <span className="font-semibold">Cheapest listed: </span>
          <Link
            href={cheapest.href}
            className="font-semibold underline decoration-[var(--phosphor)]/60 underline-offset-4 hover:text-[var(--phosphor)]"
          >
            {cheapest.name}
          </Link>{" "}
          at <span className="font-mono-tech font-bold text-[var(--phosphor)]">{inr(cheapest.pricePerUnit)}{per}</span>
          {cheapest.kind === "jan" ? " at a Jan Aushadhi store" : " at any chemist"}. You would pay{" "}
          <span className="font-semibold">{rupees(savingOf(cheapest))} less per month</span> than with {vsName} at{" "}
          {doseText(unitsPerDay, unit)}.
          {cheapest.unverified && (
            <span className="text-[var(--ink-secondary)]">
              {" "}
              Its listed price looks unusually low and is unverified
              {cheapestVerified && (
                <>
                  ; the cheapest verified option is{" "}
                  {cheapestVerified.kind === "jan" ? "Jan Aushadhi (" + cheapestVerified.name + ")" : cheapestVerified.name}{" "}
                  at {inr(cheapestVerified.pricePerUnit)}
                  {per}
                </>
              )}
              .
            </span>
          )}
        </div>
      ) : (
        <div
          data-testid="price-takeaway"
          className="mb-5 border-l-2 border-[var(--border-strong)] bg-[var(--bg-panel)] px-4 py-3.5 text-[15px] leading-relaxed text-[var(--ink-secondary)] sm:px-5"
        >
          No lower-priced listing with the same salt, strength, form and unit was found. {refName} is already among the
          lowest prices we have.
        </div>
      )}

      <ol className="border-y border-[var(--border-hairline)]">
        {/* Reference row */}
        <li
          data-testid="price-reference-row"
          className="border-b border-[var(--border-hairline)] bg-[var(--thermal-soft)]/60 px-3 py-4 sm:px-5"
        >
          <div className="flex items-start justify-between gap-3 sm:gap-6">
            <div className="min-w-0 flex-1">
              <div className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--thermal)]">
                You&apos;re looking at
              </div>
              <div className="font-display mt-1 text-base font-bold leading-snug text-[var(--ink-primary)] sm:text-lg">
                {refName}
              </div>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                {reference.manufacturer} · {reference.packLabel} (MRP {inr(reference.mrp)})
              </p>
            </div>
            <div className="shrink-0 text-right">
              <div className="font-mono-tech text-xl font-bold tabular-nums text-[var(--thermal)] sm:text-2xl">
                {inr(reference.pricePerUnit)}
                <span className="text-xs font-medium text-[var(--ink-secondary)]">{per}</span>
              </div>
              <div className="font-mono-tech mt-1 text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                Your price
              </div>
            </div>
          </div>
          <Bar pct={100} kind="reference" />
          <div className="font-mono-tech mt-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
            <span>Bar length = price per {unitWord(unit)}</span>
            <span>Full bar = {inr(reference.pricePerUnit)}{per}</span>
          </div>
        </li>

        {pinnedJan && (
          <li
            data-testid="price-jan-pinned-row"
            data-kind="jan"
            className="border-b border-[var(--border-hairline)] bg-[var(--phosphor-soft)]/50 px-3 py-3 sm:px-5"
          >
            <div className="flex items-start justify-between gap-3 sm:gap-6">
              <div className="min-w-0 flex-1">
                <div className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--phosphor)]">
                  Government option · sold at Jan Aushadhi stores
                </div>
                <Link
                  href={pinnedJan.href}
                  className="font-display mt-1 block text-[15px] font-bold leading-snug text-[var(--ink-primary)] transition hover:text-[var(--phosphor)]"
                >
                  {pinnedJan.name}
                </Link>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  {pinnedJan.manufacturer} · {pinnedJan.packLabel} (MRP {inr(pinnedJan.mrp)})
                </p>
                <p className="mt-1 text-[13px]">
                  <span className="font-semibold text-[var(--phosphor)]">{rupees(savingOf(pinnedJan))} less per month</span>
                  <span className="text-[var(--ink-secondary)]">
                    {" "}
                    · {pinnedJan.cheaperPct}% cheaper than {vsName}
                  </span>
                </p>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono-tech text-xl font-bold tabular-nums text-[var(--phosphor)] sm:text-2xl">
                  {inr(pinnedJan.pricePerUnit)}
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">{per}</span>
                </div>
              </div>
            </div>
          </li>
        )}

        {listRows.length > 0 && (
          <li
            aria-hidden="true"
            className="font-mono-tech border-b border-[var(--border-hairline)] px-3 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)] sm:px-5"
          >
            {pinnedJan ? "Other brands, cheapest first" : "Cheaper options, cheapest first"}
          </li>
        )}

        {shown.map((r) => renderOption(r, false))}
      </ol>

      {listRows.length > INITIAL && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {remaining > 0 && (
            <button
              type="button"
              onClick={() => setVisible((v) => v + STEP)}
              className="font-mono-tech border border-[var(--border-strong)] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)] transition hover:bg-[var(--bg-hover)]"
            >
              Show {Math.min(STEP, remaining)} more
            </button>
          )}
          {visible > INITIAL && (
            <button
              type="button"
              onClick={() => setVisible(INITIAL)}
              className="font-mono-tech px-1 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)] underline underline-offset-4 hover:text-[var(--phosphor)]"
            >
              Show top {INITIAL} only
            </button>
          )}
          <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
            Showing {Math.min(visible, listRows.length)} of {listRows.length}
            {pinnedJan ? " other cheaper options" : " cheaper options"}
          </span>
        </div>
      )}

      <div className="mt-5 space-y-2 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
        <p className="font-mono-tech text-[11px] text-[var(--ink-muted)]" data-testid="dose-note">
          Monthly savings at {doseText(unitsPerDay, unit)} × 30 days.
          {dose && !ownDoseControl ? " Change the dose in the savings panel." : ""}
        </p>
        {flaggedShown > 0 && (
          <p className="text-xs text-[var(--ink-muted)]">
            &quot;Price unverified&quot; marks a listed price below a quarter of the typical (median) price of brands with
            the same composition. It may be outdated or a data error.
          </p>
        )}
        {brandBeatsJan && (
          <p data-testid="jan-cheaper-note">
            Why are some brands cheaper than Jan Aushadhi? Jan Aushadhi is government-run and its medicines are
            quality-tested; some private brands are priced lower, but their availability varies by chemist.{" "}
            <a
              href={KENDRA_LOCATOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--phosphor)] underline underline-offset-4"
            >
              Find a Jan Aushadhi Kendra ↗
            </a>
          </p>
        )}
        {!brandBeatsJan && cheapestJan && (
          <p>
            Jan Aushadhi medicines are sold at government Jan Aushadhi Kendras.{" "}
            <a
              href={KENDRA_LOCATOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--phosphor)] underline underline-offset-4"
            >
              Find a Jan Aushadhi Kendra ↗
            </a>
          </p>
        )}
        {janNotCheaper.length > 0 && (
          <p>
            Jan Aushadhi also lists{" "}
            <Link href={"/generic/" + encodeURIComponent(janNotCheaper[0].code)} className="underline underline-offset-2">
              {janNotCheaper[0].product}
            </Link>{" "}
            at {inr(janNotCheaper[0].pricePerUnit)}
            {per}, which is not lower than {refName}.
          </p>
        )}
        {excluded.length > 0 && (
          <p data-testid="excluded-note">
            Left out of this comparison: {excludedText}. A price per different unit can&apos;t be compared per{" "}
            {unitWord(unit)}.
          </p>
        )}
        <p className="text-xs text-[var(--ink-muted)]">
          Prices are listed MRPs per {unitWord(unit)}. Ask your pharmacist to confirm the salt, strength and form before
          switching brands.
        </p>
      </div>
    </section>
  );
}
