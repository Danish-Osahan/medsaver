// Pure helpers that build the content of price/saving detail popovers.
// Kept free of React so the wording and arithmetic can be unit-tested.

export type DetailTone = "brand" | "saving" | "default";

export type DetailRow = {
  label: string;
  value: string;
  tone?: DetailTone;
};

export type PriceDetailModel = {
  title: string;
  rows: DetailRow[];
  /** Extra one-line notes, e.g. "Ceiling prices exclude GST." */
  notes?: string[];
  how: string;
  source: string;
};

export const DAYS_PER_MONTH = 30;
export const DAYS_PER_YEAR = 365;

export const SOURCE_BRAND = "Indian Medicine Dataset (branded MRP listings)";
export const SOURCE_JAN = "PMBJP Jan Aushadhi official price list (PMBI)";
export const SOURCE_BOTH = "Branded MRPs: Indian Medicine Dataset · Jan Aushadhi: PMBJP price list (PMBI)";
export const SOURCE_NPPA = "NPPA ceiling-price orders (Gazette of India)";

export function inr2(n: number): string {
  return "₹" + n.toFixed(2);
}

export function inrWhole(n: number): string {
  return "₹" + Math.max(0, Math.round(n)).toLocaleString("en-IN");
}

export function doseLabel(dose: number): string {
  return Number.isInteger(dose) ? String(dose) : String(Math.round(dose * 100) / 100);
}

export function monthlyCost(pricePerUnit: number, unitsPerDay: number): number {
  return Math.max(0, pricePerUnit) * unitsPerDay * DAYS_PER_MONTH;
}

export function yearlyCost(pricePerUnit: number, unitsPerDay: number): number {
  return Math.max(0, pricePerUnit) * unitsPerDay * DAYS_PER_YEAR;
}

export function savingPct(reference: number, option: number): number {
  if (!(reference > 0) || !(option < reference)) return 0;
  return Math.round(((reference - option) / reference) * 100);
}

const HOW_COST = "Monthly cost = price per unit × dose per day × 30; yearly cost uses × 365.";

/** Detail for one listed price (a brand, a Jan Aushadhi product, or the reference itself). */
export function priceDetail(input: {
  title: string;
  kind: "brand" | "jan";
  pricePerUnit: number;
  unitLabel: string;
  packMrp?: number | null;
  packLabel?: string | null;
  unitsPerDay: number;
  /** Brand price this option is compared against. Omit for the reference itself. */
  referencePrice?: number | null;
  referenceName?: string;
  extraNotes?: string[];
}): PriceDetailModel {
  const unit = input.unitLabel || "unit";
  const rows: DetailRow[] = [
    {
      label: "Price per " + unit,
      value: inr2(input.pricePerUnit),
      tone: input.kind === "jan" ? "saving" : "brand",
    },
  ];
  if (input.packMrp != null && input.packMrp > 0) {
    rows.push({ label: "Pack MRP", value: inr2(input.packMrp) });
  }
  if (input.packLabel) {
    rows.push({ label: "Pack size", value: input.packLabel });
  }
  const dose = doseLabel(input.unitsPerDay);
  rows.push({
    label: "Monthly cost at " + dose + "/day",
    value: inrWhole(monthlyCost(input.pricePerUnit, input.unitsPerDay)),
  });
  rows.push({
    label: "Yearly cost at " + dose + "/day",
    value: inrWhole(yearlyCost(input.pricePerUnit, input.unitsPerDay)),
  });

  const ref = input.referencePrice;
  if (ref != null && ref > 0) {
    const diff = ref - input.pricePerUnit;
    const vs = input.referenceName ? " vs " + input.referenceName : " vs brand";
    if (diff > 1e-9) {
      rows.push({
        label: "Saving" + vs,
        value:
          inr2(diff) + "/" + unit + " · " + savingPct(ref, input.pricePerUnit) + "% lower",
        tone: "saving",
      });
      rows.push({
        label: "Saving per month",
        value: inrWhole(diff * input.unitsPerDay * DAYS_PER_MONTH),
        tone: "saving",
      });
    } else {
      rows.push({ label: "Saving" + vs, value: "Not lower" });
    }
  }

  const how =
    (input.packMrp != null && input.packMrp > 0
      ? "Price per " + unit + " = pack MRP ÷ units in the pack. "
      : "") +
    HOW_COST +
    (ref != null && ref > 0 ? " Saving = (brand price − this price) × dose × days." : "");

  return {
    title: input.title,
    rows,
    notes: input.extraNotes,
    how,
    source: input.kind === "jan" ? SOURCE_JAN : SOURCE_BRAND,
  };
}

