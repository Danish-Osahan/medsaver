import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import {
  calculateYearlySavings,
  calculatePortfolioSavings,
  clampUnitsPerDay,
  parseShareCardParams,
  formatInrWhole,
} from "./savings";
import { GET as getShareCard } from "@/app/api/share-card/route";

describe("yearly savings math", () => {
  it("computes Dolo 650 yearly savings accurately at 3 tabs/day", () => {
    const res = calculateYearlySavings({
      brandPricePerUnit: 2.28,
      genericPricePerUnit: 0.94,
      unitsPerDay: 3,
      daysPerYear: 365,
    });
    expect(res.savingsPct).toBe(59);
    expect(res.dailySaved).toBeCloseTo(4.02, 2);
    expect(res.monthlySaved).toBeCloseTo(120.6, 2);
    expect(res.yearlySaved).toBeCloseTo(1467.3, 2);
    expect(res.genericStackRatio).toBeCloseTo(0.94 / 2.28, 3);
  });

  it("clamps invalid or extreme doses safely", () => {
    expect(clampUnitsPerDay(0)).toBe(0.25);
    expect(clampUnitsPerDay(-5)).toBe(0.25);
    expect(clampUnitsPerDay(Number.NaN)).toBe(0.25);
    expect(clampUnitsPerDay(99)).toBe(20);
    expect(clampUnitsPerDay(1.3)).toBe(1.25);
  });

  it("never produces negative savings if generic is pricier than brand", () => {
    const res = calculateYearlySavings({
      brandPricePerUnit: 1.0,
      genericPricePerUnit: 1.5,
      unitsPerDay: 2,
    });
    expect(res.yearlySaved).toBe(0);
    expect(res.savingsPct).toBe(0);
    expect(res.genericStackRatio).toBe(1);
  });

  it("aggregates multi-medicine portfolio savings and skips unmatched items from inflating savings", () => {
    const res = calculatePortfolioSavings([
      { pricePerUnit: 10, janPricePerUnit: 2, unitsPerDay: 1 },
      { pricePerUnit: 5, janPricePerUnit: null, unitsPerDay: 2 },
    ]);
    // Daily brand = 10 + 10 = 20, daily generic = 2 + 10 = 12, daily saved = 8
    expect(res.monthlySaved).toBeCloseTo(240, 2);
    expect(res.yearlySaved).toBeCloseTo(8 * 365, 2);
    expect(res.savingsPct).toBe(40);
  });
});

describe("share card param parsing & route", () => {
  it("sanitizes numeric params and enforces bounds", () => {
    const params = parseShareCardParams(
      new URLSearchParams("saved=4300&pct=59&count=3&brand=7288")
    );
    expect(params).toEqual({
      saved: 4300,
      pct: 59,
      count: 3,
      brandYearly: 7288,
      genericYearly: 2988,
    });

    const clamped = parseShareCardParams(
      new URLSearchParams("saved=-999&pct=250&count=0")
    );
    expect(clamped.saved).toBe(0);
    expect(clamped.pct).toBe(99);
    expect(clamped.count).toBe(1);
  });

  it("formats Indian Rupee whole numbers with en-IN grouping", () => {
    expect(formatInrWhole(4300)).toBe("₹4,300");
    expect(formatInrWhole(125000)).toBe("₹1,25,000");
  });

  it("returns a valid image/png response from GET /api/share-card", async () => {
    const req = new NextRequest(
      "https://medsaver.netlify.app/api/share-card?saved=4300&pct=59&count=3&brand=7288"
    );
    const res = await getShareCard(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/png");
    const buf = await res.arrayBuffer();
    expect(buf.byteLength).toBeGreaterThan(1000);
  });
});
