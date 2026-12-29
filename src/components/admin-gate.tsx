interface AdminGateProps {
  title: string;
  actionPath: string;
  hasTokenAttempt: boolean;
}

export default function AdminGate({ title, actionPath, hasTokenAttempt }: AdminGateProps) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16">
      <div className="reticle-box border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6">
        <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--amber)]">
          401 · Restricted Admin View
        </div>
        <h1 className="font-display mt-2 text-2xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)]">
          {title}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
          Enter your MedSaver admin token to view this page.
        </p>
        {hasTokenAttempt && (
          <p className="font-mono-tech mt-3 border border-[var(--alert)] bg-[var(--alert-soft)] px-3 py-2 text-xs text-[var(--alert)]">
            Invalid admin token.
          </p>
        )}
        <form method="GET" action={actionPath} className="mt-4 space-y-3">
          <input
            type="password"
            name="token"
            required
            placeholder="ADMIN_TOKEN"
            className="font-mono-tech w-full border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--phosphor)] focus:outline-none"
          />
          <button
            type="submit"
            className="font-mono-tech w-full border border-[var(--phosphor)] bg-[var(--phosphor)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--phosphor-ink)] transition hover:bg-[var(--phosphor-hover)]"
          >
            Unlock
          </button>
        </form>
      </div>
    </main>
  );
}
