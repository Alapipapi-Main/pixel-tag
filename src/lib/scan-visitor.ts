export const SCAN_VISITOR_COOKIE = "pt_scan_device";
const SCAN_VISITOR_MAX_AGE = 10 * 365 * 24 * 60 * 60;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getScanVisitor(
  cookieHeader: string | null,
  createId: () => string,
): string {
  const value = cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SCAN_VISITOR_COOKIE}=`))
    ?.slice(SCAN_VISITOR_COOKIE.length + 1);
  if (value && UUID_PATTERN.test(value)) return value;
  return createId();
}

export function scanVisitorCookieHeader(id: string, secure: boolean): string {
  return `${SCAN_VISITOR_COOKIE}=${id}; Path=/; Max-Age=${SCAN_VISITOR_MAX_AGE}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}
