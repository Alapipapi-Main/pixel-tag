// Per-browser scan de-duplication. A QR scanner app opens the marked short
// link; the browser may open that same marked link again from history, a tab
// restore or a second tap. Those repeats must not add another scan row.

export const SCAN_COOKIE = "pt_scans";
export const SCAN_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_MARKS = 24;

// value shape: "slug:epochMs.slug:epochMs" (slugs are [A-Za-z0-9]{4,20})
export function parseScanMarks(cookieHeader: string | null): Record<string, number> {
  const marks: Record<string, number> = {};
  if (!cookieHeader) return marks;
  const raw = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SCAN_COOKIE}=`))
    ?.slice(SCAN_COOKIE.length + 1);
  if (!raw) return marks;
  for (const entry of raw.split(".")) {
    const [slug = "", at = ""] = entry.split(":");
    if (!/^[A-Za-z0-9]{4,20}$/.test(slug)) continue;
    const time = Number(at);
    if (Number.isFinite(time) && time > 0) marks[slug] = time;
  }
  return marks;
}

export function shouldCountScan(
  marks: Record<string, number>,
  slug: string,
  nowMs: number,
): boolean {
  const last = marks[slug];
  return last === undefined || nowMs - last >= SCAN_WINDOW_MS;
}

export function buildScanCookie(
  marks: Record<string, number>,
  slug: string,
  nowMs: number,
): string {
  const next: Record<string, number> = { ...marks, [slug]: nowMs };
  return Object.entries(next)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_MARKS)
    .map(([s, at]) => `${s}:${at}`)
    .join(".");
}

export function scanCookieHeader(value: string): string {
  const maxAge = Math.round(SCAN_WINDOW_MS / 1000);
  return `${SCAN_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`;
}
