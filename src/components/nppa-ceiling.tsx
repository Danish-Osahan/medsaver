import { formatNppaDate, priceUnitLabel } from "@/lib/nppa";
import type { NppaCeilingInfo } from "@/lib/nppa-queries";

const inr = (n: number) => "₹" + (n < 10 ? n.toFixed(2) : n.toFixed(2));

export default function NppaCeiling({
  info,
  unitLabel,
  reportAnchor = "#report-wrong-price",
}: {
  info: NppaCeilingInfo;
  unitLabel: string;
  reportAnchor?: string;
}) {
  const unit = priceUnitLabel(info.priceUnit, unitLabel);
  const date = formatNppaDate(info.notificationDate);
  return (
    <section
      data-testid="nppa-ceiling"
      aria-label="Government ceiling price"
      className="mt-4 border border-[var(--border-hairline)] border-l-4 border-l-[var(--gold,var(--amber))] bg-[var(--bg-surface)] px-4 py-3.5"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono-tech border border-[var(--amber)]/50 bg-[var(--thermal-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--amber)]">
          NPPA · DPCO
        </span>
        <p className="text-sm text-[var(--ink-primary)]">
          Govt ceiling price{" "}
          <span className="font-mono-tech font-bold tabular-nums text-[var(--amber)]">
            {inr(info.ceilingPrice)}
          </span>{" "}
          per {unit}{" "}
          <span className="text-[var(--ink-secondary)]">
            (NPPA, {date}
            {info.revised ? ", revised" : ""})
          </span>
        </p>
        <a
          href={info.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-secondary)] underline underline-offset-4 hover:text-[var(--phosphor)]"
        >
          S.O. {info.notificationSo} source ↗
        </a>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
        Maximum price fixed by the National Pharmaceutical Pricing Authority for{" "}
        {info.formulation} ({info.dosageAndStrength.replace(/\s+/g, " ")}), excluding GST.
        {!info.comparable && " The notified unit differs from this pack's unit, so prices are not compared."}
      </p>
      {info.aboveCeiling && (
        <p
          data-testid="nppa-above-flag"
          role="note"
          className="mt-2 border border-[var(--amber)]/40 bg-[var(--thermal-soft)] px-3 py-2 text-xs leading-relaxed text-[var(--ink-secondary)]"
        >
          This listing&apos;s price per {unitLabel} is above the ceiling price plus 5% GST. Our price
          data may be outdated, or the pack details may differ.{" "}
          <a
            href={reportAnchor}
            className="font-semibold text-[var(--amber)] underline underline-offset-4 hover:text-[var(--thermal)]"
          >
            Report wrong price
          </a>
        </p>
      )}
    </section>
  );
}
