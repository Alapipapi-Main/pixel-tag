import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  SCAN_COOKIE,
  SCAN_WINDOW_MS,
  buildScanCookie,
  parseScanMarks,
  scanCookieHeader,
  shouldCountScan,
} from "./scan-dedupe";

const NOW = 1_800_000_000_000;

test("a first scan counts and a repeat inside 24 hours does not", () => {
  const marks = parseScanMarks(null);
  assert.equal(shouldCountScan(marks, "abc123", NOW), true);

  const after = parseScanMarks(`${SCAN_COOKIE}=${buildScanCookie(marks, "abc123", NOW)}`);
  assert.equal(shouldCountScan(after, "abc123", NOW + 60_000), false);
});

test("the same code counts again after the 24 hour window", () => {
  const marks = parseScanMarks(`${SCAN_COOKIE}=abc123:${NOW}`);
  assert.equal(shouldCountScan(marks, "abc123", NOW + SCAN_WINDOW_MS - 1), false);
  assert.equal(shouldCountScan(marks, "abc123", NOW + SCAN_WINDOW_MS), true);
});

test("one code's mark never silences another code", () => {
  const marks = parseScanMarks(`${SCAN_COOKIE}=abc123:${NOW}`);
  assert.equal(shouldCountScan(marks, "def456", NOW), true);
});

test("malformed marks are ignored and the cookie stays small and readable", () => {
  const marks = parseScanMarks(`${SCAN_COOKIE}=bad!:${NOW}.ok123:notanumber.short:1`);
  assert.deepEqual(marks, { short: 1 });

  const many = Object.fromEntries(
    Array.from({ length: 30 }, (_, i) => [`slug${i.toString().padStart(3, "0")}`, NOW - i]),
  );
  const value = buildScanCookie(many, "newslug", NOW + 1000);
  assert.equal(value.split(".").length, 24);
  assert.ok(value.startsWith("newslug:"));
  assert.match(scanCookieHeader(value), /Max-Age=86400/);
});
