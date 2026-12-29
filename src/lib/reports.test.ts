import { describe, it, expect } from "vitest";
import { validatePriceReport, hashIpForRateLimit } from "./reports";

describe("validatePriceReport", () => {
  it("accepts a valid report with optional fields", () => {
    const res = validatePriceReport({
      targetType: "medicine",
      medicineSlug: "dolo-650-tablet",
      medicineName: "Dolo 650 Tablet",
      issueType: "wrong_mrp",
      reportedPrice: "34.50",
      note: "Strip MRP printed on pack is ₹34.50 now",
      email: "User@Example.com",
      website: "",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.reportedPrice).toBe(34.5);
      expect(res.data.email).toBe("user@example.com");
      expect(res.data.issueType).toBe("wrong_mrp");
    }
  });

  it("flags honeypot submissions without accepting them", () => {
    const res = validatePriceReport({
      medicineSlug: "dolo-650-tablet",
      medicineName: "Dolo 650",
      issueType: "wrong_mrp",
      website: "https://spam.example",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.isHoneypot).toBe(true);
  });

  it("rejects invalid issue type, negative price, overly long note, and bad email", () => {
    expect(
      validatePriceReport({
        medicineSlug: "dolo-650-tablet",
        medicineName: "Dolo 650",
        issueType: "made_up",
      }).ok
    ).toBe(false);

    expect(
      validatePriceReport({
        medicineSlug: "dolo-650-tablet",
        medicineName: "Dolo 650",
        issueType: "wrong_mrp",
        reportedPrice: -10,
      }).ok
    ).toBe(false);

    expect(
      validatePriceReport({
        medicineSlug: "dolo-650-tablet",
        medicineName: "Dolo 650",
        issueType: "other",
        note: "a".repeat(501),
      }).ok
    ).toBe(false);

    expect(
      validatePriceReport({
        medicineSlug: "dolo-650-tablet",
        medicineName: "Dolo 650",
        issueType: "other",
        email: "not-an-email",
      }).ok
    ).toBe(false);
  });

  it("hashes IPs deterministically without exposing the raw IP", () => {
    const h1 = hashIpForRateLimit("203.0.113.9", "test-salt");
    const h2 = hashIpForRateLimit("203.0.113.9", "test-salt");
    const h3 = hashIpForRateLimit("203.0.113.10", "test-salt");
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).toHaveLength(32);
    expect(h1).not.toContain("203.0.113");
  });
});