/** Detail for a saving figure (monthly or yearly) between a brand and its Jan Aushadhi match. */
export function savingDetail(input: {
  title: string;
  brandName?: string;
  brandPricePerUnit: number;
  janPricePerUnit: number;
  unitLabel: string;
  unitsPerDay: number;
  janName?: string;
}): PriceDetailModel {
  const unit = input.unitLabel || "unit";
  const dose = doseLabel(input.unitsPerDay);
  const diff = Math.max(0, input.brandPricePerUnit - input.janPricePerUnit);
  const rows: DetailRow[] = [
    {
      label: (input.brandName ? input.brandName : "Brand") + " per " + unit,
      value: inr2(input.brandPricePerUnit),
      tone: "brand",
    },
    {
      label: (input.janName ? input.janName : "Jan Aushadhi") + " per " + unit,
      value: inr2(input.janPricePerUnit),
      tone: "saving",
    },
    { label: "Difference per " + unit, value: inr2(diff), tone: "saving" },
    {
      label: "Brand cost / month at " + dose + "/day",
      value: inrWhole(monthlyCost(input.brandPricePerUnit, input.unitsPerDay)),
      tone: "brand",
    },
    {
      label: "Jan Aushadhi cost / month",
      value: inrWhole(monthlyCost(input.janPricePerUnit, input.unitsPerDay)),
      tone: "saving",
    },
    {
      label: "Saved per month",
      value: inrWhole(diff * input.unitsPerDay * DAYS_PER_MONTH),
      tone: "saving",
    },
    {
      label: "Saved per year",
      value: inrWhole(diff * input.unitsPerDay * DAYS_PER_YEAR),
      tone: "saving",
    },
    {
      label: "Lower by",
      value: savingPct(input.brandPricePerUnit, input.janPricePerUnit) + "%",
      tone: "saving",
    },
  ];
  return {
    title: input.title,
    rows,
    how:
      "Saving = (brand price − Jan Aushadhi price) × " +
      dose +
      "/day × 30 days per month (× 365 per year).",
    source: SOURCE_BOTH,
  };
}

/** Detail for a calculator total across several medicines. */
export function portfolioDetail(input: {
  monthlyBrand: number;
  monthlyGeneric: number;
  monthlySaved: number;
  yearlyBrand: number;
  yearlyGeneric: number;
  yearlySaved: number;
  savingsPct: number;
  count: number;
}): PriceDetailModel {
  return {
    title: "Your total savings",
    rows: [
      { label: "Medicines counted", value: String(input.count) },
      { label: "Brands cost / month", value: inrWhole(input.monthlyBrand), tone: "brand" },
      { label: "Jan Aushadhi cost / month", value: inrWhole(input.monthlyGeneric), tone: "saving" },
      {
        label: "Saved / month",
        value: inrWhole(input.monthlySaved) + " · " + Math.round(input.savingsPct) + "% lower",
        tone: "saving",
      },
      { label: "Brands cost / year", value: inrWhole(input.yearlyBrand), tone: "brand" },
      { label: "Jan Aushadhi cost / year", value: inrWhole(input.yearlyGeneric), tone: "saving" },
      { label: "Saved / year", value: inrWhole(input.yearlySaved), tone: "saving" },
    ],
    how:
      "Each medicine: (brand price − Jan Aushadhi price) × its dose per day × 30. Medicines with no cheaper Jan Aushadhi match add ₹0.",
    source: SOURCE_BOTH,
  };
}

/** Detail for an NPPA ceiling price. */
export function nppaDetail(input: {
  ceilingPrice: number;
  ceilingWithGst: number;
  unit: string;
  formulation: string;
  dosageAndStrength: string;
  notificationSo: string;
  date: string;
  listedPrice?: number | null;
  listedUnit?: string;
  comparable: boolean;
}): PriceDetailModel {
  const rows: DetailRow[] = [
    { label: "Ceiling per " + input.unit + " (excl. GST)", value: inr2(input.ceilingPrice) },
    { label: "Ceiling incl. 5% GST", value: inr2(input.ceilingWithGst) },
    { label: "Formulation", value: input.formulation + " " + input.dosageAndStrength.replace(/\s+/g, " ") },
    { label: "Order", value: "S.O. " + input.notificationSo + " · " + input.date },
  ];
  if (input.comparable && input.listedPrice != null && input.listedPrice > 0) {
    const u = input.listedUnit || input.unit;
    rows.splice(2, 0, {
      label: "This listing per " + u,
      value: inr2(input.listedPrice),
      tone: "brand",
    });
    const over = input.listedPrice - input.ceilingWithGst;
    rows.splice(3, 0, {
      label: over > 0 ? "Above ceiling + GST" : "Below ceiling + GST",
      value: inr2(Math.abs(over)) + "/" + u,
    });
  }
  return {
    title: "Government ceiling price",
    rows,
    notes: [
      "NPPA ceiling prices are notified excluding GST. Retail MRP may add GST (5% for most medicines), so we compare against the ceiling plus 5%.",
    ],
    how: "The ceiling is the maximum price NPPA allows for this formulation. No company may sell it above the ceiling plus applicable GST.",
    source: SOURCE_NPPA,
  };
}
