import Link from "next/link";
import SearchCombobox from "@/components/search-combobox";

export default function NotFound() {
  return (
    <main className="film-wipe-enter optical-grid mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 py-14 text-center sm:px-6">
      <div className="reticle-box w-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-10 shadow-[var(--shadow-panel)] sm:px-10 sm:py-12">
        <div className="mx-auto flex h-16 w-16 items-center justify-center border border-[var(--thermal)]/50 bg-[var(--thermal-soft)]">
          <svg viewBox="0 0 48 48" className="h-9 w-9 text-[var(--thermal)]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="24" cy="24" r="16" strokeDasharray="4 4" />
            <path d="M16 16l16 16M32 16L16 32" />
          </svg>
        </div>

        <div className="font-mono-tech mt-5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--thermal)]">
          ERR 404 · UNRESOLVED COMPOUND
        </div>

        <h1 className="font-display mt-2 text-3xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)] sm:text-5xl">
          This salt doesn&apos;t exist
        </h1>

        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--ink-secondary)]">
          The medicine or generic code you requested isn&apos;t in the MedSaver catalog of 246,064 branded medicines and Jan Aushadhi products.
          Scan another brand or active salt below.
        </p>

        <div className="mx-auto mt-7 max-w-xl text-left">
          <SearchCombobox
            variant="hero"
            placeholder="Scan a real brand or salt: Dolo 650, Pan 40, Telma 40…"
          />
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className="font-mono-tech border border-[var(--phosphor)] bg-[var(--phosphor)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)]">
            ← Return to Scanner
          </Link>
          <Link href="/medicine/dolo-650-tablet" className="font-mono-tech border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]">
            Inspect Dolo 650
          </Link>
          <Link href="/calculator" className="font-mono-tech border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)] transition hover:border-[var(--border-strong)] hover:text-[var(--phosphor)]">
            My Medicines
          </Link>
        </div>
      </div>
    </main>
  );
}