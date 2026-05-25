"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { RoPartStatus } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureInventoryItemForPartNumber } from "@/services/partEnrichment";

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

export async function recordTechnicianPartUse(formData: FormData) {
  const roId = readInteger(formData, "roId");
  const partNumber = readString(formData, "partNumber");
  const quantityRequested = Math.max(readInteger(formData, "quantityRequested", 1), 1);

  if (!roId || !partNumber) {
    throw new Error("Active repair order and part number are required.");
  }

  const manualDescription = readOptionalString(formData, "description");
  const [session, inventoryItem] = await Promise.all([
    getServerSession(authOptions),
    ensureInventoryItemForPartNumber({
      description: manualDescription,
      partNumber
    })
  ]);

  const isInEms = readBoolean(formData, "isInEms");
  const addedByUser = session?.user?.email ?? "Technician Mobile";
  const hasStock = (inventoryItem?.quantityOnHand ?? 0) > 0;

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
