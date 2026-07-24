import { BrowserMultiFormatReader } from "@zxing/browser";
import { Html5Qrcode } from "html5-qrcode";
import { createWorker } from "tesseract.js";
import { normalizePartNumber } from "@/lib/normalizePartNumber";

type CanvasVariant = {
  blob: Blob;
  label: string;
};

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the photo on this device."));
    image.src = src;
  });
}

async function canvasToJpegBlob(canvas: HTMLCanvasElement, quality = 0.92): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) {
    throw new Error("Could not convert the photo to JPEG.");
  }
  return blob;
}

function drawSourceToCanvas(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  options: {
    contrast?: number;
    cropCenter?: number;
    grayscale?: boolean;
    invert?: boolean;
    maxDimension?: number;
    rotateDegrees?: number;
    scale?: number;
  } = {}
) {
  const maxDimension = options.maxDimension ?? 1800;
  const scale = options.scale ?? 1;
  const rotateDegrees = options.rotateDegrees ?? 0;
  const cropCenter = Math.min(Math.max(options.cropCenter ?? 1, 0.45), 1);

  const cropWidth = Math.round(sourceWidth * cropCenter);
  const cropHeight = Math.round(sourceHeight * cropCenter);
  const cropX = Math.round((sourceWidth - cropWidth) / 2);
  const cropY = Math.round((sourceHeight - cropHeight) / 2);

  let width = Math.round(cropWidth * scale);
  let height = Math.round(cropHeight * scale);

  if (width > maxDimension || height > maxDimension) {
    const fit = maxDimension / Math.max(width, height);
    width = Math.round(width * fit);
    height = Math.round(height * fit);
  }

  const radians = (rotateDegrees * Math.PI) / 180;
  const rotatedWidth =
    Math.abs(width * Math.cos(radians)) + Math.abs(height * Math.sin(radians));
  const rotatedHeight =
    Math.abs(width * Math.sin(radians)) + Math.abs(height * Math.cos(radians));

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(rotatedWidth));
  canvas.height = Math.max(1, Math.round(rotatedHeight));
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not prepare the photo for scanning.");
  }

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  if (rotateDegrees) {
    context.rotate(radians);
  }
  context.drawImage(
    source,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    -width / 2,
    -height / 2,
    width,
    height
  );

  if (options.grayscale || options.contrast || options.invert) {
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const contrast = options.contrast ?? 1;
    const intercept = 128 * (1 - contrast);

    for (let index = 0; index < data.length; index += 4) {
      let red = data[index];
      let green = data[index + 1];
      let blue = data[index + 2];

      if (options.grayscale) {
        const gray = 0.299 * red + 0.587 * green + 0.114 * blue;
        red = gray;
        green = gray;
        blue = gray;
      }

      red = red * contrast + intercept;
      green = green * contrast + intercept;
      blue = blue * contrast + intercept;

      if (options.invert) {
        red = 255 - red;
        green = 255 - green;
        blue = 255 - blue;
      }

      data[index] = Math.max(0, Math.min(255, red));
      data[index + 1] = Math.max(0, Math.min(255, green));
      data[index + 2] = Math.max(0, Math.min(255, blue));
    }

    context.putImageData(imageData, 0, 0);
  }

  return canvas;
}

async function buildDecodeVariants(file: File): Promise<CanvasVariant[]> {
  const objectUrl = URL.createObjectURL(file);
  const variants: CanvasVariant[] = [];

  try {
    let source: CanvasImageSource;
    let sourceWidth = 0;
    let sourceHeight = 0;
    let bitmap: ImageBitmap | null = null;

    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        source = bitmap;
        sourceWidth = bitmap.width;
        sourceHeight = bitmap.height;
      } catch {
        // Fall through to HTMLImageElement.
      }
    }

    if (!sourceWidth || !sourceHeight) {
      const image = await loadHtmlImage(objectUrl);
      source = image;
      sourceWidth = image.naturalWidth;
      sourceHeight = image.naturalHeight;
    }

    if (!sourceWidth || !sourceHeight) {
      throw new Error("Photo had no readable image data.");
    }

    const recipes: Array<{
      contrast?: number;
      cropCenter?: number;
      grayscale?: boolean;
      invert?: boolean;
      label: string;
      maxDimension?: number;
      rotateDegrees?: number;
      scale?: number;
    }> = [
      { label: "standard", maxDimension: 1800 },
      { label: "grayscale-contrast", grayscale: true, contrast: 1.45, maxDimension: 1800 },
      { label: "center-zoom", cropCenter: 0.7, scale: 1.35, grayscale: true, contrast: 1.55 },
      { label: "tight-zoom", cropCenter: 0.55, scale: 1.6, grayscale: true, contrast: 1.7 },
      { label: "inverted", grayscale: true, contrast: 1.5, invert: true },
      { label: "rotate-cw5", rotateDegrees: 5, grayscale: true, contrast: 1.4, cropCenter: 0.8 },
      { label: "rotate-ccw5", rotateDegrees: -5, grayscale: true, contrast: 1.4, cropCenter: 0.8 },
      { label: "rotate-cw10", rotateDegrees: 10, grayscale: true, contrast: 1.45, cropCenter: 0.75 },
      { label: "rotate-ccw10", rotateDegrees: -10, grayscale: true, contrast: 1.45, cropCenter: 0.75 },
      { label: "hires", maxDimension: 2400, grayscale: true, contrast: 1.35 }
    ];

    for (const recipe of recipes) {
      const canvas = drawSourceToCanvas(source!, sourceWidth, sourceHeight, recipe);
      variants.push({
        blob: await canvasToJpegBlob(canvas),
        label: recipe.label
      });
    }

    return variants;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function decodeWithZxingUrl(imageUrl: string): Promise<string> {
  const reader = new BrowserMultiFormatReader();
  const result = await reader.decodeFromImageUrl(imageUrl);
  return result.getText().trim();
}

