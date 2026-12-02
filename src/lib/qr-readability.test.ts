import { test } from "node:test";
import { strict as assert } from "node:assert";
import QRCode from "qrcode";
import { checkQrColors, decodeQrPixels } from "./qr-readability";

test("black on white has 21:1 contrast and no warnings", () => {
  const result = checkQrColors("#000000", "#ffffff");
  assert.equal(result.contrast, 21);
  assert.deepEqual(result.warnings, []);
});

test("similar colors warn about low contrast", () => {
  const result = checkQrColors("#dddddd", "#ffffff");
  assert.ok(result.contrast < 4.5);
  assert.equal(result.warnings.length, 1);
});

test("white on black warns about inverted colors", () => {
  const result = checkQrColors("#ffffff", "#000000");
  assert.equal(result.contrast, 21);
  assert.equal(result.warnings.length, 1);
});

test("decoder verifies the actual payload and rejects a blank image", async () => {
  const payload = "https://example.com/";
  const qr = QRCode.create(payload, { errorCorrectionLevel: "H" });
  const scale = 8;
  const width = (qr.modules.size + 8) * scale;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let y = 0; y < qr.modules.size; y++) {
    for (let x = 0; x < qr.modules.size; x++) {
      if (!qr.modules.get(y, x)) continue;
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        const index = (((y + 4) * scale + dy) * width + (x + 4) * scale + dx) * 4;
        pixels[index] = 0; pixels[index + 1] = 0; pixels[index + 2] = 0;
      }
    }
  }
  assert.equal(await decodeQrPixels(pixels, width, width, payload), true);
  assert.equal(await decodeQrPixels(pixels, width, width, "different payload"), false);
  pixels.fill(255);
  assert.equal(await decodeQrPixels(pixels, width, width, payload), false);
});