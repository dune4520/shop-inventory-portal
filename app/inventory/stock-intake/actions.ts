"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { normalizePartNumber } from "@/lib/normalizePartNumber";
import { applyInventoryEnrichment, lookupPartEnrichment } from "@/services/partEnrichment";
import { previewInventoryPart } from "@/services/inventoryPartPreview";

export type StockIntakeFormState = {
  error?: string;
  message?: string;
  ok: boolean;
};

export type BulkImportFormState = {
  error?: string;
  message?: string;
  ok: boolean;
};

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readOptionalString(formData: FormData, key: string) {
  const value = readString(formData, key);
  return value.length > 0 ? value : null;
}

function readInteger(formData: FormData, key: string, defaultValue = 0) {
  const value = Number.parseInt(readString(formData, key), 10);
  return Number.isFinite(value) ? value : defaultValue;
}

function readMoney(formData: FormData, key: string) {
  const value = readString(formData, key);
  return value.length > 0 ? value : "0";
}

function readBoolean(formData: FormData, key: string) {
  return formData.get(key) === "on";
}

export async function previewStockPartLookup(rawPartNumber: string) {
  return previewInventoryPart(rawPartNumber);
}

export async function receiveStockItem(
  _prevState: StockIntakeFormState,
  formData: FormData
): Promise<StockIntakeFormState> {
  try {
    const partNumber = normalizePartNumber(readString(formData, "partNumber"));
    const quantityToAdd = Math.max(readInteger(formData, "quantityOnHand", 0), 0);
    const replaceQuantity = readBoolean(formData, "replaceQuantity");

    if (!partNumber) {
      return { error: "Scan or enter a part number.", ok: false };
    }

    if (quantityToAdd <= 0) {
      return { error: "Enter a quantity greater than zero for stock intake.", ok: false };
    }

    const manualDescription = readOptionalString(formData, "description");
    const manualManufacturer = readOptionalString(formData, "manufacturer");
    const manualCategory = readOptionalString(formData, "category");
    const manualImageUrl = readOptionalString(formData, "imageUrl");

    const existing = await prisma.inventory.findUnique({
      where: { partNumber }
    });

    const enrichment = existing ? null : await lookupPartEnrichment(partNumber);
    const nextQuantity = existing
      ? replaceQuantity
        ? quantityToAdd
        : existing.quantityOnHand + quantityToAdd
      : quantityToAdd;

    await prisma.inventory.upsert({
      where: { partNumber },
      create: {
        partNumber,
        binLocation: readOptionalString(formData, "binLocation"),
        category: manualCategory ?? enrichment?.category ?? null,
        cccListPrice: readMoney(formData, "cccListPrice"),
        costPrice: readMoney(formData, "costPrice"),
        description: manualDescription ?? enrichment?.description ?? null,
        imageUrl: manualImageUrl ?? enrichment?.imageUrl ?? null,
        manufacturer: manualManufacturer ?? enrichment?.manufacturer ?? null,
        quantityOnHand: nextQuantity,
        reorderPoint: readInteger(formData, "reorderPoint"),
        vinPrefix: readOptionalString(formData, "vinPrefix") ?? enrichment?.vinPrefix ?? null
      },
      update: {
        binLocation: readOptionalString(formData, "binLocation") ?? undefined,
        category: manualCategory ?? undefined,
        cccListPrice: readMoney(formData, "cccListPrice"),
        costPrice: readMoney(formData, "costPrice"),
        description: manualDescription ?? undefined,
        imageUrl: manualImageUrl ?? undefined,
        manufacturer: manualManufacturer ?? undefined,
        quantityOnHand: nextQuantity,
        reorderPoint: readInteger(formData, "reorderPoint"),
        vinPrefix: readOptionalString(formData, "vinPrefix") ?? undefined
      }
    });

    await applyInventoryEnrichment(partNumber);

    revalidatePath("/inventory");
    revalidatePath("/inventory/stock-intake");
    revalidatePath("/mobile/stock-intake");

    const actionLabel = existing
      ? replaceQuantity
        ? "set stock to"
        : "added"
      : "created with";

    return {
      message: `${partNumber} ${actionLabel} ${quantityToAdd} unit(s). Total on hand: ${nextQuantity}. No repair order was attached.`,
      ok: true
    };
  } catch (error) {
    console.error("receiveStockItem failed:", error);
    return {
      error: error instanceof Error ? error.message : "Unable to save stock intake.",
      ok: false
    };
  }
}

