export type PrintLayout = "business-card" | "a6" | "stickers";

export const printLayouts: { value: PrintLayout; label: string }[] = [
  { value: "business-card", label: "Business card · 85 × 55 mm" },
  { value: "a6", label: "A6 flyer · 105 × 148 mm" },
  { value: "stickers", label: "A4 stickers · 12 codes" },
];

/** Millimetres; the image fits inside each square without stretching its frame. */
export function getPrintSheet(layout: PrintLayout) {
  if (layout === "business-card") {
    return { width: 85, height: 55, cells: [{ x: 22.5, y: 7.5, size: 40 }] };
  }
  if (layout === "a6") {
    return { width: 105, height: 148, cells: [{ x: 12.5, y: 34, size: 80 }] };
  }
  return {
    width: 210,
    height: 297,
    cells: Array.from({ length: 12 }, (_, index) => ({
      x: 17.5 + (index % 3) * 62.5,
      y: 23.5 + Math.floor(index / 3) * 66.5,
      size: 50,
    })),
  };
}

export async function createPrintSheet(imageDataUrl: string, layout: PrintLayout) {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setTitle("Pixel Tag — QR print sheet");
  pdf.setCreator("Pixel Tag");
  const sheet = getPrintSheet(layout);
  const pt = 72 / 25.4;
  const page = pdf.addPage([sheet.width * pt, sheet.height * pt]);
  const image = await pdf.embedPng(imageDataUrl);
  for (const cell of sheet.cells) {
    const fit = image.scaleToFit(cell.size * pt, cell.size * pt);
    page.drawImage(image, {
      x: cell.x * pt + (cell.size * pt - fit.width) / 2,
      y: cell.y * pt + (cell.size * pt - fit.height) / 2,
      width: fit.width,
      height: fit.height,
    });
  }
  const bytes = await pdf.save();
  return new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
}