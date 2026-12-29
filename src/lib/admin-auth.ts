import crypto from "node:crypto";

export function verifyAdminToken(candidate: string | null | undefined): boolean {
  const expected = process.env.ADMIN_TOKEN?.trim();
  if (!expected || !candidate) return false;
  const provided = candidate.trim();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
