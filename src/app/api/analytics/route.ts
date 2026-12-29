import { NextRequest, NextResponse } from "next/server";
import { db, hasDatabase } from "@/lib/db";
import { pageViews } from "@/db/schema";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  classifyDevice,
  computeDailyVisitorHash,
  extractCountryFromHeaders,
  extractReferrerHost,
  getClientIp,
  isBotUserAgent,
  normalizePath,
} from "@/lib/analytics";

export async function POST(req: NextRequest) {
  // Respect Do Not Track
  if (req.headers.get("dnt") === "1") {
    return new NextResponse(null, { status: 204 });
  }

  const ua = req.headers.get("user-agent") ?? "";
  if (isBotUserAgent(ua)) {
    return new NextResponse(null, { status: 204 });
  }

  let body: { path?: unknown; referrer?: unknown };
  try {
    const text = await req.text();
    if (!text || text.length > 2048) return new NextResponse(null, { status: 204 });
    body = JSON.parse(text) as { path?: unknown; referrer?: unknown };
  } catch {
    return new NextResponse(null, { status: 204 });
  }

  const path = normalizePath(typeof body.path === "string" ? body.path : null);
  if (!path) {
    return new NextResponse(null, { status: 204 });
  }

  if (!hasDatabase) {
    return new NextResponse(null, { status: 204 });
  }

  const ip = getClientIp(req.headers);
  const visitorHash = computeDailyVisitorHash(ip, ua);

  const rl = checkRateLimit(`pv:${visitorHash}`, { limit: 120, windowMs: 60_000 });
  if (!rl.allowed) {
    return new NextResponse(null, { status: 204 });
  }

  const ownHost = req.headers.get("host");
  const referrerHost = extractReferrerHost(
    typeof body.referrer === "string" ? body.referrer : null,
    ownHost
  );
  const country = extractCountryFromHeaders(req.headers);
  const deviceClass = classifyDevice(ua);

  try {
    await db.insert(pageViews).values({
      path,
      referrerHost,
      country,
      deviceClass,
      visitorHash,
    });
  } catch {
    // Analytics must never break UX
  }

  return new NextResponse(null, { status: 204 });
}
