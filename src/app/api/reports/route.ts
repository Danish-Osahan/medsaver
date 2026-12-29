import { NextRequest, NextResponse } from "next/server";
import { db, hasDatabase } from "@/lib/db";
import { priceReports } from "@/db/schema";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/analytics";
import { hashIpForRateLimit, validatePriceReport } from "@/lib/reports";

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = validatePriceReport(body);
  if (!parsed.ok) {
    // Silently succeed on honeypot hits so bots don't retry
    if (parsed.isHoneypot) {
      return NextResponse.json({ ok: true }, { status: 200 });
    }
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const ip = getClientIp(req.headers);
  const ipHash = hashIpForRateLimit(ip);

  const rl = checkRateLimit(`report:${ipHash}`, { limit: 5, windowMs: 15 * 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many reports submitted recently. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  if (!hasDatabase) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  try {
    const [inserted] = await db
      .insert(priceReports)
      .values({
        targetType: parsed.data.targetType,
        medicineSlug: parsed.data.medicineSlug,
        medicineName: parsed.data.medicineName,
        issueType: parsed.data.issueType,
        reportedPrice: parsed.data.reportedPrice,
        note: parsed.data.note,
        email: parsed.data.email,
        ipHash,
      })
      .returning({ id: priceReports.id });

    return NextResponse.json({ ok: true, id: inserted?.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save report right now." }, { status: 500 });
  }
}
