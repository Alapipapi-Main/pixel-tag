import { test } from "node:test";
import { strict as assert } from "node:assert";
import { qrOptions, type QrStyle } from "./qr-render";

const style: QrStyle = {
  size: 512, quality: "Q", dark: "#125640", light: "#ffffff",
  logoDataUrl: "", frameStyle: "box", frameCaption: "OPEN MENU",
};

test("batch rendering uses the chosen size and colors", () => {
  const options = qrOptions(style);
  assert.equal(options.width, 512);
  assert.deepEqual(options.color, { dark: "#125640", light: "#ffffff" });
});

test("batch rendering preserves each chosen quality without a logo", () => {
  for (const quality of ["L", "M", "Q", "H"] as const) {
    assert.equal(qrOptions({ ...style, quality }).errorCorrectionLevel, quality);
  }
});

test("a center logo forces Max correction and a wider quiet zone", () => {
  const options = qrOptions({ ...style, quality: "L", logoDataUrl: "data:image/png;base64,logo" });
  assert.equal(options.errorCorrectionLevel, "H");
  assert.equal(options.margin, 4);
  assert.equal(qrOptions(style).margin, 2);
});