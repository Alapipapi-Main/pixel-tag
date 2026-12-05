export const SCAN_COOLDOWN_MS = 60_000;
/** One browser counts a code at most once in this window (reopened tabs, history, scanner result cards). */
export const BROWSER_SCAN_WINDOW_MS = 30 * 60_000;
export const SCAN_BEACON_HEADER = "x-pixeltag-scan";
const COOKIE_PREFIX = "pt_scan_";

export function isMarkedScan(url: string, ua: string): boolean {
  return new URL(url).searchParams.get("s") === "1" && !/bot|crawler|spider|preview/i.test(ua);
}

export function hasRecentScan(cookie: string | null, slug: string, now: number): boolean {
  const value = cookie?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_PREFIX}${slug}=`))?.split("=")[1];
  if (!value) return false;
  const at = Number(value);
  return Number.isFinite(at) && at > 0 && now >= at && now - at < BROWSER_SCAN_WINDOW_MS;
}

export function scanCookie(slug: string, now: number, secure: boolean): string {
  return `${COOKIE_PREFIX}${slug}=${now}; Path=/r/${slug}; Max-Age=${BROWSER_SCAN_WINDOW_MS / 1000}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** Only the edge-provided network address is used; never trust forwarded-for. */
export async function scanFingerprint(slug: string, ip: string | null, fallback: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${slug}:${ip || fallback}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * A scan is confirmed only by the opening page's script calling back from the same site.
 * Background camera/link previews never run it, and the custom header blocks cross-site posts.
 */
export function isScanConfirmation(requestUrl: string, headers: Headers): boolean {
  if (headers.get(SCAN_BEACON_HEADER) !== "1") return false;
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = headers.get("origin");
  return !origin || origin === new URL(requestUrl).origin;
}

function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Tiny opening page: confirms the scan, then replaces itself with the destination so reloads and Back skip it. */
export function scanLandingHtml(destination: string): string {
  const dest = JSON.stringify(destination).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  const href = escapeAttr(destination);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Opening…</title><noscript><meta http-equiv="refresh" content="0;url=${href}"></noscript><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:15px system-ui,sans-serif;background:#0b1020;color:#e2e8f0}a{color:#a5b4fc}</style></head><body><p>Opening… <a href="${href}">Continue</a></p><script>(function(){var d=${dest},done=false;function go(){if(done)return;done=true;location.replace(d)}function confirmScan(){try{fetch(location.pathname+"?s=1",{method:"POST",headers:{"${SCAN_BEACON_HEADER}":"1"},credentials:"same-origin",cache:"no-store",keepalive:true}).then(go,go)}catch(e){go()}setTimeout(go,1500)}if(document.prerendering){document.addEventListener("prerenderingchange",confirmScan,{once:true})}else{confirmScan()}})();</script></body></html>`;
}
