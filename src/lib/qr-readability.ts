export type ReadabilityReport = {
  contrast: number;
  decoded: boolean | null;
  warnings: string[];
};

function luminance(hex: string): number {
  if (!/^#[\da-f]{6}$/i.test(hex)) throw new Error("Invalid color");
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return (channels[0] ?? 0) * 0.2126 + (channels[1] ?? 0) * 0.7152 + (channels[2] ?? 0) * 0.0722;
}

export function checkQrColors(dark: string, light: string) {
  const foreground = luminance(dark);
  const background = luminance(light);
  const contrast = (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  const warnings: string[] = [];
  if (contrast < 4.5) warnings.push("Low color contrast. Use a darker QR color and a lighter background.");
  if (foreground > background) warnings.push("Inverted colors. Some scanners need a dark code on a light background.");
  return { contrast, warnings };
}

export async function decodeQrPixels(pixels: Uint8ClampedArray, width: number, height: number, expected: string) {
  const { default: jsQR } = await import("jsqr");
  const code = jsQR(pixels, width, height, { inversionAttempts: "attemptBoth" });
  return code?.data === expected;
}

/** Browser-only image inspection; decoder is loaded only when a code exists. */
export async function inspectQrImage(source: string, expected: string, dark: string, light: string): Promise<ReadabilityReport> {
  const colors = checkQrColors(dark, light);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const decoded = await decodeQrPixels(pixels.data, canvas.width, canvas.height, expected);
    return {
      ...colors,
      decoded,
      warnings: [...colors.warnings, ...(decoded ? [] : ["This image could not be decoded. Try removing the logo, increasing the size, or using stronger contrast."])],
    };
  } catch {
    return { ...colors, decoded: null, warnings: [...colors.warnings, "The image check is unavailable. Test this code with your phone before sharing or printing."] };
  }
}