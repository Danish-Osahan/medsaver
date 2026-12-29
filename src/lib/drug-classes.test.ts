import { describe, expect, it } from "vitest";
import { DRUG_CLASSES, HIGH_RISK_SALTS, lookupDrugClass, moleculesFromCompositionKey } from "./drug-classes";

describe("drug class lookup", () => {
  it("parses molecules from composition keys", () => {
    expect(moleculesFromCompositionKey("paracetamol:650mg|tablet|ir")).toEqual(["paracetamol"]);
    expect(moleculesFromCompositionKey("domperidone:30mg+pantoprazole:40mg|capsule|sr")).toEqual([
      "domperidone",
      "pantoprazole",
    ]);
  });

  it("puts paracetamol with other pain and fever medicines", () => {
    const r = lookupDrugClass("paracetamol:650mg|tablet|ir", false);
    expect(r.show).toBe(true);
    if (r.show) {
      expect(r.drugClass.id).toBe("nsaid");
      expect(r.peers).toContain("ibuprofen");
      expect(r.peers).not.toContain("paracetamol");
    }
  });

  it("finds statins and PPIs", () => {
    const statin = lookupDrugClass("atorvastatin:10mg|tablet|ir", false);
    const ppi = lookupDrugClass("pantoprazole:40mg|tablet|ir", false);
    expect(statin.show && statin.drugClass.id).toBe("statin");
    expect(ppi.show && ppi.drugClass.id).toBe("ppi");
    if (ppi.show) expect(ppi.peers).toEqual(expect.arrayContaining(["omeprazole", "rabeprazole"]));
  });

  it("hides the section for NTI medicines", () => {
    expect(lookupDrugClass("atorvastatin:10mg|tablet|ir", true)).toEqual({ show: false, reason: "nti" });
  });

  it("hides high-risk classes: anticoagulants, antiepileptics, thyroid, lithium, digoxin, immunosuppressants", () => {
    for (const key of [
      "warfarin:5mg|tablet|ir",
      "acenocoumarol:2mg|tablet|ir",
      "carbamazepine:200mg|tablet|ir",
      "levetiracetam:500mg|tablet|ir",
      "levothyroxine:50mcg|tablet|ir",
      "lithium:300mg|tablet|sr",
      "digoxin:0.25mg|tablet|ir",
      "tacrolimus:1mg|capsule|ir",
      "mycophenolate mofetil:500mg|tablet|ir",
      "insulin glargine:100iu/ml|injection|ir",
    ]) {
      expect(lookupDrugClass(key, false).show).toBe(false);
    }
  });

  it("hides combinations and unclassified salts", () => {
    expect(lookupDrugClass("domperidone:30mg+pantoprazole:40mg|capsule|sr", false)).toEqual({
      show: false,
      reason: "combination",
    });
    expect(lookupDrugClass("some unknown salt:5mg|tablet|ir", false)).toEqual({
      show: false,
      reason: "unclassified",
    });
  });

  it("never lists a high-risk salt as an alternative, and never lists a salt in two classes", () => {
    const seen = new Map<string, string>();
    for (const c of DRUG_CLASSES) {
      for (const s of c.salts) {
        expect(HIGH_RISK_SALTS.has(s)).toBe(false);
        expect(seen.has(s)).toBe(false);
        seen.set(s, c.id);
      }
    }
  });
});
