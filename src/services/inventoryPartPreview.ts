import { prisma } from "@/lib/prisma";
import { normalizePartNumber } from "@/lib/normalizePartNumber";
import { lookupPartEnrichment } from "@/services/partEnrichment";

export type InventoryPartPreview = {
  category?: string | null;
  description?: string | null;
  error?: string;
  imageUrl?: string | null;
  inCatalog: boolean;
  manufacturer?: string | null;
  ok: boolean;
  partNumber: string;
  quantityOnHand?: number;
  sourceName?: string | null;
  sourceUrl?: string | null;
};

export async function previewInventoryPart(rawPartNumber: string): Promise<InventoryPartPreview> {
  const partNumber = normalizePartNumber(rawPartNumber);

  if (!partNumber) {
    return {
      error: "Enter or scan a valid part number first.",
      inCatalog: false,
      ok: false,
      partNumber: ""
    };
  }

  const existing = await prisma.inventory.findUnique({
    where: { partNumber }
  });

  if (existing) {
    return {
      category: existing.category,
      description: existing.description,
      imageUrl: existing.imageUrl,
      inCatalog: true,
      manufacturer: existing.manufacturer,
      ok: true,
      partNumber,
      quantityOnHand: existing.quantityOnHand,
      sourceName: "inventory-catalog",
      sourceUrl: null
    };
  }

  const enrichment = await lookupPartEnrichment(partNumber);

  if (!enrichment) {
    return {
      description: null,
      error:
        "No internet catalog match yet. Enter description and quantity, then save to add this part to inventory.",
      inCatalog: false,
      ok: true,
      partNumber,
      quantityOnHand: 0,
      sourceName: null,
      sourceUrl: null
    };
  }

  return {
    category: enrichment.category ?? null,
    description: enrichment.description ?? null,
    imageUrl: enrichment.imageUrl ?? null,
    inCatalog: false,
    manufacturer: enrichment.manufacturer ?? null,
    ok: true,
    partNumber,
    quantityOnHand: 0,
    sourceName: enrichment.sourceName,
    sourceUrl: enrichment.sourceUrl ?? null
  };
}
