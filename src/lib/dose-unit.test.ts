import { describe, expect, it } from "vitest";
import { doseUnitFor, doseUnitWords } from "./dose-unit";

describe("doseUnitWords", () => {
  it("uses tablets for tablets even if the unit label disagrees", () => {
    expect(doseUnitWords("tab", "tablet")).toEqual({ one: "tablet", many: "tablets" });
    expect(doseUnitWords("cap", "tablet")).toEqual({ one: "tablet", many: "tablets" });
  });
  it("uses caps for capsules", () => {
    expect(doseUnitWords("cap", "capsule")).toEqual({ one: "cap", many: "caps" });
  });
  it("falls back to the unit label", () => {
    expect(doseUnitWords("tab")).toEqual({ one: "tablet", many: "tablets" });
    expect(doseUnitWords("ml", "syrup")).toEqual({ one: "ml", many: "ml" });
  });
  it("pluralises above one", () => {
    const w = doseUnitWords("tab", "tablet");
    expect(doseUnitFor(0.5, w)).toBe("tablet");
    expect(doseUnitFor(1, w)).toBe("tablet");
    expect(doseUnitFor(2, w)).toBe("tablets");
  });
});
