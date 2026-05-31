import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createWorker } from "tesseract.js";
import sharp from "sharp";

export type ParsedVendorInvoiceLine = {
  description: string | null;
  lineNumber: number;
  lineTotal: string;
  partNumber: string;
  quantity: number;
  unitCost: string;
};

export type ParsedVendorInvoice = {
  invoiceDate: Date | null;
  invoiceNumber: string | null;
  lines: ParsedVendorInvoiceLine[];
  poNumber: string | null;
  vendorName: string | null;
};

const receivingStorageRoot = path.join(process.cwd(), "data", "receiving");

const imageMimeTypes = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
  "image/tiff"
]);

function cleanText(value: string) {
  return value.replace(/\r/g, "").replace(/\t/g, " ").replace(/ +/g, " ").trim();
}

function parseMoney(value: string) {
  const normalized = value.replace(/[$,]/g, "").trim();
  const amount = Number.parseFloat(normalized);
  return Number.isFinite(amount) ? amount.toFixed(2) : "0.00";
}

function parseQuantity(value: string) {
  const quantity = Number.parseInt(value.replace(/[^\d]/g, ""), 10);
  return Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
}

function parseDate(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function extractHeaderField(text: string, patterns: RegExp[]) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      return cleanText(match[1]);
    }
  }

  return null;
}

function looksLikePartNumber(value: string) {
  const cleaned = value.trim();
  if (cleaned.length < 3 || cleaned.length > 40) {
    return false;
  }

  if (!/[A-Za-z0-9]/.test(cleaned)) {
    return false;
  }

  if (/^(total|subtotal|tax|invoice|amount|qty|quantity|description)$/i.test(cleaned)) {
    return false;
  }

  return /[A-Za-z0-9][A-Za-z0-9\-./_]*/.test(cleaned);
}

function parseLineFromTokens(tokens: string[], lineNumber: number): ParsedVendorInvoiceLine | null {
  if (tokens.length < 2) {
    return null;
  }

  const moneyMatches = tokens
    .map((token, index) => ({ index, value: token.replace(/[$,]/g, "") }))
    .filter((entry) => /^-?\d+(?:\.\d{1,2})?$/.test(entry.value));

  if (moneyMatches.length === 0) {
    return null;
  }

  const lineTotalToken = moneyMatches[moneyMatches.length - 1];
  const unitCostToken =
    moneyMatches.length > 1 ? moneyMatches[moneyMatches.length - 2] : lineTotalToken;

  const leadingTokens = tokens.slice(0, unitCostToken.index);
  if (leadingTokens.length === 0) {
    return null;
  }

  let partNumber = leadingTokens[0] ?? "";
  let descriptionStart = 1;
  let quantity = 1;

  if (leadingTokens.length >= 3 && /^\d+$/.test(leadingTokens[1] ?? "")) {
    partNumber = leadingTokens[0] ?? "";
    quantity = parseQuantity(leadingTokens[1] ?? "1");
    descriptionStart = 2;
  } else if (leadingTokens.length >= 2 && /^\d+$/.test(leadingTokens[leadingTokens.length - 1] ?? "")) {
    quantity = parseQuantity(leadingTokens[leadingTokens.length - 1] ?? "1");
    partNumber = leadingTokens[0] ?? "";
    descriptionStart = 1;
  }

  if (!looksLikePartNumber(partNumber)) {
    const candidate = leadingTokens.find((token) => looksLikePartNumber(token));
    if (!candidate) {
      return null;
    }

    partNumber = candidate;
  }

  const description = cleanText(leadingTokens.slice(descriptionStart).join(" ")) || null;
  const unitCost = parseMoney(unitCostToken.value);
  const lineTotal = parseMoney(lineTotalToken.value);

  return {
    description,
    lineNumber,
    lineTotal,
    partNumber: partNumber.toUpperCase(),
    quantity,
    unitCost
  };
}

