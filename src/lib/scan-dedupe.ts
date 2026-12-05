export const SCAN_COOLDOWN_MS = 60_000;
const COOKIE_PREFIX = "pt_scan_";

export function isMarkedScan(url: string, ua: string): boolean {
  return new URL(url).searchParams.get("s") === "1" && !/bot|crawler|spider|preview/i.test(ua);
}

export function hasRecentScan(cookie: string | null, slug: string, now: number): boolean {
  const value = cookie?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_PREFIX}${slug}=`))?.split("=")[1];
  if (!value) return false;
  const at = Number(value);
  return Number.isFinite(at) && at > 0 && now >= at && now - at < SCAN_COOLDOWN_MS;
}

export function scanCookie(slug: string, now: number, secure: boolean): string {
  return `${COOKIE_PREFIX}${slug}=${now}; Path=/r/${slug}; Max-Age=60; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** Only the edge-provided network address is used; never trust forwarded-for. */
export async function scanFingerprint(slug: string, ip: string | null, fallback: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${slug}:${ip || fallback}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}