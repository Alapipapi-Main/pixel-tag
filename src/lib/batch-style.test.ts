import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createBatchStyle, updateBatchStyle } from "./batch-style";

test("batch styling starts independently with defaults", () => {
  const main = createBatchStyle();
  const batch = createBatchStyle();
  main.size = 512;
  main.frameStyle = "box";
  assert.equal(batch.size, 320);
  assert.equal(batch.frameStyle, "none");
  const changed = updateBatchStyle(batch, { dark: "#125640", frameCaption: "MENU" });
  assert.equal(main.dark, "#0f172a");
  assert.equal(main.frameCaption, "SCAN ME");
  assert.equal(changed.dark, "#125640");
  assert.equal(changed.frameCaption, "MENU");
});

test("batch logo locks quality to Max until removed", () => {
  const logo = updateBatchStyle(createBatchStyle(), { logoDataUrl: "data:image/png;base64,logo", quality: "L" });
  assert.equal(logo.quality, "H");
  assert.equal(updateBatchStyle(logo, { quality: "M" }).quality, "H");
  assert.equal(updateBatchStyle(logo, { logoDataUrl: "", quality: "L" }).quality, "L");
});