import { describe, expect, it } from "vitest";
import {
  buildPriceComparison,
  isUnverifiedPrice,
  median,
  monthlySaving,
  unitWord,
  type PriceCandidate,
  OUTLIER_FRACTION,
  pickChoiceCards,
  filterAndSortRows,
} from "@/lib/price-compare";

const brand = (
  id: string,
  pricePerUnit: number,
  unitLabel = "cap",
  name = id
): PriceCandidate => ({
  kind: "brand",
  id,
  name,
  manufacturer: "Maker",
  packLabel: "strip of 10 capsules",
  mrp: pricePerUnit * 10,
  unitLabel,
  pricePerUnit,
});

const jan = (id: string, pricePerUnit: number, unitLabel = "cap"): PriceCandidate => ({
  kind: "jan",
  id,
  name: "Omeprazole Capsules " + id,
  manufacturer: "PMBJP #" + id,
  packLabel: "10's",
  mrp: pricePerUnit * 10,
  unitLabel,
  pricePerUnit,
});

describe("median", () => {
  it("handles odd, even and empty lists", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
    expect(median([0, -1, NaN])).toBeNull();
  });
});

describe("unit filter", () => {
  const reference = { pricePerUnit: 2.4, unitLabel: "cap" };

  it("excludes candidates priced in a different unit (Omdarsh per ml in a capsule list)", () => {
    const result = buildPriceComparison({
      reference,
      candidates: [
        brand("omey", 0.28),
        brand("omdarsh", 0.667, "ml", "Omdarsh 20mg Capsule"),
        brand("ompic", 0.583),
        jan("207", 0.929),
      ],
      brandPricesForMedian: [2.4, 0.28, 0.583, 3.4, 3.5, 3.6],
    });
    expect(result.rows.map((r) => r.id)).toEqual(["omey", "ompic", "207"]);
    expect(result.excluded).toEqual([{ unitLabel: "ml", count: 1 }]);
    expect(result.excludedCount).toBe(1);
  });

  it("treats unit labels case-insensitively and ignores zero prices", () => {
    const result = buildPriceComparison({
      reference: { pricePerUnit: 2, unitLabel: "Tab" },
      candidates: [brand("a", 1, "tab"), brand("b", 1, "TAB"), brand("c", 0, "tab")],
      brandPricesForMedian: [2, 1, 1, 1, 1],
    });
    expect(result.rows.map((r) => r.id)).toEqual(["a", "b"]);
    expect(result.excludedCount).toBe(0);
  });

  it("groups several excluded units", () => {
    const result = buildPriceComparison({
      reference,
      candidates: [brand("x", 1, "ml"), brand("y", 1, "ml"), brand("z", 1, "g")],
      brandPricesForMedian: [2.4, 3, 3, 3, 3],
    });
    expect(result.rows).toHaveLength(0);
    expect(result.excluded).toEqual([
      { unitLabel: "ml", count: 2 },
      { unitLabel: "g", count: 1 },
    ]);
  });
});

describe("ranking and savings", () => {
  const reference = { pricePerUnit: 2.4, unitLabel: "cap" };

  it("merges Jan Aushadhi and brands, sorts by price, marks only the first as cheapest", () => {
    const result = buildPriceComparison({
      reference,
      candidates: [jan("207", 0.929), brand("ompic", 0.583), brand("kulgut", 0.667), brand("pricey", 3.1)],
      brandPricesForMedian: [2.4, 0.583, 0.667, 3.1, 3.4, 3.2],
    });
    expect(result.rows.map((r) => r.id)).toEqual(["ompic", "kulgut", "207"]);
    expect(result.rows.map((r) => r.cheapest)).toEqual([true, false, false]);
    expect(result.rows[2].href).toBe("/generic/207");
    expect(result.rows[0].href).toBe("/medicine/ompic");
    expect(result.notCheaperCount).toBe(1);
    expect(result.brandBeatsJan).toBe(true);
    expect(result.cheapestJan?.id).toBe("207");
  });

  it("computes percent cheaper and proportional bar widths", () => {
    const result = buildPriceComparison({
      reference,
      candidates: [brand("half", 1.2)],
      brandPricesForMedian: [2.4, 1.2, 2, 2, 2],
    });
    expect(result.rows[0].cheaperPct).toBe(50);
    expect(result.rows[0].barPct).toBeCloseTo(50, 5);
  });

  it("monthly saving uses 30 days and the daily dose", () => {
    expect(monthlySaving(2.4, 0.93, 1)).toBeCloseTo(44.1, 5);
    expect(monthlySaving(2.4, 0.93, 2)).toBeCloseTo(88.2, 5);
    expect(monthlySaving(1, 2, 1)).toBe(0);
  });

  it("does not claim a brand beats Jan Aushadhi when Jan Aushadhi is cheapest", () => {
    const result = buildPriceComparison({
      reference,
      candidates: [jan("207", 0.5), brand("b", 0.8)],
      brandPricesForMedian: [2.4, 0.8, 2, 2, 2],
    });
    expect(result.brandBeatsJan).toBe(false);
    expect(result.cheapest?.kind).toBe("jan");
  });
});

