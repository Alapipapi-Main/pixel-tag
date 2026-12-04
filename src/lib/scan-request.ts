export function isQrScanRequest(url: string, userAgent: string, secFetchUser: string | null) {
  const fromQr = new URL(url).searchParams.get("s") === "1";
  const automated = /bot|crawler|spider|preview/i.test(userAgent);
  const openedByUser = secFetchUser === "?1";
  return fromQr && !automated && !openedByUser;
}
