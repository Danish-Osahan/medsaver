import { NextRequest } from "next/server";
import { runIngest } from "@/ingest/pipeline";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  // Fail closed: if CRON_SECRET is not configured, refuse all requests.
  if (!secret) {
    return Response.json(
      { status: "error", error: "CRON_SECRET is not configured" },
      { status: 503 }
    );
  }

  // Header-only authentication (Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`).
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    // Cron refreshes PMBJP + curated drugs within serverless timeout; full 246k seed runs via CLI.
    const summary = await runIngest({ includeWideCatalog: false });
    return Response.json(summary);
  } catch (e) {
    return Response.json({ status: "error", error: String(e) }, { status: 500 });
  }
}
