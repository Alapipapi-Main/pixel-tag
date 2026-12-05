import { test } from "node:test";
import { strict as assert } from "node:assert";
import { hasRecentScan, isMarkedScan, scanCookie, scanFingerprint } from "./scan-dedupe";

const NOW = 1_800_000_000_000;

test("a first marked visit is eligible and a browser opening 11 seconds later is suppressed", () => {
  assert.equal(hasRecentScan(null, "abc123", NOW), false);
  const cookie = scanCookie("abc123", NOW, true);
  assert.equal(hasRecentScan(cookie, "abc123", NOW + 11_000), true);
});

test("repeat requests are suppressed strictly within the 60-second window", () => {
  const cookie = scanCookie("abc123", NOW, true);
  assert.equal(hasRecentScan(cookie, "abc123", NOW + 59_999), true);
  assert.equal(hasRecentScan(cookie, "abc123", NOW + 60_000), false);
});

test("another code is not blocked by the cookie", () => {
  assert.equal(hasRecentScan(scanCookie("abc123", NOW, true), "def456", NOW), false);
});

test("plain links and automated previews are not scan candidates", () => {
  assert.equal(isMarkedScan("https://example.com/r/abc123", "Android"), false);
  assert.equal(isMarkedScan("https://example.com/r/abc123?s=1", "Googlebot"), false);
  assert.equal(isMarkedScan("https://example.com/r/abc123?s=1", "Android"), true);
});

test("camera and browser requests on one network share a marker even without cookies", async () => {
  const camera = await scanFingerprint("abc123", "192.0.2.1", "camera");
  const browser = await scanFingerprint("abc123", "192.0.2.1", "browser");
  assert.equal(camera, browser);
  assert.match(camera, /^[a-f0-9]{64}$/);
  assert.notEqual(camera, await scanFingerprint("abc123", "192.0.2.2", "browser"));
  assert.notEqual(camera, await scanFingerprint("def456", "192.0.2.1", "browser"));
});

test("malformed or future cookies cannot block counts", () => {
  assert.equal(hasRecentScan("pt_scan_abc123=invalid", "abc123", NOW), false);
  assert.equal(hasRecentScan(scanCookie("abc123", NOW + 1000, true), "abc123", NOW), false);
});