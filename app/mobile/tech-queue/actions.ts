"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { RoPartStatus } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizePartNumber } from "@/lib/normalizePartNumber";
import {
  ensureInventoryItemForPartNumber,
  lookupPartEnrichment
} from "@/services/partEnrichment";
import type { PartLookupPreview, RecordPartUseFormState } from "./form-state";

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

function readBoolean(formData: FormData, key: string) {
  return formData.get(key) === "on";
}

export async function previewPartLookup(rawPartNumber: string): Promise<PartLookupPreview> {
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
        "No internet catalog match yet. You can type a description and tap Record Used Part to add this part number to inventory.",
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

export async function recordTechnicianPartUse(
  _prevState: RecordPartUseFormState,
  formData: FormData
): Promise<RecordPartUseFormState> {
  try {
    const roId = readInteger(formData, "roId");
    const partNumber = normalizePartNumber(readString(formData, "partNumber"));
    const quantityRequested = Math.max(readInteger(formData, "quantityRequested", 1), 1);

    if (!roId) {
      return {
        error:
          "Select an active repair order first. Create one under Repair Orders if the list is empty.",
        ok: false
      };
    }

    if (!partNumber) {
      return {
        error: "Scan or type a part number before recording usage.",
        ok: false
      };
    }

    const repairOrder = await prisma.repairOrder.findUnique({
      where: { id: roId }
    });

    if (!repairOrder) {
      return {
        error: "That repair order could not be found. Refresh the page and try again.",
        ok: false
      };
    }

    const manualDescription = readOptionalString(formData, "description");
    const session = await getServerSession(authOptions);
    const existingInventory = await prisma.inventory.findUnique({
      where: { partNumber }
    });

    const inventoryItem = await ensureInventoryItemForPartNumber({
      description: manualDescription,
      partNumber
    });

    const isInEms = readBoolean(formData, "isInEms");
    const addedByUser = session?.user?.email ?? "Technician Mobile";
    const hasStock = (inventoryItem?.quantityOnHand ?? 0) > 0;
    const catalogAction = existingInventory ? "matched existing inventory" : "added to inventory catalog";

    await prisma.roPart.create({
      data: {
        roId,
        partNumber,
        description: manualDescription ?? inventoryItem?.description ?? null,
        quantityRequested,
        quantityAllocated: 0,
        costPrice: inventoryItem?.costPrice ?? "0",
        cccListPrice: inventoryItem?.cccListPrice ?? "0",
        status: hasStock ? RoPartStatus.PENDING_STOCK_ALLOCATION : RoPartStatus.NEEDS_ORDERING,
        isInEms,
        isPhysicallyUsed: true,
        addedByUser
      }
    });

    revalidatePath("/mobile/tech-queue");
    revalidatePath("/inventory");
    revalidatePath("/repair-orders");
    revalidatePath("/leakage");

    return {
      message: `Recorded ${partNumber} on ${repairOrder.roNumber}. Part ${catalogAction}${hasStock ? " and queued for stock allocation." : " with zero stock — manager can order from Repair Orders."}`,
      ok: true
    };
  } catch (error) {
    console.error("recordTechnicianPartUse failed:", error);
    return {
      error:
        error instanceof Error
          ? error.message
          : "Unable to record the part. Check your connection and try again.",
      ok: false
    };
  }
}

export async function markPartPhysicallyUsed(formData: FormData) {
  const id = readInteger(formData, "id");

  if (!id) {
    throw new Error("RO part id is required.");
  }

  await prisma.roPart.update({
    where: { id },
    data: {
      isPhysicallyUsed: true,
      addedByUser: readOptionalString(formData, "addedByUser") ?? "Technician Mobile"
    }
  });

  revalidatePath("/mobile/tech-queue");
  revalidatePath("/repair-orders");
  revalidatePath("/leakage");
}
