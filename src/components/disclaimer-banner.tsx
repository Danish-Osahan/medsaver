export function NtiCaution({ molecules }: { molecules: string[] }) {
  const list = molecules.length > 0 ? molecules.join(", ") : "a narrow therapeutic index drug";
  return (
    <div
      role="note"
      aria-label="Narrow therapeutic index caution"
      className="border border-[#ffb547]/45 border-l-4 border-l-[#ffb547] bg-[#1e1608] px-4 py-3.5 text-sm text-[#ffe7bf]"
    >
      <div className="flex items-start gap-3">
        <span
          className="font-mono-tech mt-0.5 shrink-0 border border-[#ffb547]/60 bg-[#ffb547]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#ffb547]"
          aria-hidden="true"
        >
          NTI
        </span>
        <div>
          <p className="font-display text-sm font-bold tracking-tight text-[#ffb547]">
            Narrow Therapeutic Index Caution — Do Not Switch Without Your Doctor
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#f3d4a0]">
            Contains <span className="font-semibold capitalize text-[#fff3de]">{list}</span>, where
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
          ? "text-xs leading-relaxed text-[#769282]"
          : "border border-[#6bff8e]/15 bg-[#0a110d] px-4 py-3.5 text-xs leading-relaxed text-[#9bb5a5]"
      }
    >
      <span className="font-mono-tech mr-1.5 font-semibold uppercase tracking-wider text-[#edf5ef]">
        Informational only:
      </span>
      MedSaver compares medicines that list the same active ingredient, strength, dosage form, and
      release profile. Prices are reference MRPs and may vary by pharmacy or batch. This is not
      medical advice — always consult your doctor or pharmacist before changing any medicine.
    </div>
  );
}
