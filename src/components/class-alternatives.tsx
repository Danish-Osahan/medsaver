"use client";

import Link from "next/link";
import { useId, useState } from "react";
import type { ClassAlternatives } from "@/lib/alternatives-queries";
import { shortJanName } from "@/lib/jan-name";

const MAX_CHIPS = 5;

function titleCase(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function InfoTip({ text, label }: { text: string; label: string }) {
  return (
    <span className="group relative inline-flex align-middle">
      <button
        type="button"
        aria-label={label + ": " + text}
        className="font-mono-tech inline-flex h-4 w-4 items-center justify-center rounded-full border border-current text-[10px] leading-none text-[var(--ink-muted)] transition hover:text-[var(--ink-primary)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--phosphor)]"
      >
        i
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-64 max-w-[80vw] -translate-x-1/2 border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs font-normal normal-case leading-snug tracking-normal text-[var(--ink-primary)] shadow-[var(--shadow-panel)] group-hover:block group-focus-within:block"
      >
        {text}
      </span>
    </span>
  );
}

/** The ⓘ icon itself is the tooltip trigger for the full warning. */
function CautionTip({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex align-middle">
      <button
        type="button"
        aria-label={"Full warning: " + text}
        className="inline-flex h-5 w-5 items-center justify-center text-[15px] leading-none text-[var(--thermal)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--phosphor)]"
      >
        <span aria-hidden="true">ⓘ</span>
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-0 z-30 mb-2 hidden w-72 max-w-[80vw] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs font-normal leading-snug text-[var(--ink-primary)] shadow-[var(--shadow-panel)] group-hover:block group-focus-within:block"
      >
        {text}
      </span>
    </span>
  );
}

export default function ClassAlternativesSection({ data }: { data: ClassAlternatives }) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  const panelId = useId();

  const items = data.items;
  const visibleChips = items.slice(0, MAX_CHIPS);
  const extra = items.length - visibleChips.length;
  const saltName = titleCase(data.salt);

  const fullWarning =
    "These are different salts that doctors may use for similar conditions. They are not identical to " +
    saltName +
    ": dose, side effects and interactions can differ. Do not change your medicine without asking your doctor or pharmacist. This is not a recommendation.";

  function openFrom(salt: string | null) {
    setOpen(true);
    setHighlight(salt);
  }

  return (
    <section data-testid="class-alternatives" aria-labelledby="class-alternatives-heading" className="min-w-0">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2
          id="class-alternatives-heading"
          className="font-display text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl"
        >
          Other medicines for the same condition
        </h2>
        <span className="inline-flex items-center gap-1.5 text-sm text-[var(--ink-muted)]" data-testid="class-label">
          {data.classLabel}
          <InfoTip label="Class code" text={"WHO ATC " + data.atc} />
        </span>
      </div>

      <p className="mt-2 text-sm text-[var(--ink-secondary)]" data-testid="class-caution">
        <CautionTip text={fullWarning} />{" "}
        Different salts — only switch if your doctor says so.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2" data-testid="class-chips">
        {visibleChips.map((item) => {
          const active = open && highlight === item.salt;
          return (
            <button
              key={item.salt}
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => (active ? setOpen(false) : openFrom(item.salt))}
              className={
                "border px-3 py-1.5 text-sm font-medium transition " +
                (active
                  ? "border-[var(--phosphor)] bg-[var(--phosphor-soft)] text-[var(--phosphor)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]")
              }
            >
              {titleCase(item.salt)}
            </button>
          );
        })}
        {extra > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => openFrom(null)}
            className="font-mono-tech border border-dashed border-[var(--border-strong)] px-3 py-1.5 text-xs font-bold text-[var(--ink-secondary)] transition hover:text-[var(--phosphor)]"
          >
            +{extra}
          </button>
        )}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => (open ? setOpen(false) : openFrom(null))}
          data-testid="class-details-toggle"
          className="ml-1 text-sm font-semibold text-[var(--phosphor)] underline underline-offset-4"
        >
          {open ? "Hide details" : "See details"}
        </button>
      </div>

      {open && (
        <div id={panelId} className="mt-4 border-t border-[var(--border-hairline)]" data-testid="class-details">
          <p className="mt-3 text-xs leading-relaxed text-[var(--ink-muted)]">{fullWarning}</p>
          <ul className="mt-2 divide-y divide-[var(--border-hairline)]">
            {items.map((item) => (
              <li
                key={item.salt}
                data-highlight={highlight === item.salt ? "true" : "false"}
                className={
                  "flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 " +
                  (highlight === item.salt ? "bg-[var(--phosphor-soft)]/40 sm:px-2" : "")
                }
              >
                <span className="font-display shrink-0 text-sm font-bold text-[var(--ink-primary)]">
                  {titleCase(item.salt)}
                </span>
                {item.jan ? (
                  <Link
                    href={"/generic/" + encodeURIComponent(item.jan.code)}
                    className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm text-[var(--phosphor)] hover:text-[var(--phosphor-hover)] sm:justify-end sm:text-right"
                  >
                    <span className="underline underline-offset-4">Jan Aushadhi: {shortJanName(item.jan.product)}</span>
                    {item.jan.pricePerUnit > 0 && (
                      <span className="font-mono-tech whitespace-nowrap text-xs font-bold tabular-nums">
                        ₹{item.jan.pricePerUnit.toFixed(2)}/{item.jan.unitLabel}
                      </span>
                    )}
                  </Link>
                ) : (
                  <span className="text-xs text-[var(--ink-muted)]">No Jan Aushadhi listing</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
