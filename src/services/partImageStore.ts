import fs from "fs/promises";
import path from "path";
import sharp from "sharp";

const browserUserAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125 Safari/537.36";

function safePartImageFilename(partNumber: string) {
  const cleaned = partNumber.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "");
  return (cleaned || "part").slice(0, 120);
}

export async function persistPartImageLocally(
  partNumber: string,
  imageUrl: string
): Promise<string | null> {
  if (!imageUrl || imageUrl.startsWith("/images/inventory/")) {
    return imageUrl.startsWith("/") ? imageUrl : null;
  }

  const filename = `${safePartImageFilename(partNumber)}.webp`;
  const directory = path.join(process.cwd(), "public", "images", "inventory");
  const outputPath = path.join(directory, filename);
  const publicPath = `/images/inventory/${filename}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(imageUrl, {
      cache: "no-store",
      headers: {
        Accept: "image/*",
        "User-Agent": browserUserAgent
      },
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("text/html")) {
      return null;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length < 256) {
      return null;
    }

    await fs.mkdir(directory, { recursive: true });
    await sharp(buffer)
      .rotate()
      .resize({ width: 1200, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(outputPath);

    return publicPath;
  } catch {
    return null;
  }
}
