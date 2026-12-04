import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  getNetworkScanVisitor,
  getScanVisitor,
  scanVisitorCookieHeader,
  SCAN_VISITOR_COOKIE,
} from "./scan-visitor.ts";

const VISITOR_ID = "c132a4fe-f634-43d2-8d0d-f63c49576ec0";

test("reuses a valid visitor cookie without issuing a new one", () => {
  const visitor = getScanVisitor(`other=value; ${SCAN_VISITOR_COOKIE}=${VISITOR_ID}`, () => {
    throw new Error("should not create another visitor id");
  });
  assert.equal(visitor, VISITOR_ID);
});

test("creates a visitor id when the cookie is missing or invalid", () => {
  assert.equal(
    getScanVisitor(null, () => VISITOR_ID),
    VISITOR_ID,
  );
  assert.equal(
    getScanVisitor(`${SCAN_VISITOR_COOKIE}=not-a-uuid`, () => VISITOR_ID),
    VISITOR_ID,
  );
});

test("network visitor id is stable for the same IP and user agent", async () => {
  const first = await getNetworkScanVisitor("203.0.113.1", "Example Browser/1.0");
  assert.equal(first, await getNetworkScanVisitor("203.0.113.1", "Example Browser/1.0"));
  assert.notEqual(first, await getNetworkScanVisitor("203.0.113.2", "Example Browser/1.0"));
  assert.notEqual(first, await getNetworkScanVisitor("203.0.113.1", "Another Browser/1.0"));
});

test("visitor cookie is http-only and long-lived", () => {
  const cookie = scanVisitorCookieHeader(VISITOR_ID, true);
  assert.match(cookie, /Max-Age=315360000/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Secure/);
});
