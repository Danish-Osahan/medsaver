import Link from "next/link";
import { notFound } from "next/navigation";
import { getDrug, computeSavings, getAllSlugs, perUnit, type Brand } from "@/lib/drugs";
import MoleculeSection from "@/components/molecules";
import CountUp from "@/components/count-up";

const inr = (n: number) => "₹" + n.toFixed(2);

export async function generateStaticParams() {
  const slugs = await getAllSlugs();
  return slugs.map((slug) => ({ slug }));
}

const KIND_LABEL: Record<Brand["kind"], string> = {
  branded: "Branded",
  generic: "Generic",
  jan: "Jan Aushadhi",
};

export default async function DrugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const drug = await getDrug(slug);
  if (!drug) notFound();

  const { reference, cheapest, amount, pct, maxPerUnit } = computeSavings(drug);
  const alternatives = drug.brands.filter((b) => b !== reference);
  const rows = [reference, ...alternatives];

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-6">
      <Link href="/" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-emerald-700 dark:text-slate-400">
        ← Search another medicine
      </Link>

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        {/* header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-700">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">{reference.name}</span>
              <span className="rounded-md bg-amber-100 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-amber-700 dark:bg-amber-950 dark:text-amber-400">
                Branded
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Molecule: <span className="font-semibold text-slate-800 dark:text-slate-200">{drug.molecule}</span> · {reference.maker}
            </p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-white">{inr(perUnit(reference))}<span className="text-sm font-semibold text-slate-400">/tab</span></div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{inr(reference.price)} · {reference.unit}</div>
          </div>
        </div>

        {/* molecule */}
        <MoleculeSection molecule={drug.molecule} cids={drug.cids} />

        {/* savings */}
        <div className="border-b border-slate-200 bg-gradient-to-b from-emerald-50 to-transparent px-6 py-7 text-center dark:border-slate-700 dark:from-emerald-950/40">
          <div className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">You could save</div>
          <div className="mt-1 text-5xl font-black tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">
            <CountUp value={amount} /><span className="text-2xl font-bold text-emerald-500/80">/tab</span>
          </div>
          <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            <span className="font-bold text-slate-800 dark:text-slate-200">{pct}% cheaper</span> per tablet · {cheapest.name}
          </div>
        </div>

        {/* alternatives */}
        <div className="px-4 py-3">
          <div className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Same molecule, less money</div>
          <ul>
            {alternatives.map((b, i) => (
              <li
                key={b.name}
                className="stagger flex items-center justify-between gap-4 border-t border-slate-100 px-3 py-3.5 first:border-t-0 dark:border-slate-800"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-bold text-slate-900 dark:text-white">{b.name}</span>
                    <span
                      className={
                        "shrink-0 rounded px-2 py-0.5 text-[0.68rem] font-bold uppercase tracking-wide " +
                        (b.kind === "jan"
                          ? "bg-emerald-600 text-white"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400")
                      }
                    >
                      {KIND_LABEL[b.kind]}
                    </span>
                  </div>
                  <div className="truncate text-sm text-slate-500 dark:text-slate-400">{b.maker}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">{inr(perUnit(b))}<span className="text-xs font-semibold text-slate-400">/tab</span></div>
                  <div className="text-xs text-slate-400 dark:text-slate-500">{inr(b.price)} · {b.unit}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* price bars (per tablet) */}
        <div className="border-t border-slate-200 px-6 py-5 dark:border-slate-700">
          <div className="mb-4 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Price per tablet</div>
          <div className="space-y-3">
            {rows.map((b, i) => (
              <div key={b.name} className="stagger grid grid-cols-[7rem_1fr_4rem] items-center gap-3 sm:grid-cols-[9rem_1fr_4.5rem]" style={{ animationDelay: `${i * 70}ms` }}>
                <div className="truncate text-sm font-medium text-slate-700 dark:text-slate-300">{b.name}</div>
                <div className="h-5 overflow-hidden rounded-md border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                  <div
                    className={"bar-grow h-full rounded-r-md " + (b.reference ? "bg-amber-500" : "bg-emerald-500")}
                    style={{ width: `${Math.max(6, (perUnit(b) / maxPerUnit) * 100)}%`, animationDelay: `${i * 70}ms` }}
                  />
                </div>
                <div className="text-right text-sm font-bold tabular-nums text-slate-700 dark:text-slate-300">{inr(perUnit(b))}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-5 text-center text-xs text-slate-400 dark:text-slate-500">
        Jan Aushadhi prices are real (official PMBJP list). Branded/generic MRPs are curated, shaped like NPPA data. Compared per tablet. Substitution is a medical decision — consult your doctor or pharmacist.
      </p>
    </main>
  );
}
