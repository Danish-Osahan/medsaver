import { describe, it, expect } from "vitest";
import {
  computeDailyVisitorHash,
  classifyDevice,
  extractReferrerHost,
  extractCountryFromHeaders,
  isBotUserAgent,
  normalizePath,
} from "./analytics";

describe("analytics helpers", () => {
  it("rotates visitor hashes daily and never leaks IP", () => {
    const day1 = new Date("2026-12-29T10:00:00Z");
    const day1Later = new Date("2026-12-29T22:30:00Z");
    const day2 = new Date("2026-12-30T00:05:00Z");

    const h1 = computeDailyVisitorHash("198.51.100.4", "Mozilla/5.0 Chrome", day1, "s1");
    const h1b = computeDailyVisitorHash("198.51.100.4", "Mozilla/5.0 Chrome", day1Later, "s1");
    const h2 = computeDailyVisitorHash("198.51.100.4", "Mozilla/5.0 Chrome", day2, "s1");
    const hOtherSalt = computeDailyVisitorHash("198.51.100.4", "Mozilla/5.0 Chrome", day1, "s2");

    expect(h1).toBe(h1b);
    expect(h1).not.toBe(h2);
    expect(h1).not.toBe(hOtherSalt);
    expect(h1).toHaveLength(32);
    expect(h1).not.toContain("198.51.100.4");
  });

  it("classifies devices accurately", () => {
    expect(classifyDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148")).toBe("mobile");
    expect(classifyDevice("Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)")).toBe("tablet");
    expect(classifyDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0")).toBe("desktop");
  });

  it("detects bots and allows normal browsers", () => {
    expect(isBotUserAgent("Googlebot/2.1 (+http://www.google.com/bot.html)")).toBe(true);
    expect(isBotUserAgent("LinkedInBot/1.0")).toBe(true);
    expect(isBotUserAgent("curl/8.5.0")).toBe(true);
    expect(isBotUserAgent("")).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0")).toBe(false);
  });

  it("extracts referrer host only and skips self-referrers", () => {
    expect(extractReferrerHost("https://www.linkedin.com/feed/update/123?trk=abc", "medsaver.netlify.app")).toBe("linkedin.com");
    expect(extractReferrerHost("https://medsaver.netlify.app/medicine/dolo-650-tablet", "medsaver.netlify.app")).toBeNull();
    expect(extractReferrerHost("http://localhost:3000/foo", "medsaver.netlify.app")).toBeNull();
    expect(extractReferrerHost("not-a-url", "medsaver.netlify.app")).toBeNull();
  });

  it("normalizes paths and excludes admin/api routes", () => {
    expect(normalizePath("/medicine/dolo-650-tablet/?ref=123#top")).toBe("/medicine/dolo-650-tablet");
    expect(normalizePath("/")).toBe("/");
    expect(normalizePath("/admin/stats")).toBeNull();
    expect(normalizePath("/api/analytics")).toBeNull();
  });

  it("reads country from Netlify base64 x-nf-geo header", () => {
    const encoded = Buffer.from(JSON.stringify({ country: { code: "IN", name: "India" } })).toString("base64");
    const headers = new Headers({ "x-nf-geo": encoded });
    expect(extractCountryFromHeaders(headers)).toBe("IN");
  });
});
