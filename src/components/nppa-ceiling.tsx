import { formatNppaDate, priceUnitLabel } from "@/lib/nppa";
import type { NppaCeilingInfo } from "@/lib/nppa-queries";
import PriceDetail from "@/components/price-detail";
import { nppaDetail } from "@/lib/price-detail";

const inr = (n: number) => "₹" + n.toFixed(2);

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
      className="border-t border-[var(--border-hairline)] pt-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-sm text-[var(--ink-secondary)]">
          <span className="font-medium text-[var(--ink-muted)]">NPPA ceiling price</span>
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
            <span className="font-mono-tech text-base font-bold tabular-nums text-[var(--ink-primary)]">
              {inr(info.ceilingPrice)}
            </span>
          </PriceDetail>
          <span>per {unit}</span>
          <span className="text-xs text-[var(--ink-muted)]">
            (excl. GST · {date}
            {info.revised ? ", revised" : ""})
          </span>
          <a
            href={info.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono-tech text-xs text-[var(--ink-muted)] underline underline-offset-4 transition hover:text-[var(--phosphor)]"
          >
            S.O. {info.notificationSo} ↗
          </a>
        </div>

        {info.aboveCeiling && (
          <div
            data-testid="nppa-above-flag"
            role="note"
            className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs"
          >
            <span className="inline-flex items-center border border-[var(--thermal)]/35 bg-[var(--thermal-soft)] px-2 py-0.5 font-medium text-[var(--thermal)]">
              Listed above ceiling + 5% GST
            </span>
            <a
              href={reportAnchor}
              className="text-[var(--ink-secondary)] underline underline-offset-4 transition hover:text-[var(--ink-primary)]"
            >
              Report wrong price
            </a>
          </div>
        )}
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
        Fixed by the National Pharmaceutical Pricing Authority for {info.formulation} (
        {info.dosageAndStrength.replace(/\s+/g, " ")}).
        {!info.comparable &&
          " The notified unit differs from this pack's unit, so prices are not compared."}
      </p>
    </section>
  );
}
