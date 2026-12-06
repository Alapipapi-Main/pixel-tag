import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScanPage, isAutomatedRequest } from "./scan-page";

test("scan page confirms the scan from the browser before opening the destination", () => {
  const html = buildScanPage("abc123", "https://example.com/menu?a=1&b=2");
  assert.match(html, /method:"POST"/);
  assert.match(html, /"\/r\/abc123"/);
  assert.match(html, /https:\/\/example\.com\/menu\?a=1\\u0026b=2/);
});

test("scan page cannot be broken out of by the destination", () => {
  const html = buildScanPage("abc123", 'https://example.com/</script><script>alert(1)</script>');
  assert.equal(html.match(/<script>/g)?.length, 1);
  assert.equal(html.match(/<\/script>/g)?.length, 1);
});

test("link previews and preloads are not counted as scans", () => {
  const phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1";
  assert.equal(isAutomatedRequest(new Headers({ "user-agent": phone })), false);
  assert.equal(isAutomatedRequest(new Headers({ "user-agent": phone, "sec-purpose": "prefetch" })), true);
  assert.equal(isAutomatedRequest(new Headers({ "user-agent": "WhatsApp/2.23" })), true);
  assert.equal(isAutomatedRequest(new Headers({ "user-agent": "Googlebot/2.1" })), true);
  assert.equal(isAutomatedRequest(new Headers({})), true);
});
