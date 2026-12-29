/**
 * Human dose-unit words for the daily-dose control.
 * Prefers the dosage form (tablet -> tablet/tablets, capsule -> cap/caps) and
 * falls back to the stored unit label.
 */
export type DoseUnitWords = { one: string; many: string };

const WORDS: Record<string, DoseUnitWords> = {
  tablet: { one: "tablet", many: "tablets" },
  tab: { one: "tablet", many: "tablets" },
  capsule: { one: "cap", many: "caps" },
  cap: { one: "cap", many: "caps" },
  ml: { one: "ml", many: "ml" },
  g: { one: "g", many: "g" },
  sachet: { one: "sachet", many: "sachets" },
  vial: { one: "vial", many: "vials" },
  unit: { one: "unit", many: "units" },
};

export function doseUnitWords(unitLabel: string, dosageForm?: string | null): DoseUnitWords {
  const form = (dosageForm ?? "").toLowerCase().trim();
  if (form === "tablet" || form === "capsule") return WORDS[form];
  const unit = (unitLabel ?? "").toLowerCase().trim();
  if (WORDS[unit]) return WORDS[unit];
  if (WORDS[form]) return WORDS[form];
  const base = unit || "unit";
  return { one: base, many: base + "s" };
}

/** "tablet" for 0.5 and 1, "tablets" above 1. */
export function doseUnitFor(count: number, words: DoseUnitWords): string {
  return count > 1 ? words.many : words.one;
}
