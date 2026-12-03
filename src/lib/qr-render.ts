import QRCode from "qrcode";

export type FrameStyle = "none" | "simple" | "pill" | "box";
const FRAME_CAPTION_MAX = 20;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image failed to load"));
    img.src = src;
  });
}

export async function prepareLogoDataUrl(source: string): Promise<string> {
  const image = await loadImage(source);
  const scale = Math.min(1, 256 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image processing unavailable");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

export async function composeQrWithLogo(qrUrl: string, logoUrl: string, size: number): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return qrUrl;

  const qrImg = await loadImage(qrUrl);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrImg, 0, 0, size, size);
  ctx.imageSmoothingEnabled = true;

  const logoImg = await loadImage(logoUrl);
  const box = Math.round(size * 0.18);
  const pad = Math.round(box * 0.1);
  const radius = Math.round(box * 0.24);
  const x = (size - box) / 2;
  const y = (size - box) / 2;

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(x - pad, y - pad, box + pad * 2, box + pad * 2, radius);
  ctx.fill();

  const scale = Math.min(box / logoImg.width, box / logoImg.height);
  const w = logoImg.width * scale;
  const h = logoImg.height * scale;
  ctx.drawImage(logoImg, x + (box - w) / 2, y + (box - h) / 2, w, h);

  return canvas.toDataURL("image/png");
}

interface SvgOptions {
  size: number;
  margin: number;
  errorCorrectionLevel: "L" | "M" | "Q" | "H";
  dark: string;
  light: string;
  logoDataUrl: string;
}

export async function buildSvgString(payload: string, options: SvgOptions): Promise<string> {
  let svg = await QRCode.toString(payload, {
    type: "svg",
    width: options.size,
    margin: options.margin,
    errorCorrectionLevel: options.errorCorrectionLevel,
    color: { dark: options.dark, light: options.light },
  });

  if (options.logoDataUrl) {
    const viewBoxMatch = svg.match(/viewBox=["']([^"']+)["']/i);
    const viewBoxValues = viewBoxMatch?.[1]?.trim().split(/\s+/).map(Number);
    const viewBoxSize =
      viewBoxValues && viewBoxValues.length === 4 && viewBoxValues.every(Number.isFinite)
        ? Math.min(viewBoxValues[2] ?? options.size, viewBoxValues[3] ?? options.size)
        : options.size;
    const box = Math.round(viewBoxSize * 0.18);
    const pad = Math.round(box * 0.1);
    const radius = Math.round(box * 0.24);
    const viewBoxX = viewBoxValues?.length === 4 ? (viewBoxValues[0] ?? 0) : 0;
    const viewBoxY = viewBoxValues?.length === 4 ? (viewBoxValues[1] ?? 0) : 0;
    const x = viewBoxX + (viewBoxSize - box) / 2;
    const y = viewBoxY + (viewBoxSize - box) / 2;
    const logoUrl = options.logoDataUrl.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
    const overlay =
      `<rect x="${x - pad}" y="${y - pad}" width="${box + pad * 2}" height="${box + pad * 2}" rx="${radius}" fill="${options.light}"/>` +
      `<image href="${logoUrl}" xlink:href="${logoUrl}" x="${x}" y="${y}" width="${box}" height="${box}" preserveAspectRatio="xMidYMid meet"/>`;
    if (!/\sxmlns:xlink=/i.test(svg)) {
      svg = svg.replace(/<svg\b/i, `<svg xmlns:xlink="http://www.w3.org/1999/xlink"`);
    }
    svg = svg.replace("</svg>", `${overlay}</svg>`);
  }

  return svg;
}

type FrameLayout = { width: number; height: number; pad: number; captionH: number };

function getFrameLayout(size: number): FrameLayout {
  const pad = Math.round(size * 0.06);
  const captionH = Math.round(size * 0.2);
  return { width: size + pad * 2, height: size + pad * 2 + captionH, pad, captionH };
}

function cleanCaption(caption: string) {
  return caption.trim().slice(0, FRAME_CAPTION_MAX) || "SCAN ME";
}

