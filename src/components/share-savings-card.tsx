"use client";

import { useState } from "react";
import { formatInrWhole } from "@/lib/savings";
import { playSfx } from "@/lib/sound";

type Props = {
  yearlySaved: number;
  savingsPct: number;
  medicineCount: number;
  brandYearly: number;
  compact?: boolean;
};

export default function ShareSavingsCard({
  yearlySaved,
  savingsPct,
  medicineCount,
  brandYearly,
  compact = false,
}: Props) {
  const [status, setStatus] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(!compact);

  const savedInt = Math.max(0, Math.round(yearlySaved));
  const pctInt = Math.max(0, Math.min(99, Math.round(savingsPct)));
  const countInt = Math.max(1, Math.min(20, Math.round(medicineCount)));
  const brandInt = Math.max(savedInt, Math.round(brandYearly));

  const cardPath = "/api/share-card?saved=" + savedInt + "&pct=" + pctInt + "&count=" + countInt + "&brand=" + brandInt;
  const shareText = "I'd save " + formatInrWhole(savedInt) + " a year (" + pctInt + "% lower) with Jan Aushadhi generics on MedSaver: https://medsaver.netlify.app/calculator";
  const whatsappUrl = "https://wa.me/?text=" + encodeURIComponent(shareText);

  async function handleNativeShare() {
    playSfx("click");
    const fullUrl = typeof window !== "undefined" ? window.location.origin + cardPath : "https://medsaver.netlify.app" + cardPath;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "MedSaver — Save " + formatInrWhole(savedInt) + "/year",
          text: shareText,
          url: "https://medsaver.netlify.app/calculator",
        });
        setStatus("Shared!");
        return;
      } catch {
        // fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setStatus("Share message copied!");
      window.setTimeout(() => setStatus(null), 2600);
    } catch {
      setStatus("Card URL: " + fullUrl);
    }
  }

  return (
    <div className="reticle-box border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--phosphor)]">
            Shareable Savings Card · No Personal Data
          </div>
          <p className="font-display mt-1 text-base font-bold text-[var(--ink-primary)] sm:text-lg">
            &ldquo;I&apos;d save {formatInrWhole(savedInt)}{" "}a year with Jan Aushadhi&rdquo;
          </p>
        </div>
        {compact && (
          <button
            type="button"
            onClick={() => { playSfx("click"); setShowPreview((v) => !v); }}
            className="font-mono-tech border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            {showPreview ? "Hide Card" : "Preview Card"}
          </button>
        )}
      </div>

      {showPreview && (
        <div className="mt-3 overflow-hidden border border-[var(--border-hairline)] bg-[#070b09]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cardPath}
            alt={"MedSaver share card: I'd save " + formatInrWhole(savedInt) + " a year with Jan Aushadhi"}
            width={1200}
            height={630}
            loading="lazy"
            className="block aspect-[1200/630] w-full object-cover"
          />
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleNativeShare}
          className="font-mono-tech border border-[var(--phosphor)] bg-[var(--phosphor)] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)]"
        >
          Share Card
        </button>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => playSfx("click")}
          className="font-mono-tech border border-[var(--border-strong)] bg-[var(--bg-panel)] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--phosphor)] transition hover:bg-[var(--phosphor-soft)]"
        >
          WhatsApp →
        </a>

        <a
          href={cardPath}
          download={"medsaver-save-" + savedInt + ".png"}
          onClick={() => playSfx("coin")}
          className="font-mono-tech border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-primary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]"
        >
          Download PNG ↓
        </a>

        {status && (
          <span role="status" className="font-mono-tech ml-1 text-[11px] text-[var(--phosphor)]">
            {status}
          </span>
        )}
      </div>
    </div>
  );
}