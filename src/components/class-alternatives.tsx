import Link from "next/link";
import type { ClassAlternatives } from "@/lib/alternatives-queries";

function titleCase(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function ClassAlternativesSection({ data }: { data: ClassAlternatives }) {
  return (
    <section data-testid="class-alternatives" className="mt-8" aria-labelledby="class-alternatives-heading">
      <div className="font-mono-tech border-b border-[var(--border-hairline)] pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
        Therapeutic Class · Information Only
      </div>
      <h2
        id="class-alternatives-heading"
        className="font-display mt-3 text-lg font-bold tracking-tight text-[var(--ink-primary)] sm:text-xl"
      >
        Other medicines in the same class — ask your doctor before switching
      </h2>

      <div
        role="note"
        aria-label="Medical warning"
        className="mt-3 border border-[var(--amber)]/45 border-l-4 border-l-[var(--amber)] bg-[var(--thermal-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-secondary)]"
      >
        <span className="font-mono-tech mr-1.5 font-bold uppercase tracking-wider text-[var(--amber)]">Warning:</span>
        These are different salts that doctors may use for similar conditions. They are{" "}
        <span className="font-semibold text-[var(--ink-primary)]">not</span> identical to{" "}
        <span className="capitalize">{data.salt}</span>: dose, side effects and interactions can differ.
        Do not change your medicine without asking your doctor or pharmacist. This is not a recommendation.
      </div>

      <p className="font-mono-tech mt-3 text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
        Class: {data.classLabel} · WHO ATC {data.atc}
      </p>

      <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {data.items.map((item) => (
          <li
            key={item.salt}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5"
          >
            <span className="font-display text-sm font-bold text-[var(--ink-primary)]">{titleCase(item.salt)}</span>
            {item.jan ? (
              <Link
                href={"/generic/" + item.jan.code}
                className="text-xs text-[var(--phosphor)] underline underline-offset-4 hover:text-[var(--phosphor-hover)]"
              >
                Jan Aushadhi: {item.jan.product}
              </Link>
            ) : (
              <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">No Jan Aushadhi listing</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
