export type ScanPeriod = "today" | "7days" | "30days" | "all";

export type ScanRecord = {
  slug: string;
  scanned_at: string;
  country: string | null;
  device: string | null;
};

/** Calendar days in the viewer's timezone, including today; end is a snapshot. */
export function scanDateWindow(period: ScanPeriod, now = new Date()) {
  if (period === "all") return { until: now.toISOString() };
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (period === "7days" ? 6 : period === "30days" ? 29 : 0));
  return { since: start.toISOString(), until: now.toISOString() };
}

function csvCell(value: string) {
  // Prevent spreadsheet formulas in exported, potentially untrusted values.
  const safe = /^[\s]*[=+@-]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function scansToCsv(records: ScanRecord[]) {
  const sorted = [...records].sort((a, b) => b.scanned_at.localeCompare(a.scanned_at));
  return "\uFEFF" + [
    "timestamp,country,device,slug",
    ...sorted.map((scan) =>
      [scan.scanned_at, scan.country ?? "Unknown", scan.device ?? "Unknown", scan.slug]
        .map(csvCell).join(","),
    ),
  ].join("\r\n") + "\r\n";
}

/** Synchronous click delivery preserves user activation; URLs live for 30 seconds. */
export async function downloadScanCsv(records: ScanRecord[], filename: string) {
  const blob = new Blob([scansToCsv(records)], { type: "text/csv;charset=utf-8" });
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      if ((error as DOMException).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}