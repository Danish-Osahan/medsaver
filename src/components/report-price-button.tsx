"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ISSUE_LABELS, ISSUE_TYPES, type IssueType } from "@/lib/reports";

interface ReportPriceButtonProps {
  targetType: "medicine" | "generic";
  medicineSlug: string;
  medicineName: string;
  currentMrp?: number;
}

export default function ReportPriceButton({
  targetType,
  medicineSlug,
  medicineName,
  currentMrp,
}: ReportPriceButtonProps) {
  const [open, setOpen] = useState(false);
  const [issueType, setIssueType] = useState<IssueType>("wrong_mrp");
  const [reportedPrice, setReportedPrice] = useState("");
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const firstFieldRef = useRef<HTMLSelectElement | null>(null);

  useEffect(() => {
    if (!open) return;
    firstFieldRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function handleOpen() {
    setError(null);
    setSubmitted(false);
    setOpen(true);
  }

  function handleClose() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          medicineSlug,
          medicineName,
          issueType,
          reportedPrice: reportedPrice.trim() || undefined,
          note: note.trim() || undefined,
          email: email.trim() || undefined,
          website,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Could not submit report. Please try again.");
      } else {
        setSubmitted(true);
        setReportedPrice("");
        setNote("");
      }
    } catch {
      setError("Network error while sending report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        id="report-wrong-price"
        ref={triggerRef}
        type="button"
        onClick={handleOpen}
        className="font-mono-tech inline-flex items-center gap-1.5 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--ink-secondary)] transition hover:border-[var(--amber)] hover:text-[var(--amber)]"
      >
        <span aria-hidden="true">⚑</span>
        Report wrong price
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="reticle-box w-full max-w-md border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-3">
              <div>
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--amber)]">
                  Price &amp; Match Feedback
                </div>
                <h2
                  id={titleId}
                  className="font-display mt-1 text-lg font-extrabold uppercase tracking-tight text-[var(--ink-primary)]"
                >
                  Report an issue
                </h2>
                <p className="mt-0.5 truncate text-xs text-[var(--ink-muted)]">
                  {medicineName}
                  {typeof currentMrp === "number" ? ` · Listed MRP ₹${currentMrp.toFixed(2)}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close report dialog"
                className="font-mono-tech border border-[var(--border-hairline)] px-2 py-1 text-xs text-[var(--ink-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              >
                ✕
              </button>
            </div>

            {submitted ? (
              <div className="py-6 text-center">
                <div className="font-mono-tech inline-block border border-[var(--border-strong)] bg-[var(--phosphor-soft)] px-3 py-1 text-xs font-bold uppercase tracking-widest text-[var(--phosphor)]">
                  Report logged
                </div>
                <p className="mt-3 text-sm text-[var(--ink-primary)]">
                  Thank you for helping keep MedSaver accurate.
                </p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  We review flagged MRPs and generic matches before updating the index.
                </p>
                <button
                  type="button"
                  onClick={handleClose}
                  className="font-mono-tech mt-5 border border-[var(--phosphor)] bg-[var(--phosphor)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                {/* Honeypot field — hidden from humans */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="report-website">Website</label>
                  <input
                    id="report-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                <div>
                  <label
                    htmlFor="report-issue-type"
                    className="font-mono-tech block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]"
                  >
                    What&apos;s wrong?
                  </label>
                  <select
                    ref={firstFieldRef}
                    id="report-issue-type"
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value as IssueType)}
                    className="mt-1.5 w-full border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--phosphor)] focus:outline-none"
                  >
                    {ISSUE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {ISSUE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="report-price"
                    className="font-mono-tech block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]"
                  >
                    Correct pack MRP in ₹ <span className="text-[var(--ink-muted)]">(optional)</span>
                  </label>
                  <input
                    id="report-price"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="1000000"
                    placeholder="e.g. 34.50"
                    value={reportedPrice}
                    onChange={(e) => setReportedPrice(e.target.value)}
                    className="font-mono-tech mt-1.5 w-full border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--phosphor)] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="report-note"
                      className="font-mono-tech block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]"
                    >
                      Details <span className="text-[var(--ink-muted)]">(optional)</span>
                    </label>
                    <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                      {note.length}/500
                    </span>
                  </div>
                  <textarea
                    id="report-note"
                    rows={3}
                    maxLength={500}
                    placeholder="Pack size, strip MRP printed on box, or why the generic match looks off..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="mt-1.5 w-full resize-none border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--phosphor)] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="report-email"
                    className="font-mono-tech block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]"
                  >
                    Email <span className="text-[var(--ink-muted)]">(optional, if you want a reply)</span>
                  </label>
                  <input
                    id="report-email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 w-full border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--phosphor)] focus:outline-none"
                  />
                </div>

                {error && (
                  <p role="alert" className="font-mono-tech border border-[var(--alert)] bg-[var(--alert-soft)] px-3 py-2 text-xs text-[var(--alert)]">
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="font-mono-tech border border-[var(--border-hairline)] px-3.5 py-2 text-xs uppercase tracking-wider text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="font-mono-tech border border-[var(--phosphor)] bg-[var(--phosphor)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)] disabled:opacity-50"
                  >
                    {submitting ? "Sending..." : "Submit report"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
