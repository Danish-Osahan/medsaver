export function NtiCaution({ molecules }: { molecules: string[] }) {
  const list = molecules.length > 0 ? molecules.join(", ") : "a narrow therapeutic index drug";
  return (
    <div
      role="note"
      aria-label="Narrow therapeutic index caution"
      className="border border-[var(--thermal)]/45 border-l-4 border-l-[var(--thermal)] bg-[var(--thermal-soft)] px-4 py-3.5 text-sm text-[var(--ink-primary)]"
    >
      <div className="flex items-start gap-3">
        <span
          className="font-mono-tech mt-0.5 shrink-0 border border-[var(--thermal)]/60 bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--thermal)]"
          aria-hidden="true"
        >
          NTI
        </span>
        <div>
          <p className="font-display text-sm font-bold tracking-tight text-[var(--thermal)]">
            Narrow Therapeutic Index Caution — Do Not Switch Without Your Doctor
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
            Contains <span className="font-semibold capitalize text-[var(--ink-primary)]">{list}</span>, where
            small shifts in blood concentration can affect safety or effectiveness. Do not change
            brands or formulations without your prescribing doctor&apos;s guidance and monitoring.
          </p>
        </div>
      </div>
    </div>
  );
}

export function MedicalDisclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={
        compact
          ? "text-xs leading-relaxed text-[var(--ink-muted)]"
          : "border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-3.5 text-xs leading-relaxed text-[var(--ink-secondary)]"
      }
    >
      <span className="font-mono-tech mr-1.5 font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
        Informational only:
      </span>
      MedSaver compares medicines that list the same active ingredient, strength, dosage form, and
      release profile. Prices are reference MRPs and may vary by pharmacy or batch. This is not
      medical advice — always consult your doctor or pharmacist before changing any medicine.
    </div>
  );
}