import { describe, it, expect } from "vitest";
import {
  normalizeComposition,
  isExactMatch,
  parsePackSize,
  computeUnitSavings,
} from "./normalizer";

type MatchCase = {
  label: string;
  brand: { name: string; comp: string; pack: string };
  jan: { product: string; unit: string };
  shouldMatch: boolean;
};

const GOLDEN_CASES: MatchCase[] = [
  // --- POSITIVE MATCHES (exact same molecule, strength, form, release) ---
  {
    label: "1. Dolo 650 vs PMBJP Paracetamol 650",
    brand: { name: "Dolo 650 Tablet", comp: "Paracetamol (650mg)", pack: "strip of 15 tablets" },
    jan: { product: "Paracetamol Tablets IP 650 mg", unit: "15's" },
    shouldMatch: true,
  },
  {
    label: "2. Augmentin 625 (Amoxycillin + Clavulanic Acid) vs PMBJP code 39 (Potassium Clavulanate)",
    brand: { name: "Augmentin 625 Duo Tablet", comp: "Amoxycillin (500mg) + Clavulanic Acid (125mg)", pack: "strip of 10 tablets" },
    jan: { product: "Amoxycillin 500mg and Potassium Clavulanate 125mg Tablets IP", unit: "6's" },
    shouldMatch: true,
  },
  {
    label: "3. Amoxicillin US spelling vs Amoxycillin UK spelling",
    brand: { name: "Mox 500 Capsule", comp: "Amoxicillin (500mg)", pack: "strip of 15 capsules" },
    jan: { product: "Amoxycillin Capsules IP 500 mg", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "4. Acetaminophen synonym vs Paracetamol",
    brand: { name: "Tylenol 500 Tablet", comp: "Acetaminophen (500mg)", pack: "strip of 10 tablets" },
    jan: { product: "Paracetamol Tablets IP 500 mg", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "5. Pan 40 Tablet vs PMBJP Pantoprazole Gastro Resistant 40mg",
    brand: { name: "PAN 40 Tablet", comp: "Pantoprazole (40mg)", pack: "strip of 15 tablets" },
    jan: { product: "Pantoprazole Gastro Resistant Tablets IP 40 mg", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "6. Pan-D Capsule PR vs PMBJP Pantoprazole + Domperidone Prolonged Release",
    brand: { name: "Pan-D Capsule PR", comp: "Domperidone (30mg) + Pantoprazole (40mg)", pack: "strip of 15 capsule pr" },
    jan: { product: "Pantoprazole 40mg (Gastro-resistant) and Domperidone 30mg (Prolonged Release) Capsules IP", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "7. Telma 40 with trailing plus vs PMBJP Telmisartan 40mg",
    brand: { name: "Telma 40 Tablet", comp: "Telmisartan (40mg) + ", pack: "strip of 30 tablets" },
    jan: { product: "Telmisartan Tablets IP 40mg", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "8. Glycomet 500 SR vs PMBJP Metformin Prolonged release 500mg",
    brand: { name: "Glycomet 500 SR Tablet", comp: "Metformin (500mg)", pack: "strip of 20 tablet sr" },
    jan: { product: "Metformin Hydrochloride Prolonged release Tablets IP 500 mg", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "9. Glycomet 500 IR vs PMBJP Metformin Hydrochloride Tablets 500mg",
    brand: { name: "Glycomet 500 Tablet", comp: "Metformin (500mg)", pack: "strip of 10 tablets" },
    jan: { product: "Metformin Hydrochloride Tablets IP 500mg", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "10. Thyronorm 50mcg (Thyroxine) vs PMBJP Thyroxine Sodium 50mcg",
    brand: { name: "Thyronorm 50mcg Tablet", comp: "Thyroxine (50mcg)", pack: "bottle of 120 tablets" },
    jan: { product: "Thyroxine Sodium Tablets IP 50mcg", unit: "100's" },
    shouldMatch: true,
  },
  {
    label: "11. Ecosprin 75 vs PMBJP Aspirin Enteric Coated 75mg",
    brand: { name: "Ecosprin 75 Tablet", comp: "Aspirin (75mg)", pack: "strip of 14 tablets" },
    jan: { product: "Aspirin Enteric Coated Tablets IP 75mg", unit: "14's" },
    shouldMatch: true,
  },
  {
    label: "12. Aspirin 325 vs PMBJP Acetylsalicylic Acid (Aspirin) 325mg",
    brand: { name: "Disprin 325 Tablet", comp: "Aspirin (325mg)", pack: "strip of 10 tablets" },
    jan: { product: "Acetylsalicylic Acid (Aspirin) Gastro-resistant Tablets IP 325mg", unit: "14's" },
    shouldMatch: true,
  },
  {
    label: "13. Azithral 500 vs PMBJP Azithromycin 500mg",
    brand: { name: "Azithral 500 Tablet", comp: "Azithromycin (500mg)", pack: "strip of 5 tablets" },
    jan: { product: "Azithromycin Tablets IP 500 mg", unit: "3's" },
    shouldMatch: true,
  },
  {
    label: "14. Atorva 10 vs PMBJP Atorvastatin 10mg",
    brand: { name: "Atorva 10 Tablet", comp: "Atorvastatin (10mg)", pack: "strip of 15 tablets" },
    jan: { product: "Atorvastatin Tablets IP 10mg", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "15. Shelcal 500 (Calcium + Vitamin D3) vs PMBJP Calcium 500mg and Vitamin D3 250IU",
    brand: { name: "Shelcal 500 Tablet", comp: "Calcium Carbonate (500mg) + Cholecalciferol (250IU)", pack: "strip of 15 tablets" },
    jan: { product: "Calcium 500mg and Vitamin D3 250IU Tablets IP", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "16. Amlokind 5 vs PMBJP Amlodipine Besilate 5mg",
    brand: { name: "Amlokind 5 Tablet", comp: "Amlodipine (5mg)", pack: "strip of 15 tablets" },
    jan: { product: "Amlodipine Besilate Tablets IP 5mg", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "17. Combiflam reversed order combo vs PMBJP Ibuprofen + Paracetamol",
    brand: { name: "Combiflam Tablet", comp: "Paracetamol (325mg) + Ibuprofen (400mg)", pack: "strip of 20 tablets" },
    jan: { product: "Ibuprofen 400mg and Paracetamol 325mg Tablets IP", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "18. Zerodol-P vs PMBJP Aceclofenac 100mg and Paracetamol 325mg",
    brand: { name: "Zerodol-P Tablet", comp: "Aceclofenac (100mg) + Paracetamol (325mg)", pack: "strip of 10 tablets" },
    jan: { product: "Aceclofenac 100mg and Paracetamol 325mg Tablets", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "19. Montair LC Tablet vs PMBJP Montelukast Sodium 10mg and Levocetirizine 5mg",
    brand: { name: "Montair-LC Tablet", comp: "Levocetirizine (5mg) + Montelukast (10mg)", pack: "strip of 15 tablets" },
    jan: { product: "Montelukast Sodium 10mg and Levocetirizine 5mg Tablets IP", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "20. Unit conversion 1g vs 1000mg",
    brand: { name: "Glycomet 1g SR Tablet", comp: "Metformin (1g)", pack: "strip of 10 tablet sr" },
    jan: { product: "Metformin Hydrochloride Sustained Release Tablets IP 1000 mg", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "21. Unit conversion 0.25mg vs 250mcg",
    brand: { name: "Lanoxin 0.25mg Tablet", comp: "Digoxin (0.25mg)", pack: "strip of 10 tablets" },
    jan: { product: "Digoxin Tablets IP 250mcg", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "22. 3-drug combo Chlorzoxazone + Diclofenac + Paracetamol",
    brand: { name: "Myoril Plus Tablet", comp: "Chlorzoxazone (500mg) + Diclofenac (50mg) + Paracetamol (325mg)", pack: "strip of 10 tablets" },
    jan: { product: "Chlorzoxazone 500mg, Diclofenac 50mg and Paracetamol 325mg Tablets", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "23. Diclofenac Gel 1.16% w/w with parenthetical salt",
    brand: { name: "Volini Gel", comp: "Diclofenac Diethylamine (1.16% w/w)", pack: "tube of 15 gm Gel" },
    jan: { product: "Diclofenac Gel IP 1.16%w/w (Diclofenac Diethylamine)", unit: "15 g" },
    shouldMatch: true,
  },
  {
    label: "24. Cetirizine Syrup 5mg/5ml vs 5 mg per 5 ml",
    brand: { name: "Cetzine Syrup", comp: "Cetirizine (5mg/5ml)", pack: "bottle of 60 ml Syrup" },
    jan: { product: "Cetirizine Syrup IP 5 mg per 5 ml", unit: "60 ml" },
    shouldMatch: true,
  },
  {
    label: "25. Diclofenac Injection 25mg/ml vs 25mg per ml",
    brand: { name: "Voveran Injection", comp: "Diclofenac (25mg/ml)", pack: "ampoule of 3 ml Injection" },
    jan: { product: "Diclofenac Sodium Injection IP 25mg per ml", unit: "3 ml" },
    shouldMatch: true,
  },
  {
    label: "26. Frusemide UK spelling vs Furosemide",
    brand: { name: "Lasix 40 Tablet", comp: "Frusemide (40mg)", pack: "strip of 15 tablets" },
    jan: { product: "Furosemide Tablets IP 40mg", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "27. Razo-D Capsule SR vs PMBJP Rabeprazole + Domperidone Sustained Release",
    brand: { name: "Razo-D Capsule SR", comp: "Domperidone (30mg) + Rabeprazole (20mg)", pack: "strip of 15 capsule sr" },
    jan: { product: "Rabeprazole 20mg (Enteric Coated) and Domperidone 30mg (Sustained Release) Capsules", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "28. Non-breaking space in PMBJP Calcium Carbonate",
    brand: { name: "Gemcal Capsule", comp: "Calcium Carbonate (500mg) + Calcitriol (0.25mcg) + Zinc (7.5mg)", pack: "strip of 15 capsules" },
    jan: { product: "Calcium Carbonate 500mg, Calcitriol 0.25mcg and Zinc 7.5mg Capsules", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "29. Clopidogrel + Aspirin combo",
    brand: { name: "Clopilet-A 75 Capsule", comp: "Aspirin (75mg) + Clopidogrel (75mg)", pack: "strip of 10 capsules" },
    jan: { product: "Clopidogrel 75mg and Aspirin 75mg Capsules IP", unit: "10's" },
    shouldMatch: true,
  },
  {
    label: "30. Rosuvas 10 vs Rosuvastatin Calcium 10mg",
    brand: { name: "Rosuvas 10 Tablet", comp: "Rosuvastatin (10mg)", pack: "strip of 15 tablets" },
    jan: { product: "Rosuvastatin Calcium Tablets IP 10mg", unit: "10's" },
    shouldMatch: true,
  },

  // --- NEGATIVE MATCHES (MUST NOT MATCH) ---
  {
    label: "31. SR vs IR must NOT match (Metformin 500 SR vs IR)",
    brand: { name: "Glycomet 500 SR Tablet", comp: "Metformin (500mg)", pack: "strip of 20 tablet sr" },
    jan: { product: "Metformin Hydrochloride Tablets IP 500mg", unit: "10's" },
    shouldMatch: false,
  },
  {
    label: "32. IR vs SR must NOT match (Metformin 500 IR vs Prolonged Release)",
    brand: { name: "Glycomet 500 Tablet", comp: "Metformin (500mg)", pack: "strip of 10 tablets" },
    jan: { product: "Metformin Hydrochloride Prolonged release Tablets IP 500 mg", unit: "10's" },
    shouldMatch: false,
  },
  {
    label: "33. ER vs IR must NOT match (Metoprolol ER 50 vs IR 50)",
    brand: { name: "Met XL 50 Tablet ER", comp: "Metoprolol (50mg)", pack: "strip of 20 tablet er" },
    jan: { product: "Metoprolol Tartrate Tablets IP 50mg", unit: "10's" },
    shouldMatch: false,
  },
  {
    label: "34. Different strengths must NOT match (Paracetamol 650 vs 500)",
    brand: { name: "Dolo 650 Tablet", comp: "Paracetamol (650mg)", pack: "strip of 15 tablets" },
    jan: { product: "Paracetamol Tablets IP 500 mg", unit: "10's" },
    shouldMatch: false,
  },
  {
    label: "35. Different strengths must NOT match (Telmisartan 40 vs 20)",
    brand: { name: "Telma 40 Tablet", comp: "Telmisartan (40mg)", pack: "strip of 30 tablets" },
    jan: { product: "Telmisartan Tablets IP 20mg", unit: "10's" },
    shouldMatch: false,
  },
  {
    label: "36. Different strengths must NOT match (Thyroxine 50mcg vs 25mcg)",
    brand: { name: "Thyronorm 50mcg Tablet", comp: "Thyroxine (50mcg)", pack: "bottle of 120 tablets" },
    jan: { product: "Thyroxine Sodium Tablets IP 25mcg", unit: "100's" },
    shouldMatch: false,
  },
  {
    label: "37. Different dosage forms must NOT match (Pantoprazole Tablet vs Injection)",
    brand: { name: "PAN 40 Tablet", comp: "Pantoprazole (40mg)", pack: "strip of 15 tablets" },
    jan: { product: "Pantoprazole Injection 40mg", unit: "Vial" },
    shouldMatch: false,
  },
  {
    label: "38. Tablet vs Capsule must NOT match",
    brand: { name: "Ecosprin AV 75/10 Capsule", comp: "Atorvastatin (10mg) + Aspirin (75mg)", pack: "strip of 10 capsules" },
    jan: { product: "Atorvastatin 10mg and Aspirin 75mg Tablets IP", unit: "10's" },
    shouldMatch: false,
  },
  {
    label: "39. Tablet vs Syrup must NOT match",
    brand: { name: "Azithral 200 Syrup", comp: "Azithromycin (200mg/5ml)", pack: "bottle of 15 ml Syrup" },
    jan: { product: "Azithromycin Tablets IP 200 mg", unit: "3's" },
    shouldMatch: false,
  },
  {
    label: "40. Single drug vs Combo must NOT match (Telmisartan 40 vs Telmisartan 40 + Amlodipine 5)",
    brand: { name: "Telma 40 Tablet", comp: "Telmisartan (40mg)", pack: "strip of 30 tablets" },
    jan: { product: "Telmisartan 40mg and Amlodipine 5mg Tablets IP", unit: "15's" },
    shouldMatch: false,
  },
  {
    label: "41. Combo with different second strength must NOT match (Glimepiride 1mg+Met 500 vs 2mg+Met 500)",
    brand: { name: "Glycomet-GP 1 Tablet PR", comp: "Glimepiride (1mg) + Metformin (500mg)", pack: "strip of 15 Tablet pr" },
    jan: { product: "Metformin Hydrochloride Prolonged-release 500mg and Glimepiride 2mg Tablets IP", unit: "15's" },
    shouldMatch: false,
  },
  {
    label: "42. Cetirizine vs Levocetirizine must NOT match",
    brand: { name: "Cetzine Tablet", comp: "Cetirizine (10mg)", pack: "strip of 15 tablets" },
    jan: { product: "Levocetirizine Dihydrochloride Tablets IP 10mg", unit: "15's" },
    shouldMatch: false,
  },
  {
    label: "43. Ofloxacin vs Levofloxacin must NOT match",
    brand: { name: "Oflox 500 Tablet", comp: "Ofloxacin (500mg)", pack: "strip of 10 tablets" },
    jan: { product: "Levofloxacin Tablets IP 500mg", unit: "10's" },
    shouldMatch: false,
  },
  {
    label: "44. Missing strength must NOT match",
    brand: { name: "Unknown Tablet", comp: "Paracetamol", pack: "strip of 10 tablets" },
    jan: { product: "Paracetamol Tablets IP 500 mg", unit: "10's" },
    shouldMatch: false,
  },
  {
    label: "45. Metoprolol Succinate 47.5mg vs Metoprolol 50mg must NOT match",
    brand: { name: "Met XL 50 Tablet", comp: "Metoprolol Succinate (47.5mg)", pack: "strip of 20 tablet er" },
    jan: { product: "Metoprolol Extended release Tablets IP 50mg", unit: "10's" },
    shouldMatch: false,
  },
  {
    label: "46. Diclofenac SR 100 vs Diclofenac IR 100 must NOT match",
    brand: { name: "Voveran SR 100 Tablet", comp: "Diclofenac (100mg)", pack: "strip of 15 tablet sr" },
    jan: { product: "Diclofenac Sodium Tablets IP 100mg", unit: "10's" },
    shouldMatch: false,
  },
];

describe("normalizeComposition & isExactMatch (46 golden cases)", () => {
  for (const tc of GOLDEN_CASES) {
    it(tc.label, () => {
      const a = normalizeComposition(tc.brand.comp, { brandName: tc.brand.name, packLabel: tc.brand.pack });
      const b = normalizeComposition(tc.jan.product, { packLabel: tc.jan.unit });
      expect(isExactMatch(a, b)).toBe(tc.shouldMatch);
    });
  }
});

describe("NTI molecule flagging", () => {
  const ntiSamples = [
    ["Thyroxine (50mcg)", "levothyroxine"],
    ["Warfarin (5mg)", "warfarin"],
    ["Phenytoin Sodium (100mg)", "phenytoin"],
    ["Lithium Carbonate (300mg)", "lithium"],
    ["Carbamazepine (200mg)", "carbamazepine"],
    ["Digoxin (0.25mg)", "digoxin"],
    ["Tacrolimus (1mg)", "tacrolimus"],
    ["Cyclosporine (50mg)", "cyclosporine"],
    ["Sodium Valproate (500mg)", "valproate"],
    ["Theophylline (300mg)", "theophylline"],
  ] as const;

  for (const [comp, expected] of ntiSamples) {
    it(`flags ${expected} as NTI`, () => {
      const res = normalizeComposition(comp);
      expect(res.isNti).toBe(true);
      expect(res.ntiMolecules).toContain(expected);
    });
  }

  it("does not flag Paracetamol as NTI", () => {
    const res = normalizeComposition("Paracetamol (650mg)");
    expect(res.isNti).toBe(false);
    expect(res.ntiMolecules).toEqual([]);
  });
});

describe("parsePackSize", () => {
  it("parses strip of 15 tablets", () => {
    expect(parsePackSize("strip of 15 tablets", "tablet")).toEqual({ unitCount: 15, unitLabel: "tab" });
  });
  it("parses PMBJP 10's for capsule", () => {
    expect(parsePackSize("10's", "capsule")).toEqual({ unitCount: 10, unitLabel: "cap" });
  });
  it("parses bottle of 100 ml Syrup", () => {
    expect(parsePackSize("bottle of 100 ml Syrup", "syrup")).toEqual({ unitCount: 100, unitLabel: "ml" });
  });
  it("parses 15 g tube", () => {
    expect(parsePackSize("15 g", "cream")).toEqual({ unitCount: 15, unitLabel: "g" });
  });
  it("parses Vial", () => {
    expect(parsePackSize("Vial", "injection")).toEqual({ unitCount: 1, unitLabel: "vial" });
  });
});

describe("computeUnitSavings", () => {
  it("guards divide-by-zero", () => {
    expect(computeUnitSavings(0, 1)).toEqual({ amount: 0, pct: 0 });
    expect(computeUnitSavings(-5, 1)).toEqual({ amount: 0, pct: 0 });
    expect(computeUnitSavings(NaN, 1)).toEqual({ amount: 0, pct: 0 });
  });
  it("computes normal savings", () => {
    expect(computeUnitSavings(10, 2)).toEqual({ amount: 8, pct: 80 });
  });
  it("clamps negative savings to 0", () => {
    expect(computeUnitSavings(2, 5)).toEqual({ amount: 0, pct: 0 });
  });
});
