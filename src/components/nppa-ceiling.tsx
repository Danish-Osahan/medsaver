import { formatNppaDate, priceUnitLabel } from "@/lib/nppa";
import type { NppaCeilingInfo } from "@/lib/nppa-queries";
import PriceDetail from "@/components/price-detail";
import { nppaDetail } from "@/lib/price-detail";

const inr = (n: number) => "₹" + (n < 10 ? n.toFixed(2) : n.toFixed(2));

export default function NppaCeiling({
  info,
  unitLabel,
  reportAnchor = "#report-wrong-price",
  listedPrice,
}: {
  info: NppaCeilingInfo;
  unitLabel: string;
  reportAnchor?: string;
  /** Listed price per unit of the medicine on this page, for the breakdown. */
  listedPrice?: number | null;
}) {
  const unit = priceUnitLabel(info.priceUnit, unitLabel);
  const date = formatNppaDate(info.notificationDate);
  return (
    <section
      data-testid="nppa-ceiling"
      aria-label="Government ceiling price"
      className="border-l-2 border-l-[var(--border-strong)] py-1 pl-4 sm:pl-5"
    >
      <div className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
        Government ceiling price · NPPA
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
        Ceiling price{" "}
        <PriceDetail
          detail={nppaDetail({
            ceilingPrice: info.ceilingPrice,
            ceilingWithGst: info.ceilingWithGst,
            unit,
            formulation: info.formulation,
            dosageAndStrength: info.dosageAndStrength,
            notificationSo: info.notificationSo,
            date,
            listedPrice,
            listedUnit: unitLabel,
            comparable: info.comparable,
          })}
        >
          <span className="font-mono-tech font-bold tabular-nums text-[var(--ink-primary)]">
            {inr(info.ceilingPrice)}
          </span>
        </PriceDetail>{" "}
        per {unit}{" "}
        <span className="text-[var(--ink-muted)]">
          (NPPA, {date}
          {info.revised ? ", revised" : ""})
        </span>
        {" · "}
        <a
          href={info.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-secondary)] underline underline-offset-4 hover:text-[var(--phosphor)]"
        >
          S.O. {info.notificationSo} source ↗
        </a>
      </p>
      <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
        Maximum price fixed by the National Pharmaceutical Pricing Authority for{" "}
        {info.formulation} ({info.dosageAndStrength.replace(/\s+/g, " ")}), excluding GST.
        {!info.comparable && " The notified unit differs from this pack's unit, so prices are not compared."}
      </p>
      {info.aboveCeiling && (
        <p
          data-testid="nppa-above-flag"
          role="note"
          className="mt-2.5 border-l-2 border-l-[var(--thermal)] bg-[var(--thermal-soft)] px-3 py-2 text-xs leading-relaxed text-[var(--ink-secondary)]"
        >
          This listing&apos;s price per {unitLabel} is above the ceiling price plus 5% GST. Our price
          data may be outdated, or the pack details may differ.{" "}
          <a
            href={reportAnchor}
            className="font-semibold text-[var(--ink-primary)] underline underline-offset-4"
          >
            Report wrong price
          </a>
        </p>
      )}
    </section>
  );
}
