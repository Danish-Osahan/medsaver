import crypto from "node:crypto";

export type DeviceClass = "mobile" | "tablet" | "desktop";

const BOT_RE =
  /bot\b|crawl|spider|slurp|bingpreview|facebookexternalhit|linkedinbot|whatsapp|telegrambot|twitterbot|discordbot|slackbot|curl\/|wget\/|python-requests|python-urllib|go-http-client|java\/|postman|insomnia|uptimerobot|pingdom|ahrefs|semrush|mj12bot|dotbot|bytespider|gptbot|claudebot|anthropic|petalbot|yandex|baiduspider|duckduckbot|applebot|googleother|mediapartners/i;

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return true;
  const trimmed = ua.trim();
  if (trimmed.length < 8) return true;
  return BOT_RE.test(trimmed);
}

export function classifyDevice(ua: string | null | undefined): DeviceClass {
  if (!ua) return "desktop";
  if (/ipad|tablet|playbook|silk|kindle|android(?!.*mobile)/i.test(ua)) {
    return "tablet";
  }
  if (/mobi|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini|windows phone/i.test(ua)) {
    return "mobile";
  }
  return "desktop";
}

export function normalizePath(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  let path = raw.trim();
  if (!path.startsWith("/")) return null;
  const qIdx = path.indexOf("?");
  if (qIdx !== -1) path = path.slice(0, qIdx);
  const hIdx = path.indexOf("#");
  if (hIdx !== -1) path = path.slice(0, hIdx);
  // Collapse duplicate slashes & strip trailing slash (except root)
  path = path.replace(/\/{2,}/g, "/");
  if (path.length > 1 && path.endsWith("/")) {
    path = path.slice(0, -1);
  }
  if (!path || path.length > 240) return null;
  // Never track admin or API routes
  if (path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/")) {
    return null;
  }
  return path;
}

export function extractReferrerHost(
  referrer: string | null | undefined,
  ownHost?: string | null
): string | null {
  if (!referrer || typeof referrer !== "string") return null;
  const trimmed = referrer.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (!host || host === "localhost" || host === "127.0.0.1") return null;
    if (ownHost) {
      const normalizedOwn = ownHost.toLowerCase().split(":")[0].replace(/^www\./, "");
      if (host === normalizedOwn) return null;
    }
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

export function extractCountryFromHeaders(headers: {
  get(name: string): string | null;
}): string | null {
  const nfGeo = headers.get("x-nf-geo");
  if (nfGeo) {
    try {
      const raw = nfGeo.trim().startsWith("{")
        ? nfGeo
        : Buffer.from(nfGeo, "base64").toString("utf8");
      const parsed = JSON.parse(raw) as { country?: { code?: string } };
      const code = parsed?.country?.code?.trim().toUpperCase();
      if (code && /^[A-Z]{2}$/.test(code)) return code;
    } catch {
      // ignore malformed geo header
    }
  }
  for (const h of ["x-country", "cf-ipcountry", "x-vercel-ip-country"]) {
    const val = headers.get(h)?.trim().toUpperCase();
    if (val && /^[A-Z]{2}$/.test(val) && val !== "XX") return val;
  }
  return null;
}

export function utcDayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Daily-rotating salted SHA-256 hash of IP + User-Agent.
 * Raw IP is never stored; hashes cannot be linked across days.
 */
export function computeDailyVisitorHash(
  ip: string,
  ua: string,
  date: Date = new Date(),
  salt?: string
): string {
  const day = utcDayKey(date);
  const secret =
    salt ?? process.env.ANALYTICS_SALT ?? process.env.ADMIN_TOKEN ?? "medsaver-analytics-salt-v1";
  return crypto
    .createHash("sha256")
    .update(`${day}|${secret}|${ip.trim() || "0.0.0.0"}|${ua.trim()}`)
    .digest("hex")
    .slice(0, 32);
}

export function getClientIp(headers: { get(name: string): string | null }): string {
  const nf = headers.get("x-nf-client-connection-ip");
  if (nf) return nf.trim();
  const xff = headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const real = headers.get("x-real-ip");
  if (real) return real.trim();
  return "127.0.0.1";
}
