// NPPA (National Pharmaceutical Pricing Authority) ceiling prices for scheduled
// formulations under DPCO 2013 / NLEM. Pure helpers: key building, price-unit
// classification, candidate selection, and the "above ceiling" comparison.

import { normalizeComposition } from "./normalizer";

export type NppaSourceRow = {
  sourceList: "nlem2022" | "nlem2015" | "nlem2011";
  listLabel: string;
  slNo: number;
  formulation: string;
  dosageAndStrength: string;
  compositionText: string;
  ceilingPrice: number;
  notificationSo: string;
  notificationDate: string; // ISO yyyy-mm-dd
  effectiveFrom: string;
  sourceUrl: string;
  revision: { previousPrice: number; previousSo: string; note: string } | null;
};

export type NppaPriceUnit =
  | "tablet"
  | "capsule"
  | "ml"
  | "g"
  | "vial"
  | "dose"
  | "pack"
  | "unit"
  | "other";

/** NPPA spellings that differ from the names used in the brand catalog. */
const NPPA_NAME_FIXES: [RegExp, string][] = [
  [/\b5[-\s]*amino\s*salicylic acid\b/gi, "mesalazine"],
  [/\b6[-\s]*mercaptopurine\b/gi, "mercaptopurine"],
  [/\bclomiphene\s*citrate\b/gi, "clomiphene"],
  [/\bdabigatran\b(?!\s+etexilate)/gi, "dabigatran etexilate"],
  [/\btazobactam\b/gi, "tazobactum"],
  [/\btenofovir\s+disproxil(\s+fumarate)?\b/gi, "tenofovir disoproxil"],
  [/\bmedroxy\s+progesterone(\s+acetate)?\b/gi, "medroxyprogesterone"],
  [/\bcytosine arabinoside\b/gi, "cytarabine"],
  [/\bsilver sulphadiazine\b/gi, "silver sulfadiazine"],
  [/\bsalicylic\s*acid\b/gi, "salicylic acid"],
  [/\bgonado\s+tropin\b/gi, "gonadotropin"],
  [/\bferrous salt\b/gi, "iron"],
  [/\banti[-\s]+tetanus\b/gi, "anti-tetanus"],
  [/\birinotecan hcl\s*trihydrate\b/gi, "irinotecan"],
];

export function fixNppaNames(text: string): string {
  let s = text;
  for (const [re, rep] of NPPA_NAME_FIXES) s = s.replace(re, rep);
  return s;
}

/** Canonical composition key (same format as medicines.composition_key) for an NPPA row. */
export function nppaCompositionKey(row: Pick<NppaSourceRow, "compositionText" | "dosageAndStrength">): string {
  const comp = fixNppaNames(row.compositionText);
  const dosage = fixNppaNames(row.dosageAndStrength)
    .replace(/\bD\s+ispersible/g, "Dispersible")
    .replace(/(\d)m\s+g\b/g, "$1mg");
  return normalizeComposition(comp, { packLabel: dosage }).compositionKey;
}

/** What one "unit" of the ceiling price buys, e.g. "1 Tablet" -> tablet, "1 ML" -> ml. */
export function classifyPriceUnit(dosageAndStrength: string, dosageForm: string): NppaPriceUnit {
  const s = dosageAndStrength.toLowerCase();
  // The unit column text is appended after the dosage text; look at the tail first.
  if (/\bsuppositor(y|ies)\b/.test(s)) return "unit";
  if (/\b(metered\s+dose|dose)\b/.test(s) && /inhal|spray|mdi|dpi/.test(s)) return "dose";
  if (/\bcaps?(ule|usle)s?\b/.test(s)) return "capsule";
  if (/\btablets?\b/.test(s)) return "tablet";
  if (/\bvials?\b/.test(s) && !/\b\d+(\.\d+)?\s*ml\)?\s*$/.test(s)) return "vial";
  if (/\b(pack|glass)\b/.test(s)) return "pack";
  if (/\bgm?\b|\bg\b/.test(s.split("|").pop() ?? s) && /\b\d*\s*gm?\b/.test(s)) {
    if (/\b\d*\s*g(m)?\b(\s+or\s+\d*\s*ml)?\s*$/.test(s)) return "g";
  }
  if (/\bml\b\s*(\))?\s*$/.test(s)) return "ml";
  if (/\bvials?\b/.test(s)) return "vial";
  if (dosageForm === "tablet") return "tablet";
  if (dosageForm === "capsule") return "capsule";
  return "other";
}

