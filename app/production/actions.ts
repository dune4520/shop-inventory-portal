"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { NotificationType, RoPartStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { notifyRoles } from "@/services/notifications";

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readInteger(formData: FormData, key: string, defaultValue = 0) {
  const value = Number.parseInt(readString(formData, key), 10);
  return Number.isFinite(value) ? value : defaultValue;
}

function queueRedirect(params: Record<string, string | number>) {
  const searchParams = new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)])
  );
  redirect(`/production?${searchParams.toString()}`);
}

function revalidateQueues() {
  revalidatePath("/production");
  revalidatePath("/inventory");
  revalidatePath("/repair-orders");
  revalidatePath("/ordering");
  revalidatePath("/leakage");
  revalidatePath("/notifications");
}

export async function approveStockAllocation(formData: FormData) {
  const partId = readInteger(formData, "partId");

  if (!partId) {
    queueRedirect({ error: "missing-part" });
  }

  const result = await prisma.$transaction(async (tx) => {
    const roPart = await tx.roPart.findUnique({
      include: {
        repairOrder: true
      },
      where: { id: partId }
    });

    if (!roPart) {
      return { ok: false, reason: "not-found" };
    }

    if (roPart.status !== RoPartStatus.PENDING_STOCK_ALLOCATION) {
      return { ok: false, reason: "not-pending", roNumber: roPart.repairOrder.roNumber };
    }

    const inventoryItem = await tx.inventory.findUnique({
      where: { partNumber: roPart.partNumber }
    });

    if (!inventoryItem || inventoryItem.quantityOnHand < roPart.quantityRequested) {
      await tx.roPart.update({
        where: { id: roPart.id },
        data: {
          quantityAllocated: 0,
          status: RoPartStatus.NEEDS_ORDERING
        }
      });

      return {
        ok: false,
        partNumber: roPart.partNumber,
        reason: "insufficient-stock",
        roNumber: roPart.repairOrder.roNumber
      };
    }

    await tx.inventory.update({
      where: { id: inventoryItem.id },
      data: {
        quantityOnHand: {
          decrement: roPart.quantityRequested
        }
      }
    });

    await tx.roPart.update({
      where: { id: roPart.id },
      data: {
        allocatedAt: new Date(),
        quantityAllocated: roPart.quantityRequested,
        status: RoPartStatus.ALLOCATED
      }
    });

    return {
      ok: true,
      partNumber: roPart.partNumber,
      quantity: roPart.quantityRequested,
      roNumber: roPart.repairOrder.roNumber
    };
  });

  revalidateQueues();

  if (!result.ok) {
    if (result.reason === "insufficient-stock") {
      await notifyRoles([UserRole.PARTS_MANAGER, UserRole.PRODUCTION_MANAGER], {
        actionUrl: "/ordering",
        message: `${result.partNumber ?? "A part"} for ${
          result.roNumber ?? "an RO"
        } did not have enough stock and was moved to Needs Ordering.`,
        title: "Stock allocation needs ordering",
        type: NotificationType.WARNING
      });
    }

    queueRedirect({
      error: result.reason ?? "unknown",
      partNumber: result.partNumber ?? "",
      roNumber: result.roNumber ?? ""
    });
  }

  await notifyRoles([UserRole.PRODUCTION_MANAGER, UserRole.OWNER], {
    actionUrl: "/production",
    message: `${result.quantity ?? ""} ${result.partNumber ?? "part"} was allocated to ${
      result.roNumber ?? "a repair order"
    } and inventory was deducted.`,
    title: "Stock allocation approved",
    type: NotificationType.SUCCESS
  });

  queueRedirect({
    partNumber: result.partNumber ?? "",
    quantity: result.quantity ?? "",
    roNumber: result.roNumber ?? "",
    success: "approved"
  });
}

export async function rejectStockAllocation(formData: FormData) {
  const partId = readInteger(formData, "partId");

  if (!partId) {
    queueRedirect({ error: "missing-part" });
  }

  const roPart = await prisma.roPart.update({
    include: {
      repairOrder: true
    },
    where: { id: partId },
    data: {
      quantityAllocated: 0,
      status: RoPartStatus.NEEDS_ORDERING
    }
  });

  revalidateQueues();
  await notifyRoles([UserRole.PARTS_MANAGER, UserRole.PRODUCTION_MANAGER], {
    actionUrl: "/ordering",
    message: `${roPart.partNumber} for ${roPart.repairOrder.roNumber} was moved to the ordering queue.`,
    title: "Part moved to ordering",
    type: NotificationType.WARNING
  });
  queueRedirect({
    partNumber: roPart.partNumber,
    roNumber: roPart.repairOrder.roNumber,
    success: "rejected"
  });
}
