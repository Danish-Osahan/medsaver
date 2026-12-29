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
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-emerald-700 dark:text-slate-400"
      >
        ← Search another medicine
      </Link>

      {g.isNti && (
        <div className="mt-4">
          <NtiCaution molecules={[]} />
        </div>
      )}

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-700">
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded-md bg-emerald-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              Official Jan Aushadhi · PMBJP #{g.code}
            </span>
            <h1 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {g.product}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Pack: {g.unit} · Last updated: {updatedDate}
            </p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
              {inr(perU)}
              <span className="text-sm font-semibold text-slate-400">/{g.unitLabel}</span>
            </div>
            <div className="text-xs text-slate-500">MRP {inr(g.mrp)} · {g.unit}</div>
          </div>
        </div>

        <MoleculeSection molecule={g.product} cids={g.cids} />

        {g.siblings.length > 0 && (
          <div className="px-5 py-4">
            <div className="pb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              Other Jan Aushadhi packs with the same composition
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {g.siblings.map((s) => (
                <li key={s.code} className="flex items-center justify-between py-2.5 text-sm">
                  <Link
                    href={`/generic/${s.code}`}
                    className="font-semibold text-slate-800 hover:text-emerald-700 hover:underline dark:text-slate-200"
                  >
                    {s.product} ({s.unit})
                  </Link>
                  <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {inr(s.mrp / (s.unitCount > 0 ? s.unitCount : 1))}/{s.unitLabel}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="mt-5">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}