/** Map a catalog unit label (medicines.unit_label) to the NPPA price-unit family. */
export function catalogUnitFamily(unitLabel: string): NppaPriceUnit {
  const u = unitLabel.toLowerCase().trim();
  if (u === "tab" || u === "tablet") return "tablet";
  if (u === "cap" || u === "capsule") return "capsule";
  if (u === "ml") return "ml";
  if (u === "g" || u === "gm") return "g";
  if (u === "vial") return "vial";
  return "other";
}

export function unitsComparable(priceUnit: string, unitLabel: string): boolean {
  const fam = catalogUnitFamily(unitLabel);
  if (fam === "other") return false;
  if (priceUnit === fam) return true;
  // Creams/ointments priced per gram are sometimes sold by ml in the catalog and vice versa;
  // do not compare across those.
  return false;
}

export type NppaCandidate = {
  id?: number;
  sourceList: string;
  slNo: number;
  formulation: string;
  dosageAndStrength: string;
  ceilingPrice: number;
  priceUnit: string;
  notificationSo: string;
  notificationDate: string;
  sourceUrl: string;
};

const SOURCE_PRIORITY: Record<string, number> = { nlem2022: 3, nlem2015: 2, nlem2011: 1 };

export type NppaSelection =
  | { status: "none" }
  | { status: "ambiguous"; candidates: NppaCandidate[] }
  | { status: "ok"; row: NppaCandidate; alternates: NppaCandidate[] };

/**
 * Pick the ceiling price that applies to a catalog item.
 * - Later lists win across NLEM vintages (NLEM 2022 > 2015 > 2011).
 * - Rows whose price unit matches the catalog unit are preferred.
 * - If several rows still disagree on price by more than 1%, the result is ambiguous
 *   (e.g. pack-specific injection prices) and nothing is shown.
 */
export function selectNppaCeiling(candidates: NppaCandidate[], unitLabel: string, nameHint = ""): NppaSelection {
  if (candidates.length === 0) return { status: "none" };
  const top = Math.max(...candidates.map((c) => SOURCE_PRIORITY[c.sourceList] ?? 0));
  let pool = candidates.filter((c) => (SOURCE_PRIORITY[c.sourceList] ?? 0) === top);

  const comparable = pool.filter((c) => unitsComparable(c.priceUnit, unitLabel));
  if (comparable.length > 0) pool = comparable;
  else if (pool.every((c) => !unitsComparable(c.priceUnit, unitLabel))) {
    // Units can't be compared (e.g. per-pack IV fluids): still show the ceiling only if unambiguous.
  }

  const hint = nameHint.toLowerCase();
  if (pool.length > 1 && /chewable/.test(hint)) {
    const chew = pool.filter((c) => /chewable/i.test(c.dosageAndStrength));
    if (chew.length) pool = chew;
  } else if (pool.length > 1) {
    const plain = pool.filter((c) => !/chewable/i.test(c.dosageAndStrength));
    if (plain.length) pool = plain;
  }

  const prices = pool.map((c) => c.ceilingPrice);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (min > 0 && (max - min) / min > 0.01) return { status: "ambiguous", candidates: pool };
  const row = [...pool].sort((a, b) => b.ceilingPrice - a.ceilingPrice)[0];
  return { status: "ok", row, alternates: pool.filter((c) => c !== row) };
}

export type CeilingComparison = {
  comparable: boolean;
  aboveCeiling: boolean;
  ceilingWithGst: number;
};

/** GST on most formulations is 5% (reduced from 12% in Sept 2025). Ceiling prices exclude GST. */
export const GST_RATE = 0.05;

export function compareToCeiling(
  brandPricePerUnit: number,
  ceilingPrice: number,
  priceUnit: string,
  unitLabel: string
): CeilingComparison {
  const comparable = unitsComparable(priceUnit, unitLabel) && ceilingPrice > 0 && brandPricePerUnit > 0;
  const ceilingWithGst = Math.round(ceilingPrice * (1 + GST_RATE) * 10000) / 10000;
  // MRP includes GST, so only flag when the brand is above the ceiling plus GST (with 1% tolerance).
  const aboveCeiling = comparable && brandPricePerUnit > ceilingWithGst * 1.01;
  return { comparable, aboveCeiling, ceilingWithGst };
}

export function priceUnitLabel(priceUnit: string, unitLabel: string): string {
  switch (priceUnit) {
    case "tablet":
      return "tablet";
    case "capsule":
      return "capsule";
    case "ml":
      return "ml";
    case "g":
      return "g";
    case "vial":
      return "vial";
    case "dose":
      return "dose";
    case "pack":
      return "pack";
    default:
      return unitLabel || "unit";
  }
}

export function formatNppaDate(iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
