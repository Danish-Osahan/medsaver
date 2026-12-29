import Link from "next/link";
import { notFound } from "next/navigation";
import { getGeneric, getAllGenericCodes } from "@/lib/drugs";
import MoleculeSection from "@/components/molecules";
import { MedicalDisclaimer, NtiCaution } from "@/components/disclaimer-banner";

export const dynamicParams = true;

const inr = (n: number) => "₹" + n.toFixed(2);

export async function generateStaticParams() {
  try {
    const codes = await getAllGenericCodes();
    return codes.map((code) => ({ code }));
  } catch {
    return [];
  }
}

export default async function GenericPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const g = await getGeneric(code);
  if (!g) notFound();

  const perU = g.mrp / (g.unitCount > 0 ? g.unitCount : 1);
  const updatedDate = new Date(g.updatedAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <div className="border-b border-[#6bff8e]/15 pb-4">
        <Link
          href="/"
          className="font-mono-tech inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#9bb5a5] transition hover:text-[#6bff8e]"
        >
          ← Scan another medicine
        </Link>
      </div>

      {g.isNti && (
        <div className="mt-5">
          <NtiCaution molecules={[]} />
        </div>
      )}

      {/* PMBJP Official Specification Sheet */}
      <section className="reticle-box mt-6 border border-[#6bff8e]/30 bg-[#0a130e] p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0 flex-1">
            <span className="font-mono-tech inline-block border border-[#6bff8e]/50 bg-[#6bff8e]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-widest text-[#6bff8e]">
              OFFICIAL JAN AUSHADHI · PMBJP #{g.code}
            </span>
            <h1 className="font-display mt-3 text-2xl font-extrabold uppercase leading-tight tracking-tight text-[#edf5ef] sm:text-4xl">
              {g.product}
            </h1>
            <p className="font-mono-tech mt-2 text-xs uppercase tracking-wider text-[#769282]">
              PACK: {g.unit} · UPDATED: {updatedDate}
            </p>
          </div>

          <div className="border-t border-[#6bff8e]/15 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6 sm:text-right">
            <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#6bff8e]">
              PMBJP Unit Rate
            </div>
            <div className="font-mono-tech mt-1 text-3xl font-bold tabular-nums text-[#6bff8e] sm:text-4xl">
              {inr(perU)}
              <span className="text-sm font-normal text-[#9bb5a5]">/{g.unitLabel}</span>
            </div>
            <div className="font-mono-tech mt-1 text-xs text-[#769282]">
              MRP {inr(g.mrp)} · {g.unit}
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6">
        <MoleculeSection molecule={g.product} cids={g.cids} />
      </div>

      {g.siblings.length > 0 && (
        <section className="mt-4">
          <div className="font-mono-tech border-b border-[#6bff8e]/15 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9bb5a5]">
            Other Jan Aushadhi Packs · Same Composition
          </div>
          <ul className="divide-y divide-[#6bff8e]/10 border-b border-[#6bff8e]/15">
            {g.siblings.map((s) => (
              <li key={s.code} className="flex items-center justify-between gap-4 py-3 text-sm">
                <Link
                  href={`/generic/${s.code}`}
                  className="font-display font-bold text-[#edf5ef] transition hover:text-[#6bff8e]"
                >
                  {s.product} <span className="font-mono-tech text-xs font-normal text-[#769282]">({s.unit})</span>
                </Link>
                <span className="font-mono-tech shrink-0 font-bold tabular-nums text-[#6bff8e]">
                  {inr(s.mrp / (s.unitCount > 0 ? s.unitCount : 1))}/{s.unitLabel}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-6">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}