describe("outlier flag", () => {
  it("flags prices under 10% of the median", () => {
    expect(OUTLIER_FRACTION).toBe(0.1);
    expect(isUnverifiedPrice(0.28, 3.4, 100)).toBe(true);
    expect(isUnverifiedPrice(0.34, 3.4, 100)).toBe(false);
    expect(isUnverifiedPrice(0.33, 3.4, 100)).toBe(true);
    // 17% of the median was flagged under the old 25% rule, not any more.
    expect(isUnverifiedPrice(0.583, 3.4, 100)).toBe(false);
  });

  it("does not flag when the sample is small or the median is missing", () => {
    expect(isUnverifiedPrice(0.1, 3.4, 4)).toBe(false);
    expect(isUnverifiedPrice(0.1, null, 50)).toBe(false);
  });

  it("flags Omey-like outliers in the comparison but never Jan Aushadhi rows", () => {
    const result = buildPriceComparison({
      reference: { pricePerUnit: 2.4, unitLabel: "cap" },
      candidates: [brand("omey", 0.28), jan("207", 0.3), brand("ompic", 0.583)],
      brandPricesForMedian: [2.4, 3.4, 3.4, 3.4, 3.4, 0.28, 0.583],
    });
    const byId = Object.fromEntries(result.rows.map((r) => [r.id, r]));
    expect(byId.omey.unverified).toBe(true);
    expect(byId["207"].unverified).toBe(false);
    expect(byId.ompic.unverified).toBe(false);
    expect(result.flaggedCount).toBe(1);
    expect(result.cheapestVerified?.id).toBe("207");
  });

  it("reports the cheapest verified row after flagged ones", () => {
    const result = buildPriceComparison({
      reference: { pricePerUnit: 2.4, unitLabel: "cap" },
      candidates: [brand("omey", 0.28), brand("ok", 1.5)],
      brandPricesForMedian: [2.4, 3.4, 3.4, 3.4, 3.4, 1.5],
    });
    expect(result.cheapest?.id).toBe("omey");
    expect(result.cheapestVerified?.id).toBe("ok");
  });
});

describe("unitWord", () => {
  it("maps unit labels to readable words", () => {
    expect(unitWord("cap")).toBe("capsule");
    expect(unitWord("tab", true)).toBe("tablets");
    expect(unitWord("ml", true)).toBe("ml");
  });
});

describe("choice cards", () => {
  const reference = { pricePerUnit: 2.4, unitLabel: "cap" };
  const medianPrices = [2.4, 3.4, 3.4, 3.4, 3.4, 3.4];

  it("prefers the cheapest verified brand over a cheaper unverified one", () => {
    const result = buildPriceComparison({
      reference,
      candidates: [brand("omey", 0.28), brand("ompic", 0.583), jan("207", 0.929)],
      brandPricesForMedian: medianPrices,
    });
    const cards = pickChoiceCards(result.rows);
    expect(cards.brand?.id).toBe("ompic");
    expect(cards.brand?.unverified).toBe(false);
    expect(cards.jan?.id).toBe("207");
    expect(cards.brandCount).toBe(2);
  });

  it("falls back to an unverified brand only when no verified brand exists", () => {
    const result = buildPriceComparison({
      reference,
      candidates: [brand("omey", 0.28), brand("tiny", 0.3)],
      brandPricesForMedian: medianPrices,
    });
    const cards = pickChoiceCards(result.rows);
    expect(cards.brand?.id).toBe("omey");
    expect(cards.brand?.unverified).toBe(true);
    expect(cards.jan).toBeNull();
  });

  it("returns no brand card when nothing cheaper exists", () => {
    const cards = pickChoiceCards([]);
    expect(cards.brand).toBeNull();
    expect(cards.jan).toBeNull();
    expect(cards.brandCount).toBe(0);
  });
});

describe("drawer table filter and sort", () => {
  const rows = buildPriceComparison({
    reference: { pricePerUnit: 2.4, unitLabel: "cap" },
    candidates: [
      { ...brand("ompic", 0.583, "cap", "Ompic 20mg Capsule"), manufacturer: "PCI Pharmaceuticals" },
      { ...brand("kulgut", 0.667, "cap", "Kulgut Capsule"), manufacturer: "Novartis India Ltd" },
      jan("207", 0.929),
    ],
    brandPricesForMedian: [2.4, 3.4, 3.4, 3.4, 3.4],
  }).rows;

  it("filters by name or manufacturer, case-insensitively", () => {
    expect(filterAndSortRows(rows, "kulgut", "price", "asc").map((r) => r.id)).toEqual(["kulgut"]);
    expect(filterAndSortRows(rows, "novartis", "price", "asc").map((r) => r.id)).toEqual(["kulgut"]);
    expect(filterAndSortRows(rows, "jan aushadhi", "price", "asc").map((r) => r.id)).toEqual(["207"]);
    expect(filterAndSortRows(rows, "zzz", "price", "asc")).toHaveLength(0);
  });

  it("sorts by price, savings, name and manufacturer", () => {
    expect(filterAndSortRows(rows, "", "price", "asc").map((r) => r.id)).toEqual(["ompic", "kulgut", "207"]);
    expect(filterAndSortRows(rows, "", "price", "desc").map((r) => r.id)).toEqual(["207", "kulgut", "ompic"]);
    expect(filterAndSortRows(rows, "", "saving", "desc").map((r) => r.id)).toEqual(["ompic", "kulgut", "207"]);
    expect(filterAndSortRows(rows, "", "saving", "asc").map((r) => r.id)).toEqual(["207", "kulgut", "ompic"]);
    expect(filterAndSortRows(rows, "", "name", "asc").map((r) => r.id)).toEqual(["kulgut", "207", "ompic"]);
    expect(filterAndSortRows(rows, "", "manufacturer", "asc").map((r) => r.id)).toEqual(["kulgut", "ompic", "207"]);
  });

  it("does not mutate the input rows", () => {
    const before = rows.map((r) => r.id);
    filterAndSortRows(rows, "", "name", "desc");
    expect(rows.map((r) => r.id)).toEqual(before);
  });
});
