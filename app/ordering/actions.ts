"use server";

import { revalidatePath } from "next/cache";
import { NotificationType, RoPartStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { notifyRoles } from "@/services/notifications";

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readOptionalString(formData: FormData, key: string) {
  const value = readString(formData, key);
  return value.length > 0 ? value : null;
}

function readInteger(formData: FormData, key: string) {
  const value = Number.parseInt(readString(formData, key), 10);
  return Number.isFinite(value) ? value : 0;
}

function readBoolean(formData: FormData, key: string) {
  return formData.get(key) === "on";
}

function readDate(formData: FormData, key: string) {
  const value = readString(formData, key);
  return value ? new Date(`${value}T00:00:00`) : null;
}

function readOrderStatus(formData: FormData) {
  const value = readString(formData, "status");
  const allowedStatuses: RoPartStatus[] = [
    RoPartStatus.NEEDS_ORDERING,
    RoPartStatus.ORDERED,
    RoPartStatus.ARRIVED
  ];

  return allowedStatuses.includes(value as RoPartStatus)
    ? (value as RoPartStatus)
    : RoPartStatus.NEEDS_ORDERING;
}

export async function updateOrderingQueueItem(formData: FormData) {
  const id = readInteger(formData, "id");

  if (!id) {
    throw new Error("RO part id is required.");
  }

  const updatedPart = await prisma.roPart.update({
    include: {
      repairOrder: true
    },
    where: { id },
    data: {
      carrierStatus: readOptionalString(formData, "carrierStatus") ?? "Ordered",
      estimatedDelivery: readDate(formData, "estimatedDelivery"),
      isDelayed: readBoolean(formData, "isDelayed"),
      procurementSource: readOptionalString(formData, "procurementSource"),
      purchaseOrderNumber: readOptionalString(formData, "purchaseOrderNumber"),
      status: readOrderStatus(formData)
    }
  });

  revalidatePath("/ordering");
  revalidatePath("/repair-orders");
  revalidatePath("/notifications");

  if (updatedPart.isDelayed) {
    await notifyRoles([UserRole.PRODUCTION_MANAGER, UserRole.ESTIMATOR], {
      actionUrl: "/ordering",
      message: `${updatedPart.partNumber} for ${updatedPart.repairOrder.roNumber} is marked delayed.`,
      title: "Part delay warning",
      type: NotificationType.ALERT
    });
  }
}

export async function markOrderingQueueItem(formData: FormData) {
  const id = readInteger(formData, "id");
  const status = readOrderStatus(formData);

  if (!id) {
    throw new Error("RO part id is required.");
  }

  const updatedPart = await prisma.roPart.update({
    include: {
      repairOrder: true
    },
    where: { id },
    data: {
      status,
      carrierStatus: status === RoPartStatus.ARRIVED ? "Arrived" : "Ordered",
      isDelayed: status === RoPartStatus.ARRIVED ? false : undefined
    }
  });

  revalidatePath("/ordering");
  revalidatePath("/repair-orders");
  revalidatePath("/notifications");

  await notifyRoles([UserRole.PRODUCTION_MANAGER, UserRole.ESTIMATOR], {
    actionUrl: "/ordering",
    message: `${updatedPart.partNumber} for ${updatedPart.repairOrder.roNumber} is now ${status === RoPartStatus.ARRIVED ? "arrived" : "ordered"}.`,
    title: status === RoPartStatus.ARRIVED ? "Part arrived" : "Part ordered",
    type: status === RoPartStatus.ARRIVED ? NotificationType.SUCCESS : NotificationType.INFO
  });
}