export async function applyFrame(qrUrl: string, style: FrameStyle, caption: string, dark: string, light: string): Promise<string> {
  if (style === "none") return qrUrl;
  const qr = await loadImage(qrUrl);
  const size = qr.width;
  const { width, height, pad, captionH } = getFrameLayout(size);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return qrUrl;
  const text = cleanCaption(caption);
  const radius = Math.round(size * 0.06);
  const fontSize = Math.round(captionH * 0.38);
  const font = `700 ${fontSize}px "Space Grotesk", "Manrope", sans-serif`;
  try {
    await document.fonts?.load(font);
  } catch {
    // fallback font is fine
  }

  ctx.fillStyle = style === "box" ? dark : light;
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, radius);
  ctx.fill();
  if (style === "box") {
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.roundRect(pad / 2, pad / 2, size + pad, size + pad, radius * 0.7);
    ctx.fill();
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, pad, pad, size, size);
  ctx.imageSmoothingEnabled = true;

  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const cy = size + pad * 2 + captionH / 2 - pad / 2;
  if (style === "pill") {
    const pillW = Math.min(width - pad * 2, ctx.measureText(text).width + fontSize * 2);
    const pillH = Math.round(captionH * 0.72);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.roundRect((width - pillW) / 2, cy - pillH / 2, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.fillStyle = light;
  } else {
    ctx.fillStyle = style === "box" ? light : dark;
  }
  ctx.fillText(text, width / 2, cy, width - pad * 3);
  return canvas.toDataURL("image/png");
}

function escapeXml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function frameSvg(innerSvg: string, size: number, style: FrameStyle, caption: string, dark: string, light: string) {
  if (style === "none") return innerSvg;
  const { width, height, pad, captionH } = getFrameLayout(size);
  const radius = Math.round(size * 0.06);
  const fontSize = Math.round(captionH * 0.38);
  const text = escapeXml(cleanCaption(caption));
  const cy = size + pad * 2 + captionH / 2 - pad / 2;
  const cleanedInnerSvg = innerSvg.replace(/<\?xml[^>]*\?>/i, "").trim();
  const innerMatch = cleanedInnerSvg.match(/^<svg\b[^>]*>([\s\S]*)<\/svg>\s*$/i);
  const innerViewBox = cleanedInnerSvg.match(/\bviewBox=["']([^"']+)["']/i)?.[1] ?? `0 0 ${size} ${size}`;
  const inner = innerMatch
    ? `<svg x="${pad}" y="${pad}" width="${size}" height="${size}" viewBox="${innerViewBox}" preserveAspectRatio="xMidYMid meet">${innerMatch[1]}</svg>`
    : "";
  let shapes = `<rect width="${width}" height="${height}" rx="${radius}" fill="${style === "box" ? dark : light}"/>`;
  if (style === "box") {
    shapes += `<rect x="${pad / 2}" y="${pad / 2}" width="${size + pad}" height="${size + pad}" rx="${radius * 0.7}" fill="${light}"/>`;
  }
  let label = "";
  const textFill = style === "box" || style === "pill" ? light : dark;
  if (style === "pill") {
    const pillW = Math.min(width - pad * 2, text.length * fontSize * 0.7 + fontSize * 2);
    const pillH = Math.round(captionH * 0.72);
    label += `<rect x="${(width - pillW) / 2}" y="${cy - pillH / 2}" width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="${dark}"/>`;
  }
  label += `<text x="${width / 2}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="Space Grotesk, Manrope, Arial, sans-serif" font-weight="700" font-size="${fontSize}" fill="${textFill}">${text}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${shapes}${inner}${label}</svg>`;
}

export type QrStyle = {
  size: number;
  quality: "L" | "M" | "Q" | "H";
  dark: string;
  light: string;
  logoDataUrl: string;
  frameStyle: FrameStyle;
  frameCaption: string;
};

export function qrOptions(style: QrStyle) {
  return {
    width: style.size,
    margin: style.logoDataUrl ? 4 : 2,
    errorCorrectionLevel: style.logoDataUrl ? "H" as const : style.quality,
    color: { dark: style.dark, light: style.light },
  };
}

export async function renderStyledQr(payload: string, style: QrStyle, format: "png" | "svg") {
  const options = qrOptions(style);
  if (format === "svg") {
    const svg = await buildSvgString(payload, {
      size: style.size, margin: options.margin,
      errorCorrectionLevel: options.errorCorrectionLevel,
      dark: style.dark, light: style.light, logoDataUrl: style.logoDataUrl,
    });
    return frameSvg(svg, style.size, style.frameStyle, style.frameCaption, style.dark, style.light);
  }
  let image = await QRCode.toDataURL(payload, options);
  if (style.logoDataUrl) image = await composeQrWithLogo(image, style.logoDataUrl, style.size);
  return applyFrame(image, style.frameStyle, style.frameCaption, style.dark, style.light);
}
