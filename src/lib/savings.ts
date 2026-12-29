export type YearlySavingsInput = {
  brandPricePerUnit: number;
  genericPricePerUnit: number;
  unitsPerDay: number;
  daysPerYear?: number;
};

export type YearlySavingsResult = {
  unitsPerDay: number;
  daysPerYear: number;
  dailyBrand: number;
  dailyGeneric: number;
  dailySaved: number;
  monthlyBrand: number;
  monthlyGeneric: number;
  monthlySaved: number;
  yearlyBrand: number;
  yearlyGeneric: number;
  yearlySaved: number;
  savingsPct: number;
  /** Ratio of generic height to brand height (0.08..1) for 3D pill stack scaling */
  genericStackRatio: number;
};

export function clampUnitsPerDay(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0.25;
  return Math.max(0.25, Math.min(20, Math.round(raw * 4) / 4));
}

export function calculateYearlySavings(input: YearlySavingsInput): YearlySavingsResult {
  const brand = Math.max(0, Number.isFinite(input.brandPricePerUnit) ? input.brandPricePerUnit : 0);
  const genericRaw = Math.max(
    0,
    Number.isFinite(input.genericPricePerUnit) ? input.genericPricePerUnit : 0
  );
  const unitsPerDay = clampUnitsPerDay(input.unitsPerDay);
  const daysPerYear =
    Number.isFinite(input.daysPerYear) && (input.daysPerYear as number) > 0
      ? Math.round(input.daysPerYear as number)
      : 365;

  const dailyBrand = brand * unitsPerDay;
  const dailyGeneric = genericRaw * unitsPerDay;
  const dailySaved = Math.max(0, dailyBrand - dailyGeneric);

  const monthlyBrand = dailyBrand * 30;
  const monthlyGeneric = dailyGeneric * 30;
  const monthlySaved = Math.max(0, monthlyBrand - monthlyGeneric);

  const yearlyBrand = dailyBrand * daysPerYear;
  const yearlyGeneric = dailyGeneric * daysPerYear;
  const yearlySaved = Math.max(0, yearlyBrand - yearlyGeneric);

  const savingsPct =
    brand > 0 && genericRaw < brand ? Math.round(((brand - genericRaw) / brand) * 100) : 0;

  const genericStackRatio =
    brand > 0 ? Math.max(0.08, Math.min(1, genericRaw / brand)) : 1;

  return {
    unitsPerDay,
    daysPerYear,
    dailyBrand,
    dailyGeneric,
    dailySaved,
    monthlyBrand,
    monthlyGeneric,
    monthlySaved,
    yearlyBrand,
    yearlyGeneric,
    yearlySaved,
    savingsPct,
    genericStackRatio,
  };
}

export type PortfolioItemInput = {
  pricePerUnit: number;
  janPricePerUnit: number | null;
  unitsPerDay: number;
};

export type PortfolioSavingsResult = {
  monthlyBrand: number;
  monthlyGeneric: number;
  monthlySaved: number;
  yearlyBrand: number;
  yearlyGeneric: number;
  yearlySaved: number;
  savingsPct: number;
};

export function calculatePortfolioSavings(
  items: PortfolioItemInput[],
  daysPerYear = 365
): PortfolioSavingsResult {
  let dailyBrand = 0;
  let dailyGeneric = 0;

  for (const it of items) {
    const brand = Math.max(0, Number.isFinite(it.pricePerUnit) ? it.pricePerUnit : 0);
    const dose = clampUnitsPerDay(it.unitsPerDay);
    const effGeneric =
      it.janPricePerUnit != null &&
      Number.isFinite(it.janPricePerUnit) &&
      it.janPricePerUnit >= 0 &&
      it.janPricePerUnit < brand
        ? it.janPricePerUnit
        : brand;
    dailyBrand += brand * dose;
    dailyGeneric += effGeneric * dose;
  }

  const monthlyBrand = dailyBrand * 30;
  const monthlyGeneric = dailyGeneric * 30;
  const monthlySaved = Math.max(0, monthlyBrand - monthlyGeneric);

  const yearlyBrand = dailyBrand * daysPerYear;
  const yearlyGeneric = dailyGeneric * daysPerYear;
  const yearlySaved = Math.max(0, yearlyBrand - yearlyGeneric);

  const savingsPct =
    yearlyBrand > 0 ? Math.round((yearlySaved / yearlyBrand) * 100) : 0;

  return {
    monthlyBrand,
    monthlyGeneric,
    monthlySaved,
    yearlyBrand,
    yearlyGeneric,
    yearlySaved,
    savingsPct,
  };
}

export type ShareCardParams = {
  saved: number;
  pct: number;
  count: number;
  brandYearly: number;
  genericYearly: number;
};

/**
 * Strictly numeric sanitization so no personal data or arbitrary user text is embedded
 * in generated share images.
 */
export function parseShareCardParams(searchParams: URLSearchParams): ShareCardParams {
  const clampInt = (raw: string | null, min: number, max: number, fallback: number) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  };

  const saved = clampInt(searchParams.get("saved"), 0, 10_000_000, 4300);
  const pct = clampInt(searchParams.get("pct"), 0, 99, 59);
  const count = clampInt(searchParams.get("count"), 1, 20, 1);
  const brandYearly = clampInt(
    searchParams.get("brand"),
    saved,
    20_000_000,
    pct > 0 && pct < 100 ? Math.round(saved / (pct / 100)) : saved
  );
  const genericYearly = Math.max(0, brandYearly - saved);

  return { saved, pct, count, brandYearly, genericYearly };
}

export function formatInrWhole(n: number): string {
  return (
    "₹" +
    Math.max(0, Math.round(n)).toLocaleString("en-IN", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  );
}
