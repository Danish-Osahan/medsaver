import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  classifyPriceUnit,
  compareToCeiling,
  nppaCompositionKey,
  selectNppaCeiling,
  unitsComparable,
  type NppaCandidate,
  type NppaSourceRow,
} from "./nppa";

const rows = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "data", "sources", "nppa_ceiling_prices.json"), "utf8")
) as NppaSourceRow[];

function row(sourceList: string, slNo: number) {
  const r = rows.find((x) => x.sourceList === sourceList && x.slNo === slNo);
  if (!r) throw new Error("missing row " + sourceList + " " + slNo);
  return r;
}

describe("NPPA source data", () => {
  it("contains the three March 2026 WPI lists: 767 + 138 + 6 rows", () => {
    expect(rows.length).toBe(911);
    expect(rows.filter((r) => r.sourceList === "nlem2022").length).toBe(767);
    expect(rows.filter((r) => r.sourceList === "nlem2015").length).toBe(138);
    expect(rows.filter((r) => r.sourceList === "nlem2011").length).toBe(6);
  });

  it("every row has a price, S.O. number, date and official source URL", () => {
    for (const r of rows) {
      expect(r.ceilingPrice).toBeGreaterThan(0);
      expect(r.notificationSo).toMatch(/^\d+\(E\)$/);
      expect(r.notificationDate).toMatch(/^2026-\d\d-\d\d$/);
      expect(r.sourceUrl).toMatch(/^https:\/\/nppa\.gov\.in\//);
    }
  });

  it("applies later review-order revisions", () => {
    const oxali = row("nlem2022", 562);
    expect(oxali.ceilingPrice).toBe(2285.84);
    expect(oxali.notificationSo).toBe("6001(E)");
    expect(oxali.revision?.previousPrice).toBe(2287.59);
  });
});

describe("NPPA composition keys reuse the catalog normalizer", () => {
  it("maps Paracetamol Tablet 650mg to the Dolo 650 key", () => {
    expect(nppaCompositionKey(row("nlem2022", 569))).toBe("paracetamol:650mg|tablet|ir");
  });

  it("maps Atorvastatin Tablet 10mg", () => {
    expect(nppaCompositionKey(row("nlem2022", 75))).toBe("atorvastatin:10mg|tablet|ir");
  });

  it("maps Omeprazole Capsule 20 mg as capsule", () => {
    expect(nppaCompositionKey(row("nlem2022", 548))).toBe("omeprazole:20mg|capsule|ir");
  });

  it("maps Acetylsalicylic acid to aspirin", () => {
    expect(nppaCompositionKey(row("nlem2022", 11))).toBe("aspirin:75mg|tablet|ir");
  });

  it("pairs (A)/(B) strengths in combinations", () => {
    expect(nppaCompositionKey(row("nlem2022", 50))).toBe("amoxicillin:500mg+clavulanic acid:125mg|tablet|ir");
  });

  it("fixes NPPA spellings that differ from the catalog", () => {
    expect(nppaCompositionKey(row("nlem2022", 4))).toBe("mesalazine:400mg|tablet|ir");
    expect(nppaCompositionKey(row("nlem2022", 604))).toBe("piperacillin:4000mg+tazobactum:500mg|injection|ir");
    expect(nppaCompositionKey(row("nlem2022", 718))).toBe("tenofovir disoproxil:300mg|tablet|ir");
  });
});

describe("price units", () => {
  it("classifies notified units", () => {
    expect(classifyPriceUnit("Tablet 650mg 1 Tablet", "tablet")).toBe("tablet");
    expect(classifyPriceUnit("Capsule 20 mg 1 Capsule", "capsule")).toBe("capsule");
    expect(classifyPriceUnit("Oral Liquid 125 mg/5 mL (p) 1 ML", "syrup")).toBe("ml");
    expect(classifyPriceUnit("Cream 1% 1 GM", "cream")).toBe("g");
    expect(classifyPriceUnit("Powder for Injection 40mg 1 Vial", "injection")).toBe("vial");
  });

  it("only compares like units", () => {
    expect(unitsComparable("tablet", "tab")).toBe(true);
    expect(unitsComparable("capsule", "cap")).toBe(true);
    expect(unitsComparable("ml", "ml")).toBe(true);
    expect(unitsComparable("vial", "ml")).toBe(false);
    expect(unitsComparable("pack", "ml")).toBe(false);
  });
});

describe("above-ceiling comparison", () => {
  it("does not flag a brand at or below the ceiling plus GST", () => {
    // ceiling 2.05 + 5% GST = 2.1525
    expect(compareToCeiling(2.1, 2.05, "tablet", "tab").aboveCeiling).toBe(false);
    expect(compareToCeiling(1.5, 2.05, "tablet", "tab").aboveCeiling).toBe(false);
  });

  it("flags Dolo 650 (₹2.28/tab) against the ₹2.05 ceiling", () => {
    const c = compareToCeiling(2.284666666666667, 2.05, "tablet", "tab");
    expect(c.comparable).toBe(true);
    expect(c.aboveCeiling).toBe(true);
  });

  it("never flags when units differ", () => {
    const c = compareToCeiling(500, 2.05, "vial", "ml");
    expect(c.comparable).toBe(false);
    expect(c.aboveCeiling).toBe(false);
  });
});

describe("candidate selection", () => {
  const base = {
    formulation: "X",
    dosageAndStrength: "Tablet",
    priceUnit: "tablet",
    notificationSo: "1575(E)",
    notificationDate: "2026-03-25",
    sourceUrl: "https://nppa.gov.in/",
  };
  const c = (o: Partial<NppaCandidate>): NppaCandidate => ({ ...base, sourceList: "nlem2022", slNo: 1, ceilingPrice: 1, ...o });

  it("returns none for no candidates", () => {
    expect(selectNppaCeiling([], "tab").status).toBe("none");
  });

  it("prefers the NLEM 2022 list over older vintages", () => {
    const s = selectNppaCeiling(
      [c({ sourceList: "nlem2015", ceilingPrice: 0.39 }), c({ sourceList: "nlem2022", ceilingPrice: 0.36 })],
      "tab"
    );
    expect(s.status).toBe("ok");
    if (s.status === "ok") expect(s.row.ceilingPrice).toBe(0.36);
  });

  it("hides ambiguous pack-specific prices", () => {
    const s = selectNppaCeiling(
      [c({ priceUnit: "ml", ceilingPrice: 5.21 }), c({ priceUnit: "ml", ceilingPrice: 0.93 })],
      "ml"
    );
    expect(s.status).toBe("ambiguous");
  });

  it("uses the chewable row only for chewable brands", () => {
    const list = [
      c({ dosageAndStrength: "Tablet 400mg 1 Tablet", ceilingPrice: 7.21 }),
      c({ dosageAndStrength: "Chewable Tablet 400mg 1 Tablet", ceilingPrice: 8.32 }),
    ];
    const plain = selectNppaCeiling(list, "tab", "Albendazole Tablet");
    const chew = selectNppaCeiling(list, "tab", "Albendazole Chewable Tablet");
    if (plain.status === "ok") expect(plain.row.ceilingPrice).toBe(7.21);
    if (chew.status === "ok") expect(chew.row.ceilingPrice).toBe(8.32);
    expect(plain.status).toBe("ok");
    expect(chew.status).toBe("ok");
  });
});
