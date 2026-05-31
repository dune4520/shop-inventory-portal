"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import {
  NotificationType,
  RoPartStatus,
  UserRole,
  VendorInvoiceStatus
} from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { matchParsedInvoiceLines } from "@/services/receivingMatching";
import {
  persistVendorInvoiceFile,
  processVendorInvoiceUpload
} from "@/services/receivingOcr";
import { ensureInventoryItemForPartNumber } from "@/services/partEnrichment";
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
  return formData.get(key) === "on" || formData.get(key) === "true";
}

function readDecimal(formData: FormData, key: string) {
  const value = Number.parseFloat(readString(formData, key));
  return Number.isFinite(value) ? value.toFixed(2) : "0.00";
}

function receivingRedirect(params: Record<string, string | number>) {
  const searchParams = new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)])
  );
  redirect(`/receiving?${searchParams.toString()}`);
}

function reviewRedirect(invoiceId: number, params: Record<string, string | number>) {
  const searchParams = new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)])
  );
  redirect(`/receiving/${invoiceId}?${searchParams.toString()}`);
}

function revalidateReceivingPaths() {
  revalidatePath("/receiving");
  revalidatePath("/inventory");
  revalidatePath("/ordering");
  revalidatePath("/repair-orders");
  revalidatePath("/production");
  revalidatePath("/notifications");
}

async function getActorEmail() {
  const session = await getServerSession(authOptions);
  return session?.user?.email ?? "system";
}

