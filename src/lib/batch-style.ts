import type { QrStyle } from "./qr-render";

export function createBatchStyle(): QrStyle {
  return { size: 320, quality: "M", dark: "#0f172a", light: "#ffffff", logoDataUrl: "", frameStyle: "none", frameCaption: "SCAN ME" };
}

export function updateBatchStyle(style: QrStyle, changes: Partial<QrStyle>): QrStyle {
  const next = { ...style, ...changes };
  return next.logoDataUrl ? { ...next, quality: "H" } : next;
}