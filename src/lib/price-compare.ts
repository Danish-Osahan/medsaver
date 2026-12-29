// Pure logic for the "Same medicine, lower price" list on medicine and generic pages.
// Keeps per-unit comparisons honest: only rows priced in the same unit as the
// reference medicine are compared, and implausibly cheap brand prices are flagged
// (never deleted) so the UI can show a "price unverified" hint.

export type PriceKind = "brand" | "jan";

export type PriceCandidate = {
  kind: PriceKind;
  /** slug for brands, PMBJP code for Jan Aushadhi products */
  id: string;
  name: string;
  manufacturer: string;
  packLabel: string;
  mrp: number;
  unitLabel: string;
  pricePerUnit: number;
};

export type PriceRow = PriceCandidate & {
  href: string;
  /** Rupees saved per month versus the reference at the given dose. */
  monthlySaving: number;
  /** Whole-percent cheaper than the reference. */
  cheaperPct: number;
  /** Bar width as a share of the reference price (0..100). */
  barPct: number;
  /** Brand price is under OUTLIER_FRACTION of the same-composition median. */
  unverified: boolean;
  cheapest: boolean;
};

export type ExcludedUnit = { unitLabel: string; count: number };

export type PriceComparison = {
  rows: PriceRow[];
  /** Candidates dropped because their unit label differs from the reference. */
  excluded: ExcludedUnit[];
  excludedCount: number;
  /** Same-unit candidates that are not cheaper than the reference (not listed). */
  notCheaperCount: number;
  medianBrandPrice: number | null;
  flaggedCount: number;
  cheapest: PriceRow | null;
  /** Cheapest listed row whose price is not flagged as unverified. */
  cheapestVerified: PriceRow | null;
  cheapestJan: PriceRow | null;
  /** A listed brand is cheaper than the cheapest listed Jan Aushadhi product. */
  brandBeatsJan: boolean;
};

export const OUTLIER_FRACTION = 0.1;
export const OUTLIER_MIN_SAMPLE = 5;
export const DAYS_PER_MONTH = 30;

export function normalizeUnit(label: string | null | undefined): string {
  return (label ?? "").trim().toLowerCase();
}

