import { BrowserMultiFormatReader } from "@zxing/browser";
import { Html5Qrcode } from "html5-qrcode";

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the photo on this device."));
    image.src = src;
  });
}

async function drawFileToJpegBlob(file: File, maxDimension = 1800): Promise<Blob> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      try {
        let width = bitmap.width;
        let height = bitmap.height;

        if (width > maxDimension || height > maxDimension) {
          const scale = maxDimension / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error("Could not prepare the photo for scanning.");
        }

        context.drawImage(bitmap, 0, 0, width, height);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.92)
        );

        if (!blob) {
          throw new Error("Could not convert the photo to JPEG.");
        }

        return blob;
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall back to Image() loading below for older browsers.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadHtmlImage(objectUrl);
    let width = image.naturalWidth;
    let height = image.naturalHeight;

    if (!width || !height) {
      throw new Error("Photo had no readable image data.");
    }

    if (width > maxDimension || height > maxDimension) {
      const scale = maxDimension / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Could not prepare the photo for scanning.");
    }

    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92)
    );

    if (!blob) {
      throw new Error("Could not convert the photo to JPEG.");
    }

    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function decodeWithZxingUrl(imageUrl: string): Promise<string> {
  const reader = new BrowserMultiFormatReader();
  const result = await reader.decodeFromImageUrl(imageUrl);
  return result.getText().trim();
}

async function decodeWithZxingElement(image: HTMLImageElement): Promise<string> {
  const reader = new BrowserMultiFormatReader();
  const result = await reader.decodeFromImageElement(image);
  return result.getText().trim();
}

async function decodeWithHtml5(file: File, scannerRegionId: string): Promise<string> {
  const scanner = new Html5Qrcode(scannerRegionId, { verbose: false });
  try {
    const result = await scanner.scanFile(file, false);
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
      error.message.includes("not found"))
  );
}

export async function decodeBarcodeFromPhoto(file: File, scannerRegionId: string): Promise<string> {
  if (!file.size) {
    throw new Error("The photo file was empty. Tap Take Photo of Barcode and try again.");
  }

  const jpegBlob = await drawFileToJpegBlob(file);
  const jpegFile = new File([jpegBlob], "barcode.jpg", { type: "image/jpeg" });
  const jpegUrl = URL.createObjectURL(jpegBlob);

  try {
    const attempts: Array<() => Promise<string>> = [
      () => decodeWithZxingUrl(jpegUrl),
      async () => {
        const image = await loadHtmlImage(jpegUrl);
        return decodeWithZxingElement(image);
      },
      () => decodeWithHtml5(jpegFile, scannerRegionId)
    ];

    let lastError: unknown;

    for (const attempt of attempts) {
      try {
        const decoded = await attempt();
        if (decoded) {
          return decoded;
        }
      } catch (error) {
        lastError = error;
        if (!isNotFoundError(error)) {
          throw error;
        }
      }
    }

    if (lastError instanceof Error && !isNotFoundError(lastError)) {
      throw lastError;
    }

    throw new Error(
      "No barcode was detected. Fill the screen with the barcode label, hold steady, use bright light, then try again — or type the part number below."
    );
  } finally {
    URL.revokeObjectURL(jpegUrl);
  }
}

export async function createPhotoPreviewUrl(file: File): Promise<string> {
  const jpegBlob = await drawFileToJpegBlob(file);
  return URL.createObjectURL(jpegBlob);
}
