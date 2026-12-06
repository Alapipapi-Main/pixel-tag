import { test } from "node:test";
import assert from "node:assert/strict";
import { scanDateWindow, scansToCsv } from "./scan-analytics";

const now = new Date(2026, 11, 6, 15, 39);

test("Today starts at local midnight and ends at the current snapshot", () => {
  assert.deepEqual(scanDateWindow("today", now), {
    since: new Date(2026, 11, 6).toISOString(), until: now.toISOString(),
  });
});

test("Last 7 days includes today and the six preceding calendar days", () => {
  assert.equal(scanDateWindow("7days", now).since, new Date(2026, 10, 30).toISOString());
});

test("Last 30 days includes today and the 29 preceding calendar days", () => {
  assert.equal(scanDateWindow("30days", now).since, new Date(2026, 10, 7).toISOString());
});

test("All time has no lower date boundary", () => {
  assert.deepEqual(scanDateWindow("all", now), { until: now.toISOString() });
});

test("CSV exports timestamp, country, device, and slug, newest first", () => {
  assert.equal(scansToCsv([
    { scanned_at: "2026-12-05T12:00:00Z", country: null, device: null, slug: "older1" },
    { scanned_at: "2026-12-06T12:00:00Z", country: "MY", device: "iOS", slug: "newest1" },
  ]), '\uFEFFtimestamp,country,device,slug\r\n"2026-12-06T12:00:00Z","MY","iOS","newest1"\r\n"2026-12-05T12:00:00Z","Unknown","Unknown","older1"\r\n');
});

test("CSV quotes commas and quotes and neutralizes spreadsheet formulas", () => {
  const csv = scansToCsv([{ scanned_at: "2026-12-06T12:00:00Z", country: '=HYPERLINK("x")', device: 'Phone, "test"', slug: "abc123" }]);
  assert.ok(csv.includes('"\'=HYPERLINK(""x"")"'));
  assert.ok(csv.includes('"Phone, ""test"""'));
});