type CsvRow = {
  binLocation?: string | null;
  category?: string | null;
  cccListPrice?: string;
  costPrice?: string;
  description?: string | null;
  manufacturer?: string | null;
  partNumber: string;
  quantityOnHand: number;
  reorderPoint?: number;
  vinPrefix?: string | null;
};

function parseCsvLine(line: string) {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  cells.push(current.trim());
  return cells;
}

function parseInventoryCsv(content: string): CsvRow[] {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return [];
  }

  const header = parseCsvLine(lines[0]).map((cell) => cell.toLowerCase());
  const partNumberIndex = header.indexOf("partnumber");
  const quantityIndex = header.indexOf("quantityonhand");

  if (partNumberIndex === -1 || quantityIndex === -1) {
    throw new Error(
      "CSV must include headers partNumber and quantityOnHand. Optional: description, manufacturer, category, binLocation, reorderPoint, costPrice, cccListPrice, vinPrefix."
    );
  }

  const indexFor = (name: string) => header.indexOf(name);

  return lines.slice(1).flatMap((line) => {
    const cells = parseCsvLine(line);
    const partNumber = normalizePartNumber(cells[partNumberIndex] ?? "");

    if (!partNumber) {
      return [];
    }

    const quantityOnHand = Number.parseInt(cells[quantityIndex] ?? "0", 10);

    return [
      {
        partNumber,
        quantityOnHand: Number.isFinite(quantityOnHand) ? Math.max(quantityOnHand, 0) : 0,
        description: cells[indexFor("description")] || null,
        manufacturer: cells[indexFor("manufacturer")] || null,
        category: cells[indexFor("category")] || null,
        binLocation: cells[indexFor("binlocation")] || null,
        reorderPoint: Number.parseInt(cells[indexFor("reorderpoint")] ?? "0", 10) || 0,
        costPrice: cells[indexFor("costprice")] || "0",
        cccListPrice: cells[indexFor("ccclistprice")] || "0",
        vinPrefix: cells[indexFor("vinprefix")] || null
      }
    ];
  });
}

export async function bulkImportInventoryCsv(
  _prevState: BulkImportFormState,
  formData: FormData
): Promise<BulkImportFormState> {
  try {
    const file = formData.get("csvFile");
    const replaceQuantity = readBoolean(formData, "replaceQuantity");

    if (!(file instanceof File) || file.size === 0) {
      return { error: "Choose a CSV file to import.", ok: false };
    }

    const rows = parseInventoryCsv(await file.text());

    if (rows.length === 0) {
      return { error: "No valid rows were found in that CSV.", ok: false };
    }

    if (rows.length > 5000) {
      return { error: "Import up to 5000 rows per file. Split large files and import in batches.", ok: false };
    }

    let created = 0;
    let updated = 0;

    for (const row of rows) {
      const existing = await prisma.inventory.findUnique({
        where: { partNumber: row.partNumber }
      });

      const nextQuantity = existing
        ? replaceQuantity
          ? row.quantityOnHand
          : existing.quantityOnHand + row.quantityOnHand
        : row.quantityOnHand;

      await prisma.inventory.upsert({
        where: { partNumber: row.partNumber },
        create: {
          partNumber: row.partNumber,
          description: row.description,
          manufacturer: row.manufacturer,
          category: row.category,
          binLocation: row.binLocation,
          quantityOnHand: nextQuantity,
          reorderPoint: row.reorderPoint ?? 0,
          costPrice: row.costPrice ?? "0",
          cccListPrice: row.cccListPrice ?? "0",
          vinPrefix: row.vinPrefix
        },
        update: {
          description: row.description ?? undefined,
          manufacturer: row.manufacturer ?? undefined,
          category: row.category ?? undefined,
          binLocation: row.binLocation ?? undefined,
          quantityOnHand: nextQuantity,
          reorderPoint: row.reorderPoint ?? undefined,
          costPrice: row.costPrice ?? undefined,
          cccListPrice: row.cccListPrice ?? undefined,
          vinPrefix: row.vinPrefix ?? undefined
        }
      });

      if (existing) {
        updated += 1;
      } else {
        created += 1;
      }
    }

    revalidatePath("/inventory");
    revalidatePath("/inventory/stock-intake");

    return {
      message: `Imported ${rows.length} row(s): ${created} new part number(s), ${updated} updated. Enrichment can be run later from Inventory using Enrich Blanks.`,
      ok: true
    };
  } catch (error) {
    console.error("bulkImportInventoryCsv failed:", error);
    return {
      error: error instanceof Error ? error.message : "CSV import failed.",
      ok: false
    };
  }
}