export async function uploadVendorInvoice(formData: FormData) {
  const file = formData.get("invoiceFile");
  const roId = readInteger(formData, "roId") || null;
  const notes = readOptionalString(formData, "notes");

  if (!(file instanceof File) || file.size === 0) {
    receivingRedirect({ error: "missing-file" });
    return;
  }

  const uploadFile = file;
  const buffer = Buffer.from(await uploadFile.arrayBuffer());
  const mimeType = uploadFile.type || "application/octet-stream";

  let processed: Awaited<ReturnType<typeof processVendorInvoiceUpload>>;

  try {
    processed = await processVendorInvoiceUpload({
      buffer,
      fileName: uploadFile.name,
      mimeType
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "OCR processing failed.";
    receivingRedirect({ error: message });
    return;
  }

  const uploadedBy = await getActorEmail();
  const matches = await matchParsedInvoiceLines({
    lines: processed.parsed.lines,
    poNumber: processed.parsed.poNumber,
    roId
  });

  const invoice = await prisma.$transaction(async (tx) => {
    const created = await tx.vendorInvoice.create({
      data: {
        fileMimeType: mimeType,
        fileName: uploadFile.name,
        invoiceDate: processed.parsed.invoiceDate,
        invoiceNumber: processed.parsed.invoiceNumber,
        notes,
        poNumber: processed.parsed.poNumber,
        rawOcrText: processed.rawOcrText,
        roId,
        status: VendorInvoiceStatus.NEEDS_REVIEW,
        uploadedBy,
        vendorName: processed.parsed.vendorName
      }
    });

    if (processed.parsed.lines.length > 0) {
      await tx.vendorInvoiceLine.createMany({
        data: processed.parsed.lines.map((line, index) => ({
          description: line.description,
          isIncluded: true,
          lineNumber: line.lineNumber,
          lineTotal: line.lineTotal,
          matchConfidence: matches[index]?.confidence ?? null,
          matchedRoPartId: matches[index]?.roPartId ?? null,
          partNumber: line.partNumber,
          quantity: line.quantity,
          unitCost: line.unitCost,
          vendorInvoiceId: created.id
        }))
      });
    }

    return created;
  });

  await persistVendorInvoiceFile({
    buffer,
    invoiceId: invoice.id,
    originalName: uploadFile.name
  });

  await prisma.vendorInvoice.update({
    where: { id: invoice.id },
    data: {
      storagePath: `data/receiving/${invoice.id}/${uploadFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`
    }
  });

  revalidateReceivingPaths();
  redirect(`/receiving/${invoice.id}?success=uploaded&lines=${processed.parsed.lines.length}`);
}

export async function updateVendorInvoiceReview(formData: FormData) {
  const invoiceId = readInteger(formData, "invoiceId");

  if (!invoiceId) {
    receivingRedirect({ error: "missing-invoice" });
    return;
  }

  const invoice = await prisma.vendorInvoice.findUnique({
    include: {
      lines: true
    },
    where: { id: invoiceId }
  });

  if (!invoice) {
    receivingRedirect({ error: "not-found" });
    return;
  }

  if (invoice.status !== VendorInvoiceStatus.NEEDS_REVIEW) {
    reviewRedirect(invoiceId, { error: "already-processed" });
    return;
  }

  const roId = readInteger(formData, "roId") || null;

  await prisma.$transaction(async (tx) => {
    await tx.vendorInvoice.update({
      where: { id: invoiceId },
      data: {
        invoiceDate: readOptionalString(formData, "invoiceDate")
          ? new Date(`${readString(formData, "invoiceDate")}T00:00:00`)
          : null,
        invoiceNumber: readOptionalString(formData, "invoiceNumber"),
        notes: readOptionalString(formData, "notes"),
        poNumber: readOptionalString(formData, "poNumber"),
        roId,
        vendorName: readOptionalString(formData, "vendorName")
      }
    });

    for (const line of invoice.lines) {
      const prefix = `line-${line.id}-`;
      const matchedRoPartId = readInteger(formData, `${prefix}matchedRoPartId`) || null;

      await tx.vendorInvoiceLine.update({
        where: { id: line.id },
        data: {
          description: readOptionalString(formData, `${prefix}description`),
          isIncluded: readBoolean(formData, `${prefix}isIncluded`),
          lineTotal: readDecimal(formData, `${prefix}lineTotal`),
          matchedRoPartId: matchedRoPartId || null,
          matchConfidence: matchedRoPartId ? "manual" : null,
          partNumber: readString(formData, `${prefix}partNumber`) || line.partNumber,
          quantity: Math.max(1, readInteger(formData, `${prefix}quantity`) || line.quantity),
          unitCost: readDecimal(formData, `${prefix}unitCost`)
        }
      });
    }
  });

  revalidateReceivingPaths();
  reviewRedirect(invoiceId, { success: "saved" });
}

export async function approveVendorInvoice(formData: FormData) {
  const invoiceId = readInteger(formData, "invoiceId");

  if (!invoiceId) {
    receivingRedirect({ error: "missing-invoice" });
    return;
  }

  const approvedBy = await getActorEmail();

  const invoicePreview = await prisma.vendorInvoice.findUnique({
    include: {
      lines: {
        where: {
          isIncluded: true
        },
        orderBy: {
          lineNumber: "asc"
        }
      },
      repairOrder: true
    },
    where: { id: invoiceId }
  });

  if (!invoicePreview) {
    reviewRedirect(invoiceId, { error: "not-found" });
    return;
  }

  if (invoicePreview.status !== VendorInvoiceStatus.NEEDS_REVIEW) {
    reviewRedirect(invoiceId, { error: "already-processed" });
    return;
  }

  if (invoicePreview.lines.length === 0) {
    reviewRedirect(invoiceId, { error: "no-lines" });
    return;
  }

  for (const line of invoicePreview.lines) {
    const partNumber = line.partNumber.trim().toUpperCase();
    if (!partNumber) {
      continue;
    }

    await ensureInventoryItemForPartNumber({
      costPrice: line.unitCost.toFixed(2),
      description: line.description,
      partNumber
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    const invoice = await tx.vendorInvoice.findUnique({
      include: {
        lines: {
          where: {
            isIncluded: true
          },
          orderBy: {
            lineNumber: "asc"
          }
        },
        repairOrder: true
      },
      where: { id: invoiceId }
    });

    if (!invoice) {
      return { ok: false as const, reason: "not-found" };
    }

    if (invoice.status !== VendorInvoiceStatus.NEEDS_REVIEW) {
      return { ok: false as const, reason: "already-processed" };
    }

    if (invoice.lines.length === 0) {
      return { ok: false as const, reason: "no-lines" };
    }

    const postedLines: Array<{ partNumber: string; quantity: number }> = [];

    for (const line of invoice.lines) {
      const partNumber = line.partNumber.trim().toUpperCase();

      if (!partNumber) {
        continue;
      }

      const inventoryItem = await tx.inventory.findUnique({
        where: { partNumber }
      });

      if (!inventoryItem) {
        return {
          ok: false as const,
          partNumber,
          reason: "inventory-create-failed"
        };
      }

      await tx.inventory.update({
        where: { id: inventoryItem.id },
        data: {
          costPrice: line.unitCost,
          quantityOnHand: {
            increment: line.quantity
          }
        }
      });

      if (line.matchedRoPartId) {
        const roPart = await tx.roPart.findUnique({
          where: { id: line.matchedRoPartId }
        });

        if (roPart) {
          await tx.roPart.update({
            where: { id: roPart.id },
            data: {
              carrierStatus: "Arrived",
              isDelayed: false,
              quantityAllocated: Math.max(roPart.quantityAllocated, line.quantity),
              status: RoPartStatus.ARRIVED
            }
          });
        }
      }

      await tx.vendorInvoiceLine.update({
        where: { id: line.id },
        data: {
          postedAt: new Date()
        }
      });

      postedLines.push({
        partNumber,
        quantity: line.quantity
      });
    }

    await tx.vendorInvoice.update({
      where: { id: invoice.id },
      data: {
        approvedAt: new Date(),
        approvedBy,
        status: VendorInvoiceStatus.APPROVED
      }
    });

    return {
      invoiceNumber: invoice.invoiceNumber,
      ok: true as const,
      postedLines,
      roNumber: invoice.repairOrder?.roNumber ?? null,
      vendorName: invoice.vendorName
    };
  });

  revalidateReceivingPaths();

  if (!result.ok) {
    reviewRedirect(invoiceId, { error: result.reason ?? "unknown" });
    return;
  }

  await notifyRoles([UserRole.PARTS_MANAGER, UserRole.PRODUCTION_MANAGER, UserRole.OWNER], {
    actionUrl: `/receiving/${invoiceId}`,
    message: `${result.postedLines.length} line(s) from ${
      result.vendorName ?? "a vendor invoice"
    } were received into inventory${result.roNumber ? ` for ${result.roNumber}` : ""}.`,
    title: "Vendor invoice received",
    type: NotificationType.SUCCESS
  });

  reviewRedirect(invoiceId, {
    posted: result.postedLines.length,
    success: "approved"
  });
}

export async function rejectVendorInvoice(formData: FormData) {
  const invoiceId = readInteger(formData, "invoiceId");
  const rejectedReason = readOptionalString(formData, "rejectedReason");

  if (!invoiceId) {
    receivingRedirect({ error: "missing-invoice" });
    return;
  }

  const invoice = await prisma.vendorInvoice.findUnique({
    where: { id: invoiceId }
  });

  if (!invoice) {
    receivingRedirect({ error: "not-found" });
    return;
  }

  if (invoice.status !== VendorInvoiceStatus.NEEDS_REVIEW) {
    reviewRedirect(invoiceId, { error: "already-processed" });
    return;
  }

  await prisma.vendorInvoice.update({
    where: { id: invoiceId },
    data: {
      rejectedReason,
      status: VendorInvoiceStatus.REJECTED
    }
  });

  revalidateReceivingPaths();
  reviewRedirect(invoiceId, { success: "rejected" });
}
