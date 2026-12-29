import Link from "next/link";
import { headers } from "next/headers";
import { desc } from "drizzle-orm";
import { db, hasDatabase } from "@/lib/db";
import { priceReports } from "@/db/schema";
import { verifyAdminToken } from "@/lib/admin-auth";
import { ISSUE_LABELS, type IssueType } from "@/lib/reports";
import AdminGate from "@/components/admin-gate";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const sp = await searchParams;
  const hdrs = await headers();
  const provided =
    sp.token ??
    hdrs.get("x-admin-token") ??
    hdrs.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    null;

  if (!verifyAdminToken(provided)) {
    return (
      <AdminGate
        title="Price Reports"
        actionPath="/admin/reports"
        hasTokenAttempt={Boolean(provided)}
      />
    );
  }

  const rows = hasDatabase
    ? await db.select().from(priceReports).orderBy(desc(priceReports.createdAt)).limit(100)
    : [];

  const tokenQuery = sp.token ? `?token=${encodeURIComponent(sp.token)}` : "";

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--phosphor)]">
            MedSaver Admin · Private
          </div>
          <h1 className="font-display mt-1 text-3xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)]">
            Price Reports ({rows.length})
          </h1>
        </div>
        <div className="font-mono-tech flex items-center gap-3 text-xs uppercase tracking-wider">
          <Link
            href={`/admin/stats${tokenQuery}`}
            className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[var(--ink-secondary)] transition hover:border-[var(--phosphor)] hover:text-[var(--phosphor)]"
          >
            Analytics →
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--ink-muted)]">
          No price reports submitted yet.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <table className="w-full text-left text-sm">
            <thead className="font-mono-tech border-b border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              <tr>
                <th className="px-4 py-3">When (IST)</th>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Issue</th>
                <th className="px-4 py-3">Correct MRP</th>
                <th className="px-4 py-3">Note / Contact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {rows.map((r) => {
                const href =
                  r.targetType === "generic"
                    ? `/generic/${r.medicineSlug}`
                    : `/medicine/${r.medicineSlug}`;
                const when = new Date(r.createdAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                });
                return (
                  <tr key={r.id} className="align-top hover:bg-[var(--bg-hover)]">
                    <td className="font-mono-tech whitespace-nowrap px-4 py-3 text-xs text-[var(--ink-muted)]">
                      {when}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={href}
                        className="font-display font-bold text-[var(--ink-primary)] hover:text-[var(--phosphor)]"
                      >
                        {r.medicineName}
                      </Link>
                      <div className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                        {r.targetType}: {r.medicineSlug}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono-tech inline-block border border-[var(--amber)]/50 bg-[var(--amber)]/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--amber)]">
                        {ISSUE_LABELS[r.issueType as IssueType] ?? r.issueType}
                      </span>
                    </td>
                    <td className="font-mono-tech whitespace-nowrap px-4 py-3 text-xs font-bold text-[var(--phosphor)]">
                      {r.reportedPrice !== null ? `₹${r.reportedPrice.toFixed(2)}` : "—"}
                    </td>
                    <td className="max-w-md px-4 py-3 text-xs text-[var(--ink-secondary)]">
                      {r.note ? <p className="whitespace-pre-wrap">{r.note}</p> : <span className="text-[var(--ink-muted)]">—</span>}
                      {r.email && (
                        <div className="font-mono-tech mt-1 text-[11px] text-[var(--ink-muted)]">
                          Email: {r.email}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
