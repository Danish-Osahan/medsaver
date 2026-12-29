import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, hasDatabase } from "@/lib/db";
import { pageViews } from "@/db/schema";

export async function GET() {
  if (!hasDatabase) {
    return NextResponse.json({ medicinesCheckedThisWeek: 0 });
  }
  try {
    const rows = await db
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(pageViews)
      .where(
        sql`${pageViews.createdAt} >= now() - interval '7 days' AND (${pageViews.path} LIKE '/medicine/%' OR ${pageViews.path} LIKE '/generic/%' OR ${pageViews.path} LIKE '/drug/%')`
      );
    return NextResponse.json(
      { medicinesCheckedThisWeek: rows[0]?.count ?? 0 },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
    );
  } catch {
    return NextResponse.json({ medicinesCheckedThisWeek: 0 });
  }
}
