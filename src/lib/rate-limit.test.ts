import { describe, it, expect } from "vitest";
import { checkRateLimit } from "./rate-limit";

describe("checkRateLimit", () => {
  it("allows requests up to limit and blocks excess", () => {
    const key = "test-ip-" + Math.random();
    const r1 = checkRateLimit(key, { limit: 2, windowMs: 60_000 });
    const r2 = checkRateLimit(key, { limit: 2, windowMs: 60_000 });
    const r3 = checkRateLimit(key, { limit: 2, windowMs: 60_000 });
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSec).toBeGreaterThanOrEqual(1);
  });
});
