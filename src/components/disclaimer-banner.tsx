export function NtiCaution({ molecules }: { molecules: string[] }) {
  const list = molecules.length > 0 ? molecules.join(", ") : "a narrow therapeutic index drug";
  return (
    <div
      role="note"
      aria-label="Narrow therapeutic index caution"
      className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 text-base" aria-hidden="true">⚠️</span>
        <div>
          <p className="font-bold">Narrow Therapeutic Index (NTI) caution</p>
          <p className="mt-0.5 text-xs leading-relaxed text-amber-900/90 dark:text-amber-200/90">
            This medicine contains <span className="font-semibold capitalize">{list}</span>, where
            small differences in blood concentration can affect safety or effectiveness. Do not
            change brands or formulations without your prescribing doctor&apos;s guidance and
            appropriate monitoring.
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
          ? "text-xs leading-relaxed text-slate-500 dark:text-slate-400"
          : "rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400"
      }
    >
      <span className="font-semibold text-slate-700 dark:text-slate-300">
        Informational only:
      </span>{" "}
      MedSaver compares medicines that list the same active ingredient, strength, dosage form, and
      release profile. Prices are reference MRPs and may vary by pharmacy or batch. This is not
      medical advice — always consult your doctor or pharmacist before changing any medicine.
    </div>
  );
}
