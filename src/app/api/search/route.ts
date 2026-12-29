import { NextRequest } from "next/server";
import { searchDrugs } from "@/lib/drugs";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const hits = await searchDrugs(q);
  return Response.json(hits);
}
