import { describe, expect, it } from "vitest";
import { computePillStacks, MAX_VISIBLE_PILLS, pillShapeFor } from "./pill-stack-scale";

describe("computePillStacks", () => {
  it("grows the stacks with the daily dose", () => {
    const half = computePillStacks(438, 170, 0.5);
    const one = computePillStacks(876, 339, 1);
    const three = computePillStacks(2628, 1017, 3);
    expect(half.brandCount).toBeLessThan(one.brandCount);
    expect(one.brandCount).toBeLessThan(three.brandCount);
    expect(one.brandCount).toBe(6);
  });

  it("keeps the generic stack proportional to cost and shorter than the brand", () => {
    const s = computePillStacks(2628, 1017, 3);
    expect(s.genericCount).toBeLessThan(s.brandCount);
    expect(Math.abs(s.genericCount / s.brandCount - 1017 / 2628)).toBeLessThan(0.08);
  });

  it("caps the taller stack and reports rupees per pill", () => {
    const s = computePillStacks(17520, 6780, 20);
    expect(s.brandCount).toBe(MAX_VISIBLE_PILLS);
    expect(s.capped).toBe(true);
    expect(s.rupeesPerPill).toBeCloseTo(17520 / MAX_VISIBLE_PILLS, 5);
    expect(computePillStacks(2628, 1017, 3).capped).toBe(false);
  });

  it("handles zero cost", () => {
    expect(computePillStacks(0, 0, 1)).toEqual({ brandCount: 0, genericCount: 0, capped: false, rupeesPerPill: 0 });
  });

  it("picks the pill shape from the dosage form", () => {
    expect(pillShapeFor("capsule")).toBe("capsule");
    expect(pillShapeFor("Tablet")).toBe("tablet");
    expect(pillShapeFor(undefined)).toBe("tablet");
  });
});