async function decodeWithHtml5(file: File, scannerRegionId: string): Promise<string> {
  const scanner = new Html5Qrcode(scannerRegionId, { verbose: false });
  try {
    const result = await scanner.scanFile(file, true);
    return result.trim();
  } finally {
    try {
      scanner.clear();
    } catch {
      // Region may already be cleared.
    }
  }
}

function isNotFoundError(error: unknown) {
  return (
    error instanceof Error &&
    (error.name === "NotFoundException" ||
      error.message.includes("No MultiFormat Readers") ||
      error.message.includes("not found") ||
      error.message.toLowerCase().includes("no barcode"))
  );
}

function extractLikelyPartNumbers(ocrText: string) {
  const candidates = new Set<string>();
  const patterns = [
    /\b\d{5,}-\d{2}-[A-Z0-9]{1,3}\b/gi,
    /\b[A-Z]{1,5}[-_]?\d{4,}[A-Z0-9-]*\b/g,
    /\b\d{8,14}\b/g,
    /\b[A-Z0-9]{3,}[-][A-Z0-9-]{3,}\b/g
  ];

  for (const pattern of patterns) {
    for (const match of ocrText.matchAll(pattern)) {
      const normalized = normalizePartNumber(match[0] ?? "");
      if (normalized.length >= 5) {
        candidates.add(normalized);
      }
    }
  }

  return [...candidates].sort((left, right) => right.length - left.length);
}

async function decodeWithOcrFallback(file: File): Promise<string | null> {
  const worker = await createWorker("eng");
  try {
    const {
      data: { text }
    } = await worker.recognize(file);
    const [best] = extractLikelyPartNumbers(text);
    return best ?? null;
  } finally {
    await worker.terminate();
  }
}

export async function decodeBarcodeFromPhoto(file: File, scannerRegionId: string): Promise<string> {
  if (!file.size) {
    throw new Error("The photo file was empty. Tap Take Photo of Barcode and try again.");
  }

  const variants = await buildDecodeVariants(file);
  let lastError: unknown;

  for (const variant of variants) {
    const jpegFile = new File([variant.blob], `${variant.label}.jpg`, { type: "image/jpeg" });
    const jpegUrl = URL.createObjectURL(variant.blob);

    try {
      const attempts: Array<() => Promise<string>> = [
        () => decodeWithZxingUrl(jpegUrl),
        () => decodeWithHtml5(jpegFile, scannerRegionId)
      ];

      for (const attempt of attempts) {
        try {
          const decoded = await attempt();
          if (decoded) {
            return normalizePartNumber(decoded) || decoded.trim();
          }
        } catch (error) {
          lastError = error;
          if (!isNotFoundError(error)) {
            // Keep trying other variants for transient decoder failures.
          }
        }
      }
    } finally {
      URL.revokeObjectURL(jpegUrl);
    }
  }

  try {
    const ocrPartNumber = await decodeWithOcrFallback(variants[0]?.blob
      ? new File([variants[0].blob], "ocr.jpg", { type: "image/jpeg" })
      : file);

    if (ocrPartNumber) {
      return ocrPartNumber;
    }
  } catch (error) {
    lastError = error;
  }

  if (lastError instanceof Error && !isNotFoundError(lastError)) {
    throw lastError;
  }

  throw new Error(
    "No barcode was detected. Move closer, fill the frame with the label, reduce glare, then try again — or type the part number below."
  );
}

export async function createPhotoPreviewUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);

  try {
    let source: CanvasImageSource;
    let sourceWidth = 0;
    let sourceHeight = 0;

    if (typeof createImageBitmap === "function") {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        source = bitmap;
        sourceWidth = bitmap.width;
        sourceHeight = bitmap.height;
        const canvas = drawSourceToCanvas(source, sourceWidth, sourceHeight, {
          maxDimension: 1200
        });
        const blob = await canvasToJpegBlob(canvas, 0.85);
        bitmap.close();
        return URL.createObjectURL(blob);
      } catch {
        // Fall through.
      }
    }

    const image = await loadHtmlImage(objectUrl);
    const canvas = drawSourceToCanvas(image, image.naturalWidth, image.naturalHeight, {
      maxDimension: 1200
    });
    const blob = await canvasToJpegBlob(canvas, 0.85);
    return URL.createObjectURL(blob);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
