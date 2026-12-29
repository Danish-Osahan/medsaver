import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About the data",
  description:
    "Where MedSaver prices come from: the PMBJP Jan Aushadhi list, the Indian Medicine Dataset, NPPA ceiling prices and PubChem.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
      <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--phosphor)]">
        About MedSaver
      </p>
      <h1 className="font-display mt-2 text-3xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] sm:text-4xl">
        Data sources
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-[var(--ink-secondary)]">
        MedSaver is an informational price index. It compares a branded medicine with a Jan Aushadhi
        product that lists the same active ingredient, strength, dosage form and release type.
      </p>

      <section className="mt-8 space-y-6 text-sm leading-relaxed text-[var(--ink-secondary)]">
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">Jan Aushadhi (PMBJP)</h2>
          <p className="mt-1">
            Official product list and MRPs from the Pharmaceuticals &amp; Medical Devices Bureau of India
            ({" "}
            <a className="underline decoration-[var(--phosphor)] underline-offset-2" href="https://janaushadhi.gov.in/" rel="noreferrer">
              janaushadhi.gov.in
            </a>
            ). 2,439 products.
          </p>
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">Branded medicine catalog</h2>
          <p className="mt-1">
            246,064 branded listings from the{" "}
            <a className="underline decoration-[var(--phosphor)] underline-offset-2" href="https://github.com/junioralive/Indian-Medicine-Dataset" rel="noreferrer">
              Indian Medicine Dataset
            </a>
            . These are reference MRPs and may be outdated or differ by pharmacy. Use “Report wrong price” if a listing looks off.
          </p>
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">NPPA ceiling prices</h2>
          <p className="mt-1">
            Scheduled-formulation ceiling prices from the National Pharmaceutical Pricing Authority
            ({" "}
            <a className="underline decoration-[var(--phosphor)] underline-offset-2" href="https://nppa.gov.in/" rel="noreferrer">
              nppa.gov.in
            </a>
            ). Ceilings exclude GST; the comparison adds 5% GST.
          </p>
        </div>
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">Molecular structures</h2>
          <p className="mt-1">
            2D and 3D structures from{" "}
            <a className="underline decoration-[var(--phosphor)] underline-offset-2" href="https://pubchem.ncbi.nlm.nih.gov/" rel="noreferrer">
              PubChem
            </a>
            .
          </p>
        </div>
      </section>

      <p className="mt-8 text-sm leading-relaxed text-[var(--ink-secondary)]">
        Not medical advice. Check with your pharmacist or doctor before changing any medicine.
      </p>
      <p className="mt-6">
        <Link href="/" className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[var(--phosphor)] underline underline-offset-4">
          ← Back to scanner
        </Link>
      </p>
    </main>
  );
}
