import { NextRequest } from "next/server";
import { getMedicine } from "@/lib/drugs";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const med = await getMedicine(slug);
  if (!med) return Response.json({ error: "Not found" }, { status: 404 });

  const bestJan = med.janMatches[0] ?? null;
  return Response.json({
    slug: med.slug,
    href: `/medicine/${med.slug}`,
    label: med.name,
    sub: `${med.saltComposition} · ${med.manufacturer}`,
    pricePerUnit: med.pricePerUnit,
    unitLabel: med.unitLabel,
    janPricePerUnit: bestJan ? bestJan.pricePerUnit : null,
    janProduct: bestJan ? bestJan.product : null,
    savingsPct: bestJan ? bestJan.savingsPct : null,
    isNti: med.isNti,
    ntiMolecules: med.ntiMolecules,
    saltComposition: med.saltComposition,
    packSizeLabel: med.packSizeLabel,
    mrp: med.mrp,
  });
}
