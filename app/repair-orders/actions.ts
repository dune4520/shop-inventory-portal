"use server";

import { revalidatePath } from "next/cache";
import { RepairOrderStatus, RoPartStatus } from "@prisma/client";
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

function readMoney(formData: FormData, key: string) {
  const value = readString(formData, key);
  return value.length > 0 ? value : "0";
}

function readDate(formData: FormData, key: string) {
  const value = readString(formData, key);
  return value ? new Date(`${value}T00:00:00`) : null;
}

function readBoolean(formData: FormData, key: string) {
  return formData.get(key) === "on";
}

function readRepairOrderStatus(formData: FormData) {
  const value = readString(formData, "status");
  return Object.values(RepairOrderStatus).includes(value as RepairOrderStatus)
    ? (value as RepairOrderStatus)
    : RepairOrderStatus.ACTIVE;
}

function readRoPartStatus(formData: FormData) {
  const value = readString(formData, "status");
  return Object.values(RoPartStatus).includes(value as RoPartStatus)
    ? (value as RoPartStatus)
    : RoPartStatus.PENDING_MATCH;
}

export async function createRepairOrder(formData: FormData) {
  const roNumber = readString(formData, "roNumber");
  const vin = readString(formData, "vin");

  if (!roNumber || !vin) {
    throw new Error("RO number and VIN are required.");
  }

  await prisma.repairOrder.upsert({
    where: { roNumber },
    create: {
      roNumber,
      customerName: readOptionalString(formData, "customerName"),
      vin,
      vehicleYearMakeModel: readOptionalString(formData, "vehicleYearMakeModel"),
      status: readRepairOrderStatus(formData),
      targetCompletionDate: readDate(formData, "targetCompletionDate")
    },
    update: {
      customerName: readOptionalString(formData, "customerName"),
      vin,
      vehicleYearMakeModel: readOptionalString(formData, "vehicleYearMakeModel"),
      status: readRepairOrderStatus(formData),
      targetCompletionDate: readDate(formData, "targetCompletionDate")
    }
  });

  revalidatePath("/repair-orders");
}

export async function updateRepairOrder(formData: FormData) {
  const id = readInteger(formData, "id");

  if (!id) {
    throw new Error("Repair order id is required.");
  }

  const status = readRepairOrderStatus(formData);

  await prisma.repairOrder.update({
    where: { id },
    data: {
      customerName: readOptionalString(formData, "customerName"),
      vin: readString(formData, "vin"),
      vehicleYearMakeModel: readOptionalString(formData, "vehicleYearMakeModel"),
      status,
      targetCompletionDate: readDate(formData, "targetCompletionDate"),
      closedAt: status === RepairOrderStatus.CLOSED ? new Date() : null
    }
  });

  revalidatePath("/repair-orders");
}

export async function addRepairOrderPart(formData: FormData) {
  const roId = readInteger(formData, "roId");
  const partNumber = readString(formData, "partNumber");

  if (!roId || !partNumber) {
    throw new Error("Repair order and part number are required.");
  }

  const manualDescription = readOptionalString(formData, "description");
  const costPrice = readMoney(formData, "costPrice");
  const cccListPrice = readMoney(formData, "cccListPrice");
  const inventoryItem = await ensureInventoryItemForPartNumber({
    cccListPrice,
    costPrice,
    description: manualDescription,
    partNumber
  });

  await prisma.roPart.create({
    data: {
      roId,
      partNumber,
      description: manualDescription ?? inventoryItem?.description ?? null,
      quantityRequested: readInteger(formData, "quantityRequested", 1),
      quantityAllocated: readInteger(formData, "quantityAllocated"),
      costPrice,
      cccListPrice,
      status: readRoPartStatus(formData),
      isInEms: readBoolean(formData, "isInEms"),
      isPhysicallyUsed: readBoolean(formData, "isPhysicallyUsed"),
      addedByUser: readOptionalString(formData, "addedByUser") ?? "Manual Entry"
    }
  });

  revalidatePath("/repair-orders");
  revalidatePath("/inventory");
}

export async function updateRepairOrderPart(formData: FormData) {
  const id = readInteger(formData, "id");

  if (!id) {
    throw new Error("RO part id is required.");
  }

  const status = readRoPartStatus(formData);

  await prisma.roPart.update({
    where: { id },
    data: {
      description: readOptionalString(formData, "description"),
      quantityRequested: readInteger(formData, "quantityRequested", 1),
      quantityAllocated: readInteger(formData, "quantityAllocated"),
      costPrice: readMoney(formData, "costPrice"),
      cccListPrice: readMoney(formData, "cccListPrice"),
      status,
      isInEms: readBoolean(formData, "isInEms"),
      isPhysicallyUsed: readBoolean(formData, "isPhysicallyUsed"),
      purchaseOrderNumber: readOptionalString(formData, "purchaseOrderNumber"),
      procurementSource: readOptionalString(formData, "procurementSource"),
      estimatedDelivery: readDate(formData, "estimatedDelivery"),
      isDelayed: readBoolean(formData, "isDelayed"),
      allocatedAt: status === RoPartStatus.ALLOCATED ? new Date() : null
    }
  });

  revalidatePath("/repair-orders");
}