export function parseVendorInvoiceText(rawText: string): ParsedVendorInvoice {
  const text = cleanText(rawText.replace(/\n+/g, "\n"));
  const vendorName =
    extractHeaderField(text, [
      /(?:vendor|supplier|from|sold by)\s*[:\-]?\s*(.+)/i,
      /^([A-Z0-9][A-Z0-9 &.'\-]{2,60})$/m
    ]) ?? null;

  const invoiceNumber =
    extractHeaderField(text, [
      /(?:invoice(?:\s*(?:no|number|#))?|inv(?:\s*(?:no|#))?)\s*[:\-#]?\s*([A-Z0-9\-./]+)/i
    ]) ?? null;

  const poNumber =
    extractHeaderField(text, [
      /(?:purchase order|p\.?o\.?(?:\s*(?:no|number|#))?)\s*[:\-#]?\s*([A-Z0-9\-./]+)/i,
      /(?:customer po|cust\.?\s*po)\s*[:\-#]?\s*([A-Z0-9\-./]+)/i
    ]) ?? null;

  const invoiceDateRaw =
    extractHeaderField(text, [
      /(?:invoice date|date)\s*[:\-]?\s*([0-9]{1,2}[\/\-][0-9]{1,2}[\/\-][0-9]{2,4})/i,
      /(?:invoice date|date)\s*[:\-]?\s*([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})/i
    ]) ?? null;

  const lines: ParsedVendorInvoiceLine[] = [];
  const rows = text.split("\n");

  for (const row of rows) {
    const trimmed = cleanText(row);
    if (!trimmed || trimmed.length < 5) {
      continue;
    }

    if (/^(total|subtotal|tax|balance due|amount due|ship to|bill to)/i.test(trimmed)) {
      continue;
    }

    const pipeTokens = trimmed
      .split("|")
      .map((token) => cleanText(token))
      .filter(Boolean);

    const tokens =
      pipeTokens.length >= 3
        ? pipeTokens
        : trimmed.split(/\s{2,}|\t+/).map((token) => cleanText(token)).filter(Boolean);

    const parsedLine = parseLineFromTokens(tokens, lines.length + 1);
    if (parsedLine) {
      lines.push(parsedLine);
    }
  }

  return {
    invoiceDate: invoiceDateRaw ? parseDate(invoiceDateRaw) : null,
    invoiceNumber,
    lines,
    poNumber,
    vendorName
  };
}

async function extractPdfText(buffer: Buffer) {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: buffer });

  try {
    const textResult = await parser.getText();
    return textResult.text ?? "";
  } finally {
    await parser.destroy();
  }
}

async function extractImageText(buffer: Buffer) {
  const normalized = await sharp(buffer)
    .rotate()
    .grayscale()
    .normalize()
    .png()
    .toBuffer();

  const worker = await createWorker("eng");
  try {
    const result = await worker.recognize(normalized);
    return result.data.text ?? "";
  } finally {
    await worker.terminate();
  }
}

export async function extractTextFromUpload({
  buffer,
  fileName,
  mimeType
}: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}) {
  const lowerName = fileName.toLowerCase();

  if (mimeType === "application/pdf" || lowerName.endsWith(".pdf")) {
    return extractPdfText(buffer);
  }

  if (
    imageMimeTypes.has(mimeType) ||
    /\.(jpe?g|png|webp|gif|bmp|tiff?)$/.test(lowerName)
  ) {
    return extractImageText(buffer);
  }

  if (
    mimeType.startsWith("text/") ||
    /\.(txt|csv|tsv)$/.test(lowerName)
  ) {
    return buffer.toString("utf8");
  }

  throw new Error("Unsupported file type. Upload a PDF, image, or text invoice file.");
}

export async function persistVendorInvoiceFile({
  buffer,
  invoiceId,
  originalName
}: {
  buffer: Buffer;
  invoiceId: number;
  originalName: string;
}) {
  const invoiceDir = path.join(receivingStorageRoot, String(invoiceId));
  await mkdir(invoiceDir, { recursive: true });

  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = path.join(invoiceDir, safeName);
  await writeFile(storagePath, buffer);

  return storagePath;
}

export async function processVendorInvoiceUpload({
  buffer,
  fileName,
  mimeType
}: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}) {
  const rawOcrText = await extractTextFromUpload({ buffer, fileName, mimeType });
  const parsed = parseVendorInvoiceText(rawOcrText);

  return {
    parsed,
    rawOcrText
  };
}
