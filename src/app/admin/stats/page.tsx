import Link from "next/link";
import { headers } from "next/headers";
import { sql } from "drizzle-orm";
import { db, hasDatabase } from "@/lib/db";
import { pageViews, priceReports } from "@/db/schema";
import { verifyAdminToken } from "@/lib/admin-auth";
import AdminGate from "@/components/admin-gate";

export const dynamic = "force-dynamic";

interface DailyPoint {
  day: string;
  views: number;
  uniques: number;
}

export default async function AdminStatsPage({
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
        title="Visitor Analytics"
        actionPath="/admin/stats"
        hasTokenAttempt={Boolean(provided)}
      />
    );
  }

  const tokenQuery = sp.token ? `?token=${encodeURIComponent(sp.token)}` : "";

  let totals = {
    allTimeViews: 0,
    views30d: 0,
    uniques30d: 0,
    views7d: 0,
    uniques7d: 0,
    medicinesChecked7d: 0,
    openReports: 0,
  };
  let daily: DailyPoint[] = [];
  let topPages: { path: string; views: number; uniques: number }[] = [];
  let topReferrers: { referrerHost: string; views: number }[] = [];
  let devices: { deviceClass: string; views: number }[] = [];
  let countries: { country: string; views: number }[] = [];

  if (hasDatabase) {
    const [
      summaryRows,
      reportCountRows,
      dailyRows,
      pageRows,
      refRows,
      devRows,
      countryRows,
    ] = await Promise.all([
      db.execute(sql`
        SELECT
          count(*)::int AS all_time_views,
          count(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS views_30d,
          count(DISTINCT visitor_hash) FILTER (WHERE created_at >= now() - interval '30 days')::int AS uniques_30d,
          count(*) FILTER (WHERE created_at >= now() - interval '7 days')::int AS views_7d,
          count(DISTINCT visitor_hash) FILTER (WHERE created_at >= now() - interval '7 days')::int AS uniques_7d,
          count(*) FILTER (
            WHERE created_at >= now() - interval '7 days'
              AND (path LIKE '/medicine/%' OR path LIKE '/generic/%' OR path LIKE '/drug/%')
          )::int AS medicines_7d
        FROM ${pageViews}
      `),
      db.select({ count: sql<number>`count(*)::int` }).from(priceReports),
      db.execute(sql`
        WITH days AS (
          SELECT generate_series(
            (now() AT TIME ZONE 'UTC')::date - interval '29 days',
            (now() AT TIME ZONE 'UTC')::date,
            interval '1 day'
          )::date AS d
        )
        SELECT
          to_char(days.d, 'YYYY-MM-DD') AS day,
          coalesce(count(pv.id), 0)::int AS views,
          coalesce(count(DISTINCT pv.visitor_hash), 0)::int AS uniques
        FROM days
        LEFT JOIN ${pageViews} pv
          ON (pv.created_at AT TIME ZONE 'UTC')::date = days.d
        GROUP BY days.d
        ORDER BY days.d ASC
      `),
      db.execute(sql`
        SELECT path, count(*)::int AS views, count(DISTINCT visitor_hash)::int AS uniques
        FROM ${pageViews}
        WHERE created_at >= now() - interval '30 days'
        GROUP BY path
        ORDER BY views DESC
        LIMIT 12
      `),
      db.execute(sql`
        SELECT coalesce(referrer_host, 'Direct / None') AS referrer_host, count(*)::int AS views
        FROM ${pageViews}
        WHERE created_at >= now() - interval '30 days'
        GROUP BY referrer_host
        ORDER BY views DESC
        LIMIT 10
      `),
      db.execute(sql`
        SELECT device_class, count(*)::int AS views
        FROM ${pageViews}
        WHERE created_at >= now() - interval '30 days'
        GROUP BY device_class
        ORDER BY views DESC
      `),
      db.execute(sql`
        SELECT coalesce(country, 'Unknown') AS country, count(*)::int AS views
        FROM ${pageViews}
        WHERE created_at >= now() - interval '30 days'
        GROUP BY country
        ORDER BY views DESC
        LIMIT 10
      `),
    ]);

    const s = summaryRows[0] as Record<string, number> | undefined;
    if (s) {
      totals = {
        allTimeViews: Number(s.all_time_views ?? 0),
        views30d: Number(s.views_30d ?? 0),
        uniques30d: Number(s.uniques_30d ?? 0),
        views7d: Number(s.views_7d ?? 0),
        uniques7d: Number(s.uniques_7d ?? 0),
        medicinesChecked7d: Number(s.medicines_7d ?? 0),
        openReports: reportCountRows[0]?.count ?? 0,
      };
    }

    daily = (dailyRows as unknown as { day: string; views: number; uniques: number }[]).map((r) => ({
      day: String(r.day),
      views: Number(r.views ?? 0),
      uniques: Number(r.uniques ?? 0),
    }));

    topPages = (pageRows as unknown as { path: string; views: number; uniques: number }[]).map((r) => ({
      path: String(r.path),
      views: Number(r.views ?? 0),
      uniques: Number(r.uniques ?? 0),
    }));

    topReferrers = (refRows as unknown as { referrer_host: string; views: number }[]).map((r) => ({
      referrerHost: String(r.referrer_host),
      views: Number(r.views ?? 0),
    }));

    devices = (devRows as unknown as { device_class: string; views: number }[]).map((r) => ({
      deviceClass: String(r.device_class),
      views: Number(r.views ?? 0),
    }));

    countries = (countryRows as unknown as { country: string; views: number }[]).map((r) => ({
      country: String(r.country),
      views: Number(r.views ?? 0),
    }));
  }

  const maxDaily = Math.max(1, ...daily.map((d) => Math.max(d.views, d.uniques)));
  const totalDeviceViews = Math.max(1, devices.reduce((acc, d) => acc + d.views, 0));

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[var(--phosphor)]">
            MedSaver Admin · Cookie-Free Self-Hosted Analytics
          </div>
          <h1 className="font-display mt-1 text-3xl font-extrabold uppercase tracking-tight text-[var(--ink-primary)]">
            Visitor Stats
          </h1>
        </div>
        <div className="font-mono-tech flex items-center gap-3 text-xs uppercase tracking-wider">
          <Link
            href={`/admin/reports${tokenQuery}`}
            className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-[var(--ink-secondary)] transition hover:border-[var(--phosphor)] hover:text-[var(--phosphor)]"
          >
            Price Reports ({totals.openReports}) →
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Unique Visitors (30d)", value: totals.uniques30d, sub: `${totals.uniques7d} in last 7d` },
          { label: "Page Views (30d)", value: totals.views30d, sub: `${totals.allTimeViews} all time` },
          { label: "Medicines Checked (7d)", value: totals.medicinesChecked7d, sub: `${totals.views7d} total views 7d` },
          { label: "Price Reports", value: totals.openReports, sub: "Community flags" },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="reticle-box border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
          >
            <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              {kpi.label}
            </div>
            <div className="font-mono-tech mt-2 text-3xl font-bold tabular-nums text-[var(--phosphor)]">
              {kpi.value.toLocaleString("en-IN")}
            </div>
            <div className="font-mono-tech mt-1 text-[11px] text-[var(--ink-secondary)]">
              {kpi.sub}
            </div>
          </div>
        ))}
      </section>

      {/* 30-Day SVG Chart */}
      <section className="mt-8 border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
              Unique Visitors &amp; Views · Last 30 Days (UTC)
            </div>
          </div>
          <div className="font-mono-tech flex items-center gap-4 text-[11px] text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 bg-[var(--phosphor)]" />
              Unique Visitors
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 bg-[var(--phosphor)]/30" />
              Page Views
            </span>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox="0 0 900 220"
            className="h-52 w-full min-w-[600px]"
            role="img"
            aria-label="Daily unique visitors and page views over the last 30 days"
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = 185 - t * 155;
              const val = Math.round(maxDaily * t);
              return (
                <g key={t}>
                  <line
                    x1={38}
                    x2={890}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.12}
                    strokeDasharray="3 3"
                  />
                  <text
                    x={32}
                    y={y + 4}
                    textAnchor="end"
                    fontSize={10}
                    fill="currentColor"
                    opacity={0.5}
                    className="font-mono-tech"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {daily.map((d, i) => {
              const barSlot = (890 - 44) / Math.max(1, daily.length);
              const x = 44 + i * barSlot;
              const w = Math.max(8, barSlot - 6);
              const vH = (d.views / maxDaily) * 155;
              const uH = (d.uniques / maxDaily) * 155;
              return (
                <g key={d.day}>
                  <rect
                    x={x}
                    y={185 - vH}
                    width={w}
                    height={Math.max(1, vH)}
                    fill="var(--phosphor)"
                    fillOpacity={0.28}
                  >
                    <title>{`${d.day}: ${d.uniques} unique, ${d.views} views`}</title>
                  </rect>
                  <rect
                    x={x + 2}
                    y={185 - uH}
                    width={Math.max(4, w - 4)}
                    height={Math.max(d.uniques > 0 ? 2 : 0, uH)}
                    fill="var(--phosphor)"
                  >
                    <title>{`${d.day}: ${d.uniques} unique, ${d.views} views`}</title>
                  </rect>
                  {(i % 5 === 0 || i === daily.length - 1) && (
                    <text
                      x={x + w / 2}
                      y={205}
                      textAnchor="middle"
                      fontSize={10}
                      fill="currentColor"
                      opacity={0.55}
                      className="font-mono-tech"
                    >
                      {d.day.slice(5)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Tables Grid */}
      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top Pages */}
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <h2 className="font-mono-tech border-b border-[var(--border-hairline)] pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
            Top Pages (30d)
          </h2>
          {topPages.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--ink-muted)]">No page views yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[var(--border-hairline)]">
              {topPages.map((p) => (
                <li key={p.path} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <Link
                    href={p.path}
                    className="font-mono-tech truncate text-[var(--ink-primary)] hover:text-[var(--phosphor)]"
                  >
                    {p.path}
                  </Link>
                  <span className="font-mono-tech shrink-0 tabular-nums text-[var(--ink-secondary)]">
                    <strong className="text-[var(--phosphor)]">{p.views}</strong> ({p.uniques} uniq)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Top Referrers */}
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <h2 className="font-mono-tech border-b border-[var(--border-hairline)] pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
            Top Referrers (30d)
          </h2>
          {topReferrers.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--ink-muted)]">No referrer data yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[var(--border-hairline)]">
              {topReferrers.map((r) => (
                <li key={r.referrerHost} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <span className="font-mono-tech truncate text-[var(--ink-primary)]">{r.referrerHost}</span>
                  <span className="font-mono-tech font-bold tabular-nums text-[var(--phosphor)]">{r.views}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Device Split */}
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <h2 className="font-mono-tech border-b border-[var(--border-hairline)] pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
            Device Split (30d)
          </h2>
          {devices.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--ink-muted)]">No device data yet.</p>
          ) : (
            <div className="mt-3 space-y-3">
              {devices.map((d) => {
                const pct = Math.round((d.views / totalDeviceViews) * 100);
                return (
                  <div key={d.deviceClass}>
                    <div className="font-mono-tech flex justify-between text-xs uppercase">
                      <span className="text-[var(--ink-primary)]">{d.deviceClass}</span>
                      <span className="tabular-nums text-[var(--ink-secondary)]">
                        {d.views} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full bg-[var(--bg-panel)]">
                      <div className="h-full bg-[var(--phosphor)]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Countries */}
        <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
          <h2 className="font-mono-tech border-b border-[var(--border-hairline)] pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-secondary)]">
            Countries (30d)
          </h2>
          {countries.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--ink-muted)]">No geo data yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[var(--border-hairline)]">
              {countries.map((c) => (
                <li key={c.country} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <span className="font-mono-tech text-[var(--ink-primary)]">{c.country}</span>
                  <span className="font-mono-tech font-bold tabular-nums text-[var(--phosphor)]">{c.views}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
