/**
 * Pure sizing logic for the 3D pill stacks in the yearly-savings panel.
 *
 * Stack heights represent yearly spend. The taller stack grows with the daily dose
 * (PILLS_PER_UNIT_PER_DAY pills per unit/day) and is capped at MAX_VISIBLE_PILLS.
 * Past the cap the stacks stop growing and each pill stands for more rupees, which
 * the label reports as "1 pill ≈ ₹X/yr".
 */

export const MAX_VISIBLE_PILLS = 20;
export const PILLS_PER_UNIT_PER_DAY = 6;

export type PillStackScale = {
  brandCount: number;
  genericCount: number;
  /** True when the taller stack hit the cap. */
  capped: boolean;
  /** Yearly rupees represented by one pill (0 when there is no cost). */
  rupeesPerPill: number;
};

export function computePillStacks(
  yearlyBrand: number,
  yearlyGeneric: number,
  unitsPerDay: number
): PillStackScale {
  const brand = Math.max(0, Number.isFinite(yearlyBrand) ? yearlyBrand : 0);
  const generic = Math.max(0, Number.isFinite(yearlyGeneric) ? yearlyGeneric : 0);
  const dose = Math.max(0, Number.isFinite(unitsPerDay) ? unitsPerDay : 0);
  const taller = Math.max(brand, generic);
  if (taller <= 0 || dose <= 0) {
    return { brandCount: 0, genericCount: 0, capped: false, rupeesPerPill: 0 };
  }

  const wanted = Math.max(1, Math.round(PILLS_PER_UNIT_PER_DAY * dose));
  const tallerCount = Math.min(MAX_VISIBLE_PILLS, wanted);
  const capped = wanted > MAX_VISIBLE_PILLS;

  const countFor = (cost: number) => {
    if (cost <= 0) return 0;
    if (cost >= taller) return tallerCount;
    return Math.max(1, Math.min(tallerCount, Math.round((tallerCount * cost) / taller)));
  };

  return {
    brandCount: countFor(brand),
    genericCount: countFor(generic),
    capped,
    rupeesPerPill: taller / tallerCount,
  };
}

/** "capsule" gets capsule-shaped pills; everything else gets the round scored tablet. */
export function pillShapeFor(dosageForm: string | null | undefined): "capsule" | "tablet" {
  return (dosageForm ?? "").toLowerCase().includes("capsule") ? "capsule" : "tablet";
}
