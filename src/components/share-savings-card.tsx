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
  inline?: boolean;
};

export default function ShareSavingsCard({
  yearlySaved,
  savingsPct,
  medicineCount,
  brandYearly,
  compact = false,
  inline = false,
}: Props) {
  const [status, setStatus] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(!compact && !inline);

  const savedInt = Math.max(0, Math.round(yearlySaved));
  const pctInt = Math.max(0, Math.min(99, Math.round(savingsPct)));
  const countInt = Math.max(1, Math.min(20, Math.round(medicineCount)));
  const brandInt = Math.max(savedInt, Math.round(brandYearly));

  const cardPath =
    "/api/share-card?saved=" +
    savedInt +
    "&pct=" +
    pctInt +
    "&count=" +
    countInt +
    "&brand=" +
    brandInt;
  const shareText =
    "I'd save " +
    formatInrWhole(savedInt) +
    " a year (" +
    pctInt +
    "% lower) with Jan Aushadhi generics on MedSaver: https://medsaver.netlify.app/calculator";
  const whatsappUrl = "https://wa.me/?text=" + encodeURIComponent(shareText);

  async function handleNativeShare() {
    playSfx("click");
    const fullUrl =
      typeof window !== "undefined"
        ? window.location.origin + cardPath
        : "https://medsaver.netlify.app" + cardPath;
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
      setStatus("Copied!");
      window.setTimeout(() => setStatus(null), 2600);
    } catch {
      setStatus("Card URL: " + fullUrl);
    }
  }

  if (inline) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleNativeShare}
            className="border border-[var(--phosphor)] bg-[var(--phosphor)] px-3.5 py-2 text-xs font-semibold text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)]"
          >
            Share savings
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playSfx("click")}
            className="border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--phosphor)] transition hover:bg-[var(--phosphor-soft)]"
          >
            WhatsApp ↗
          </a>
          <a
            href={cardPath}
            download={"medsaver-save-" + savedInt + ".png"}
            onClick={() => playSfx("coin")}
            className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            Download PNG ↓
          </a>
          <button
            type="button"
            onClick={() => {
              playSfx("click");
              setShowPreview((v) => !v);
            }}
            className="px-2 py-1 text-xs text-[var(--ink-muted)] underline-offset-4 transition hover:text-[var(--ink-primary)] hover:underline"
          >
            {showPreview ? "Hide preview" : "Preview card"}
          </button>
          {status && (
            <span role="status" className="font-mono-tech text-xs text-[var(--phosphor)]">
              {status}
            </span>
          )}
        </div>
        {showPreview && (
          <div className="max-w-lg overflow-hidden border border-[var(--border-hairline)] bg-[#070b09]">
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
      </div>
    );
  }

  return (
    <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-[var(--ink-muted)]">
            Shareable savings card · No personal data
          </div>
          <p className="font-display mt-1 text-base font-bold text-[var(--ink-primary)] sm:text-lg">
            &ldquo;I&apos;d save {formatInrWhole(savedInt)} a year with Jan Aushadhi&rdquo;
          </p>
        </div>
        {compact && (
          <button
            type="button"
            onClick={() => {
              playSfx("click");
              setShowPreview((v) => !v);
            }}
            className="border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-medium text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            {showPreview ? "Hide card" : "Preview card"}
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
          className="border border-[var(--phosphor)] bg-[var(--phosphor)] px-3.5 py-2 text-xs font-semibold text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)]"
        >
          Share card
        </button>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => playSfx("click")}
          className="border border-[var(--border-strong)] bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-medium text-[var(--phosphor)] transition hover:bg-[var(--phosphor-soft)]"
        >
          WhatsApp ↗
        </a>

        <a
          href={cardPath}
          download={"medsaver-save-" + savedInt + ".png"}
          onClick={() => playSfx("coin")}
          className="border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]"
        >
          Download PNG ↓
        </a>

        {status && (
          <span role="status" className="font-mono-tech ml-1 text-xs text-[var(--phosphor)]">
            {status}
          </span>
        )}
      </div>
    </div>
  );
}
