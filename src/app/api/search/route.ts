import { NextRequest } from "next/server";
import { searchDrugs } from "@/lib/drugs";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MAX_QUERY_LENGTH = 80;

export async function GET(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";

  const rl = checkRateLimit(ip, { limit: 60, windowMs: 60_000 });
  if (!rl.allowed) {
    return Response.json(
      { error: "Too many search requests. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSec) },
      }
    );
  }

  const raw = req.nextUrl.searchParams.get("q") ?? "";
  if (raw.length > MAX_QUERY_LENGTH) {
    return Response.json(
      { error: `Query too long (max ${MAX_QUERY_LENGTH} characters)` },
      { status: 400 }
    );
  }

  const hits = await searchDrugs(raw);
  return Response.json(hits, {
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
