import { describe, expect, it } from "vitest";
import { nppaDetail, portfolioDetail, priceDetail, savingDetail } from "./price-detail";

describe("price detail popovers", () => {
  it("shows unit price, pack, monthly and yearly cost at the dose", () => {
    const d = priceDetail({
      title: "Omez 20mg Capsule",
      kind: "brand",
      pricePerUnit: 2.4,
      unitLabel: "cap",
      packMrp: 24,
      packLabel: "strip of 10 capsules",
      unitsPerDay: 2,
    });
    const labels = d.rows.map((r) => r.label);
    expect(labels).toContain("Price per cap");
    expect(labels).toContain("Pack MRP");
    expect(d.rows.find((r) => r.label.startsWith("Monthly cost"))?.value).toBe("₹144");
    expect(d.rows.find((r) => r.label.startsWith("Yearly cost"))?.value).toBe("₹1,752");
    expect(d.how).toContain("pack MRP");
    expect(d.source).toContain("Indian Medicine Dataset");
  });

  it("computes saving vs the brand in rupees and percent", () => {
    const d = priceDetail({
      title: "Omeprazole",
      kind: "jan",
      pricePerUnit: 0.93,
      unitLabel: "cap",
      unitsPerDay: 1,
      referencePrice: 2.4,
      referenceName: "Omez",
    });
    const save = d.rows.find((r) => r.label === "Saving vs Omez");
    expect(save?.value).toBe("₹1.47/cap · 61% lower");
    expect(d.rows.find((r) => r.label === "Saving per month")?.value).toBe("₹44");
  });

  it("breaks a saving into monthly and yearly amounts", () => {
    const d = savingDetail({
      title: "Saving",
      brandPricePerUnit: 2.4,
      janPricePerUnit: 0.93,
      unitLabel: "cap",
      unitsPerDay: 1,
    });
    expect(d.rows.find((r) => r.label === "Saved per month")?.value).toBe("₹44");
    expect(d.rows.find((r) => r.label === "Saved per year")?.value).toBe("₹537");
  });

  it("notes that NPPA ceilings exclude GST", () => {
    const d = nppaDetail({
      ceilingPrice: 2.94,
      ceilingWithGst: 3.087,
      unit: "capsule",
      formulation: "Omeprazole",
      dosageAndStrength: "Capsule 20 mg",
      notificationSo: "1575(E)",
      date: "28 Mar 2026",
      listedPrice: 2.4,
      comparable: true,
    });
    expect(d.notes?.join(" ")).toContain("excluding GST");
  });

  it("summarises a calculator portfolio", () => {
    const d = portfolioDetail({
      monthlyBrand: 1000,
      monthlyGeneric: 471,
      monthlySaved: 529,
      yearlyBrand: 12000,
      yearlyGeneric: 5567,
      yearlySaved: 6433,
      savingsPct: 53,
      count: 3,
    });
    expect(d.rows.find((r) => r.label === "Saved / month")?.value).toBe("₹529 · 53% lower");
  });
});
