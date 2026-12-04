import { test } from "node:test";
import { strict as assert } from "node:assert";
import { destinationUpdate, trackedDestinationSchema } from "./link-destination";

test("a tracked destination can be replaced with another web address", () => {
  const destination = "https://example.org/new-menu";
  assert.equal(trackedDestinationSchema.parse(`  ${destination}  `), destination);
});

test("a destination edit leaves the short link and scan identifiers untouched", () => {
  assert.deepEqual(destinationUpdate("https://example.org/new-menu"), {
    destination: "https://example.org/new-menu",
  });
});

test("tracked destinations allow only valid HTTP and HTTPS links", () => {
  assert.equal(trackedDestinationSchema.safeParse("https://example.com/menu").success, true);
  assert.equal(trackedDestinationSchema.safeParse("http://example.com/menu").success, true);
  assert.equal(trackedDestinationSchema.safeParse("javascript:alert(1)").success, false);
  assert.equal(trackedDestinationSchema.safeParse("ftp://example.com/menu").success, false);
  assert.equal(trackedDestinationSchema.safeParse("not a web address").success, false);
});
