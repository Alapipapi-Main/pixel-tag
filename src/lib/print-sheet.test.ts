import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getPrintSheet } from "./print-sheet";

test("business card uses an 85 by 55 mm page with one code", () => {
  const sheet = getPrintSheet("business-card");
  assert.equal(sheet.width, 85);
  assert.equal(sheet.height, 55);
  assert.equal(sheet.cells.length, 1);
});

test("A6 flyer uses a 105 by 148 mm page with one code", () => {
  const sheet = getPrintSheet("a6");
  assert.equal(sheet.width, 105);
  assert.equal(sheet.height, 148);
  assert.equal(sheet.cells.length, 1);
});

test("sticker sheet fits 12 separate codes inside A4", () => {
  const sheet = getPrintSheet("stickers");
  assert.equal(sheet.width, 210);
  assert.equal(sheet.height, 297);
  assert.equal(sheet.cells.length, 12);
  for (const cell of sheet.cells) {
    assert.ok(cell.x >= 0 && cell.y >= 0);
    assert.ok(cell.x + cell.size <= sheet.width);
    assert.ok(cell.y + cell.size <= sheet.height);
  }
  for (const [index, cell] of sheet.cells.entries()) {
    for (const other of sheet.cells.slice(index + 1)) {
      assert.ok(cell.x + cell.size <= other.x || other.x + other.size <= cell.x ||
        cell.y + cell.size <= other.y || other.y + other.size <= cell.y);
    }
  }
});