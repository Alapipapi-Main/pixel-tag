import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  hasRecentScan,
  isMarkedScan,
  isScanConfirmation,
  scanCookie,
  scanFingerprint,
  scanLandingHtml,
} from "./scan-dedupe";

const NOW = 1_800_000_000_000;
const URL_ = "https://pixel-tag.lovable.app/r/abc123?s=1";

test("after a scan, reopening the link in the same browser within 30 minutes does not count", () => {
  assert.equal(hasRecentScan(null, "abc123", NOW), false);
  const cookie = scanCookie("abc123", NOW, true);
  assert.equal(hasRecentScan(cookie, "abc123", NOW + 11_000), true);
  assert.equal(hasRecentScan(cookie, "abc123", NOW + 30 * 60_000 - 1), true);
  assert.equal(hasRecentScan(cookie, "abc123", NOW + 30 * 60_000), false);
});

test("another code is not blocked by the cookie", () => {
  assert.equal(hasRecentScan(scanCookie("abc123", NOW, true), "def456", NOW), false);
});

test("plain links and automated previews are not scan candidates", () => {
  assert.equal(isMarkedScan("https://example.com/r/abc123", "Android"), false);
  assert.equal(isMarkedScan(URL_, "Googlebot"), false);
  assert.equal(isMarkedScan(URL_, "Android"), true);
});

test("only the opening page's own same-site confirmation counts a scan", () => {
  const own = new Headers({ "x-pixeltag-scan": "1", "sec-fetch-site": "same-origin", origin: "https://pixel-tag.lovable.app" });
  assert.equal(isScanConfirmation(URL_, own), true);
  // A plain request (camera background preview, tapped link) carries no confirmation.
  assert.equal(isScanConfirmation(URL_, new Headers()), false);
  // Another website cannot post confirmations.
  assert.equal(isScanConfirmation(URL_, new Headers({ "x-pixeltag-scan": "1", "sec-fetch-site": "cross-site", origin: "https://evil.example" })), false);
  assert.equal(isScanConfirmation(URL_, new Headers({ "x-pixeltag-scan": "1", origin: "https://evil.example" })), false);
});

test("the opening page sends visitors on to the destination without exposing markup", () => {
  const html = scanLandingHtml('https://example.com/a?b=1&c="</script>');
  assert.match(html, /location\.replace/);
  assert.ok(!html.includes('"</script>'));
  assert.ok(html.includes("&amp;c=&quot;&lt;/script&gt;"));
});

test("camera and browser requests on one network share a marker even without cookies", async () => {
  const camera = await scanFingerprint("abc123", "192.0.2.1", "camera");
  const browser = await scanFingerprint("abc123", "192.0.2.1", "browser");
  assert.equal(camera, browser);
  assert.match(camera, /^[a-f0-9]{64}$/);
  assert.notEqual(camera, await scanFingerprint("abc123", "192.0.2.2", "browser"));
});

test("malformed or future cookies cannot block counts", () => {
  assert.equal(hasRecentScan("pt_scan_abc123=invalid", "abc123", NOW), false);
  assert.equal(hasRecentScan(scanCookie("abc123", NOW + 1000, true), "abc123", NOW), false);
});
