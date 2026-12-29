import Link from "next/link";
import { notFound } from "next/navigation";
import { getGeneric } from "@/lib/drugs";
import MoleculeSection from "@/components/molecules";

const inr = (n: number) => "₹" + n.toFixed(2);

export default async function GenericPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const g = await getGeneric(code);
  if (!g) notFound();

  const perTab = g.mrp / (g.unitCount || 1);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-6">
      <Link href="/" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-emerald-700 dark:text-slate-400">
        ← Search another medicine
      </Link>

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        {/* header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-700">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">{g.product}</span>
              <span className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-white">
                Jan Aushadhi
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Molecule: <span className="font-semibold text-slate-800 dark:text-slate-200">{g.molecule}</span> · PMBJP official
            </p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-extrabold tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">{inr(perTab)}<span className="text-sm font-semibold text-slate-400">/unit</span></div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{inr(g.mrp)} · {g.unit}</div>
          </div>
        </div>

        {/* molecule */}
        {g.cids.length > 0 ? (
          <MoleculeSection molecule={g.molecule} cids={g.cids} />
        ) : (
          <div className="border-b border-slate-200 px-6 py-6 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            The molecule you&apos;re paying for: <span className="font-semibold text-slate-800 dark:text-slate-200">{g.molecule}</span>. 3D structure unavailable for this product.
          </div>
        )}

        {/* same-molecule alternatives (grouped by composition) */}
        {g.alternatives.filter((a) => !a.self).length > 0 && (
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-700">
            <div className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Same molecule — other options
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {g.alternatives.map((a) => (
                <li key={a.href}>
                  <Link
                    href={a.href}
                    className={
                      "flex items-center justify-between gap-3 rounded-xl px-3 py-3 transition " +
                      (a.self ? "bg-slate-50 dark:bg-slate-800/50" : "hover:bg-emerald-50 dark:hover:bg-emerald-950/30")
                    }
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900 dark:text-white">
                        {a.label}
                        {a.self && <span className="ml-2 text-xs font-normal text-slate-400">(viewing)</span>}
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">{a.sub}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {inr(a.perUnit)}<span className="text-xs font-medium text-slate-400">/unit</span>
                      </div>
                      <div className={"text-[0.62rem] font-bold uppercase tracking-wide " + (a.tag === "Branded" ? "text-amber-600" : "text-emerald-600")}>
                        {a.tag}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* government price callout */}
        <div className="bg-gradient-to-b from-emerald-50 to-transparent px-6 py-7 text-center dark:from-emerald-950/40">
          <div className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">Government generic price</div>
          <div className="mt-1 text-4xl font-black tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">{inr(g.mrp)}</div>
          <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            for {g.unit} · <span className="font-bold text-slate-800 dark:text-slate-200">{inr(perTab)} per unit</span> at any Jan Aushadhi Kendra
          </div>
        </div>
      </div>

      <p className="mt-5 text-center text-xs text-slate-400 dark:text-slate-500">
        Real price from the official PMBJP (Jan Aushadhi) product list. Branded-vs-generic comparison isn&apos;t available for this product yet. Substitution is a medical decision — consult your doctor or pharmacist.
      </p>
    </main>
  );
}
