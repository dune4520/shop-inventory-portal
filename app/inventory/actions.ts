"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { applyInventoryEnrichment } from "@/services/partEnrichment";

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

export async function saveInventoryItem(formData: FormData) {
  const partNumber = readString(formData, "partNumber");

  if (!partNumber) {
    throw new Error("Part number is required.");
  }

  await prisma.inventory.upsert({
    where: { partNumber },
    create: {
      partNumber,
      description: readOptionalString(formData, "description"),
      manufacturer: readOptionalString(formData, "manufacturer"),
      category: readOptionalString(formData, "category"),
      vinPrefix: readOptionalString(formData, "vinPrefix"),
      binLocation: readOptionalString(formData, "binLocation"),
      quantityOnHand: readInteger(formData, "quantityOnHand"),
      reorderPoint: readInteger(formData, "reorderPoint"),
      costPrice: readMoney(formData, "costPrice"),
      cccListPrice: readMoney(formData, "cccListPrice"),
      imageUrl: readOptionalString(formData, "imageUrl")
    },
    update: {
      description: readOptionalString(formData, "description"),
      manufacturer: readOptionalString(formData, "manufacturer"),
      category: readOptionalString(formData, "category"),
      vinPrefix: readOptionalString(formData, "vinPrefix"),
      binLocation: readOptionalString(formData, "binLocation"),
      quantityOnHand: readInteger(formData, "quantityOnHand"),
      reorderPoint: readInteger(formData, "reorderPoint"),
      costPrice: readMoney(formData, "costPrice"),
      cccListPrice: readMoney(formData, "cccListPrice"),
      imageUrl: readOptionalString(formData, "imageUrl")
    }
  });

  await applyInventoryEnrichment(partNumber);

  revalidatePath("/inventory");
}

export async function updateInventoryItem(formData: FormData) {
  const id = readInteger(formData, "id");

  if (!id) {
    throw new Error("Inventory id is required.");
  }

  const item = await prisma.inventory.update({
    where: { id },
    data: {
      description: readOptionalString(formData, "description"),
      manufacturer: readOptionalString(formData, "manufacturer"),
      category: readOptionalString(formData, "category"),
      vinPrefix: readOptionalString(formData, "vinPrefix"),
      binLocation: readOptionalString(formData, "binLocation"),
      quantityOnHand: readInteger(formData, "quantityOnHand"),
      reorderPoint: readInteger(formData, "reorderPoint"),
      costPrice: readMoney(formData, "costPrice"),
      cccListPrice: readMoney(formData, "cccListPrice"),
      imageUrl: readOptionalString(formData, "imageUrl")
    }
  });

  await applyInventoryEnrichment(item.partNumber);

  revalidatePath("/inventory");
}

export async function enrichInventoryItem(formData: FormData) {
  const partNumber = readString(formData, "partNumber");

  if (!partNumber) {
    throw new Error("Part number is required.");
  }

  await applyInventoryEnrichment(partNumber);

  revalidatePath("/inventory");
}
