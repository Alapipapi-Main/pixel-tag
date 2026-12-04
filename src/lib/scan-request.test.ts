import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isQrScanRequest } from "./scan-request";

test("tracked QR scans count in browser requests", () => {
  const url = "https://example.com/r/abc123?s=1";
  assert.equal(isQrScanRequest(url, "Mozilla/5.0", null), true);
  assert.equal(isQrScanRequest(url, "Mozilla/5.0", null), true);
});

test("ordinary link opens, previews, and automated crawlers do not count", () => {
  assert.equal(isQrScanRequest("https://example.com/r/abc123", "Mozilla/5.0", null), false);
  assert.equal(isQrScanRequest("https://example.com/r/abc123?s=1", "Googlebot", null), false);
  assert.equal(isQrScanRequest("https://example.com/r/abc123?s=1", "Link Preview", null), false);
});

test("user-initiated opening after the QR scan does not count again", () => {
  assert.equal(isQrScanRequest("https://example.com/r/abc123?s=1", "Mozilla/5.0", "?1"), false);
});