export function median(values: number[]): number | null {
  const v = values.filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 === 1 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

export function isUnverifiedPrice(
  price: number,
  medianPrice: number | null,
  sampleSize: number
): boolean {
  if (medianPrice == null || sampleSize < OUTLIER_MIN_SAMPLE) return false;
  if (!Number.isFinite(price) || price <= 0) return false;
  return price < medianPrice * OUTLIER_FRACTION;
}

export function monthlySaving(
  referencePrice: number,
  optionPrice: number,
  unitsPerDay: number
): number {
  const dose = Number.isFinite(unitsPerDay) && unitsPerDay > 0 ? unitsPerDay : 1;
  return Math.max(0, (referencePrice - optionPrice) * dose * DAYS_PER_MONTH);
}

const UNIT_WORDS: Record<string, [string, string]> = {
  tab: ["tablet", "tablets"],
  cap: ["capsule", "capsules"],
  ml: ["ml", "ml"],
  g: ["g", "g"],
  vial: ["vial", "vials"],
  sachet: ["sachet", "sachets"],
  unit: ["unit", "units"],
};

export function unitWord(label: string, plural = false): string {
  const key = normalizeUnit(label);
  const pair = UNIT_WORDS[key];
  if (pair) return plural ? pair[1] : pair[0];
  return key || "unit";
}

export function candidateHref(c: Pick<PriceCandidate, "kind" | "id">): string {
  return c.kind === "jan"
    ? "/generic/" + encodeURIComponent(c.id)
    : "/medicine/" + encodeURIComponent(c.id);
}

export function buildPriceComparison(input: {
  reference: { pricePerUnit: number; unitLabel: string };
  candidates: PriceCandidate[];
  /** Prices of every brand with the same composition and the same unit, including the reference. */
  brandPricesForMedian: number[];
  unitsPerDay?: number;
}): PriceComparison {
  const refUnit = normalizeUnit(input.reference.unitLabel);
  const refPrice = input.reference.pricePerUnit;
  const dose = input.unitsPerDay ?? 1;

  const excludedMap = new Map<string, number>();
  const sameUnit: PriceCandidate[] = [];
  for (const c of input.candidates) {
    if (!(c.pricePerUnit > 0)) continue;
    if (normalizeUnit(c.unitLabel) !== refUnit) {
      const key = normalizeUnit(c.unitLabel) || "unknown";
      excludedMap.set(key, (excludedMap.get(key) ?? 0) + 1);
      continue;
    }
    sameUnit.push(c);
  }

  const medianBrandPrice = median(input.brandPricesForMedian);
  const sampleSize = input.brandPricesForMedian.filter((n) => n > 0).length;

  const cheaper = sameUnit
    .filter((c) => c.pricePerUnit < refPrice - 1e-9)
    .sort((a, b) => a.pricePerUnit - b.pricePerUnit || a.name.localeCompare(b.name));

  const rows: PriceRow[] = cheaper.map((c, i) => ({
    ...c,
    href: candidateHref(c),
    monthlySaving: monthlySaving(refPrice, c.pricePerUnit, dose),
    cheaperPct: refPrice > 0 ? Math.round(((refPrice - c.pricePerUnit) / refPrice) * 100) : 0,
    barPct: refPrice > 0 ? Math.max(3, Math.min(100, (c.pricePerUnit / refPrice) * 100)) : 100,
    unverified:
      c.kind === "brand" && isUnverifiedPrice(c.pricePerUnit, medianBrandPrice, sampleSize),
    cheapest: i === 0,
  }));

  const excluded = [...excludedMap.entries()]
    .map(([unitLabel, count]) => ({ unitLabel, count }))
    .sort((a, b) => b.count - a.count);
  const cheapestJan = rows.find((r) => r.kind === "jan") ?? null;
  const cheapestBrand = rows.find((r) => r.kind === "brand") ?? null;

  return {
    rows,
    excluded,
    excludedCount: excluded.reduce((s, e) => s + e.count, 0),
    notCheaperCount: sameUnit.length - cheaper.length,
    medianBrandPrice,
    flaggedCount: rows.filter((r) => r.unverified).length,
    cheapest: rows[0] ?? null,
    cheapestVerified: rows.find((r) => !r.unverified) ?? null,
    cheapestJan,
    brandBeatsJan: Boolean(
      cheapestJan && cheapestBrand && cheapestBrand.pricePerUnit < cheapestJan.pricePerUnit - 1e-9
    ),
  };
}

export type ChoiceCards = {
  /** Cheapest Jan Aushadhi option that is cheaper than the reference. */
  jan: PriceRow | null;
  /** Cheapest verified brand; falls back to the cheapest unverified brand only if no verified one exists. */
  brand: PriceRow | null;
  brandCount: number;
  janCount: number;
};

export function pickChoiceCards(rows: PriceRow[]): ChoiceCards {
  const brands = rows.filter((r) => r.kind === "brand");
  const jans = rows.filter((r) => r.kind === "jan");
  return {
    jan: jans[0] ?? null,
    brand: brands.find((r) => !r.unverified) ?? brands[0] ?? null,
    brandCount: brands.length,
    janCount: jans.length,
  };
}

export type SortKey = "name" | "manufacturer" | "price" | "saving";
export type SortDir = "asc" | "desc";

export function filterAndSortRows(
  rows: PriceRow[],
  query: string,
  key: SortKey,
  dir: SortDir
): PriceRow[] {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.manufacturer.toLowerCase().includes(q) ||
          (r.kind === "jan" && "jan aushadhi".includes(q))
      )
    : rows.slice();
  const sign = dir === "asc" ? 1 : -1;
  filtered.sort((a, b) => {
    let c = 0;
    if (key === "name") c = a.name.localeCompare(b.name);
    else if (key === "manufacturer") c = a.manufacturer.localeCompare(b.manufacturer);
    else if (key === "saving") c = b.pricePerUnit - a.pricePerUnit;
    else c = a.pricePerUnit - b.pricePerUnit;
    if (c === 0) c = a.pricePerUnit - b.pricePerUnit || a.name.localeCompare(b.name);
    return c * sign;
  });
  return filtered;
}
