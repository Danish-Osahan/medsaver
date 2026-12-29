import crypto from "node:crypto";

export const ISSUE_TYPES = [
  "wrong_mrp",
  "wrong_generic_match",
  "discontinued",
  "other",
] as const;

export type IssueType = (typeof ISSUE_TYPES)[number];

export const ISSUE_LABELS: Record<IssueType, string> = {
  wrong_mrp: "Wrong MRP / pack price",
  wrong_generic_match: "Wrong Jan Aushadhi generic match",
  discontinued: "Medicine discontinued / unavailable",
  other: "Other issue",
};

export interface ValidatedPriceReport {
  targetType: "medicine" | "generic";
  medicineSlug: string;
  medicineName: string;
  issueType: IssueType;
  reportedPrice: number | null;
  note: string | null;
  email: string | null;
}

export type ReportValidationResult =
  | { ok: true; data: ValidatedPriceReport }
  | { ok: false; error: string; isHoneypot?: boolean };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validatePriceReport(input: unknown): ReportValidationResult {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid request payload." };
  }
  const obj = input as Record<string, unknown>;

  // Honeypot trap: bots fill hidden fields
  const honeypot = typeof obj.website === "string" ? obj.website.trim() : "";
  if (honeypot.length > 0) {
    return { ok: false, error: "Spam detected.", isHoneypot: true };
  }

  const rawTarget = typeof obj.targetType === "string" ? obj.targetType.trim() : "medicine";
  const targetType: "medicine" | "generic" = rawTarget === "generic" ? "generic" : "medicine";

  const medicineSlug = typeof obj.medicineSlug === "string" ? obj.medicineSlug.trim() : "";
  if (!medicineSlug || medicineSlug.length > 200) {
    return { ok: false, error: "Missing or invalid medicine identifier." };
  }

  const medicineName = typeof obj.medicineName === "string" ? obj.medicineName.trim() : "";
  if (!medicineName || medicineName.length > 240) {
    return { ok: false, error: "Missing or invalid medicine name." };
  }

  const issueType = typeof obj.issueType === "string" ? obj.issueType.trim() : "";
  if (!(ISSUE_TYPES as readonly string[]).includes(issueType)) {
    return { ok: false, error: "Please choose what is wrong." };
  }

  let reportedPrice: number | null = null;
  if (obj.reportedPrice !== undefined && obj.reportedPrice !== null && obj.reportedPrice !== "") {
    const parsed =
      typeof obj.reportedPrice === "number"
        ? obj.reportedPrice
        : Number(String(obj.reportedPrice).trim());
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1_000_000) {
      return { ok: false, error: "Correct price must be a positive number under ₹10,00,000." };
    }
    reportedPrice = Math.round(parsed * 100) / 100;
  }

  let note: string | null = null;
  if (typeof obj.note === "string") {
    const trimmed = obj.note.trim();
    if (trimmed.length > 500) {
      return { ok: false, error: "Note must be 500 characters or fewer." };
    }
    if (trimmed.length > 0) note = trimmed;
  }

  let email: string | null = null;
  if (typeof obj.email === "string") {
    const trimmed = obj.email.trim();
    if (trimmed.length > 200) {
      return { ok: false, error: "Email is too long." };
    }
    if (trimmed.length > 0) {
      if (!EMAIL_RE.test(trimmed)) {
        return { ok: false, error: "Please enter a valid email address or leave it blank." };
      }
      email = trimmed.toLowerCase();
    }
  }

  return {
    ok: true,
    data: {
      targetType,
      medicineSlug,
      medicineName,
      issueType: issueType as IssueType,
      reportedPrice,
      note,
      email,
    },
  };
}

export function hashIpForRateLimit(ip: string, salt?: string): string {
  const secret = salt ?? process.env.ANALYTICS_SALT ?? process.env.ADMIN_TOKEN ?? "medsaver-report-salt-v1";
  return crypto
    .createHash("sha256")
    .update(`report|${secret}|${ip.trim() || "unknown"}`)
    .digest("hex")
    .slice(0, 32);
}
