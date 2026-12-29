import { and, asc, eq, gt } from "drizzle-orm";
import { db, hasDatabase } from "@/lib/db";
import { janAushadhiProducts, medicines as medicinesTable } from "@/db/schema";
import {
  buildPriceComparison,
  normalizeUnit,
  type PriceCandidate,
  type PriceComparison,
} from "@/lib/price-compare";

export type LoadedComparison = PriceComparison & {
  /** Jan Aushadhi products with the same composition and unit that are not cheaper than the reference. */
  janNotCheaper: { code: string; product: string; pricePerUnit: number; unitLabel: string }[];
};

/**
 * Load every same-composition listing (brands + Jan Aushadhi) and build the ranked
 * "Same medicine, lower price" comparison against the reference.
 */
export async function loadPriceComparison(input: {
  compositionKey: string;
  reference: { pricePerUnit: number; unitLabel: string };
  excludeMedicineId?: number;
  excludeJanCode?: string;
}): Promise<LoadedComparison | null> {
  if (!hasDatabase || !input.compositionKey) return null;

  const [brandRows, janRows] = await Promise.all([
    db
      .select({
        id: medicinesTable.id,
        slug: medicinesTable.slug,
        name: medicinesTable.name,
        manufacturer: medicinesTable.manufacturer,
        packSizeLabel: medicinesTable.packSizeLabel,
        mrp: medicinesTable.mrp,
        unitLabel: medicinesTable.unitLabel,
        pricePerUnit: medicinesTable.pricePerUnit,
      })
      .from(medicinesTable)
      .where(
        and(
          eq(medicinesTable.compositionKey, input.compositionKey),
          gt(medicinesTable.pricePerUnit, 0)
        )
      )
      .orderBy(asc(medicinesTable.pricePerUnit)),
    db
      .select({
        code: janAushadhiProducts.code,
        product: janAushadhiProducts.product,
        unit: janAushadhiProducts.unit,
        mrp: janAushadhiProducts.mrp,
        unitLabel: janAushadhiProducts.unitLabel,
        pricePerUnit: janAushadhiProducts.pricePerUnit,
      })
      .from(janAushadhiProducts)
      .where(
        and(
          eq(janAushadhiProducts.compositionKey, input.compositionKey),
          gt(janAushadhiProducts.mrp, 0)
        )
      )
      .orderBy(asc(janAushadhiProducts.pricePerUnit)),
  ]);

  const refUnit = normalizeUnit(input.reference.unitLabel);
  const brandPricesForMedian = brandRows
    .filter((b) => normalizeUnit(b.unitLabel) === refUnit)
    .map((b) => b.pricePerUnit);

  const candidates: PriceCandidate[] = [
    ...brandRows
      .filter((b) => b.id !== input.excludeMedicineId)
      .map((b) => ({
        kind: "brand" as const,
        id: b.slug,
        name: b.name,
        manufacturer: b.manufacturer,
        packLabel: b.packSizeLabel,
        mrp: b.mrp,
        unitLabel: b.unitLabel,
        pricePerUnit: b.pricePerUnit,
      })),
    ...janRows
      .filter((j) => j.code !== input.excludeJanCode)
      .map((j) => ({
        kind: "jan" as const,
        id: j.code,
        name: j.product,
        manufacturer: "PMBJP #" + j.code,
        packLabel: j.unit,
        mrp: j.mrp,
        unitLabel: j.unitLabel || "tab",
        pricePerUnit: j.pricePerUnit,
      })),
  ];

  const comparison = buildPriceComparison({
    reference: input.reference,
    candidates,
    brandPricesForMedian,
  });

  const janNotCheaper = janRows
    .filter(
      (j) =>
        j.code !== input.excludeJanCode &&
        normalizeUnit(j.unitLabel || "tab") === refUnit &&
        j.pricePerUnit >= input.reference.pricePerUnit - 1e-9
    )
    .map((j) => ({
      code: j.code,
      product: j.product,
      pricePerUnit: j.pricePerUnit,
      unitLabel: j.unitLabel || "tab",
    }));

  return { ...comparison, janNotCheaper };
}
