import { NextRequest } from "next/server";
import { runIngest } from "@/ingest/pipeline";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  // Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` when CRON_SECRET is set.
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  const q = req.nextUrl.searchParams.get("secret");
  if (secret && auth !== `Bearer ${secret}` && q !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    const summary = await runIngest();
    return Response.json(summary);
  } catch (e) {
    return Response.json({ status: "error", error: String(e) }, { status: 500 });
  }
}
