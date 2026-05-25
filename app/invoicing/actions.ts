"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { InvoiceStatus, NotificationType, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { syncInvoiceToQuickBooks } from "@/services/quickBooks";
import { notifyRoles } from "@/services/notifications";

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readInteger(formData: FormData, key: string) {
  const value = Number.parseInt(readString(formData, key), 10);
  return Number.isFinite(value) ? value : 0;
}

function redirectWith(params: Record<string, string | number>) {
  const searchParams = new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)])
  );
  redirect(`/invoicing?${searchParams.toString()}`);
}

function revalidateInvoices() {
  revalidatePath("/invoicing");
  revalidatePath("/repair-orders");
  revalidatePath("/notifications");
}

export async function createInvoiceFromRepairOrder(formData: FormData) {
  const roId = readInteger(formData, "roId");

  if (!roId) {
    redirectWith({ error: "missing-ro" });
  }

  const repairOrder = await prisma.repairOrder.findUnique({
    include: {
      parts: {
        orderBy: [{ createdAt: "asc" }]
      }
    },
    where: { id: roId }
  });

  if (!repairOrder) {
    return redirectWith({ error: "ro-not-found" });
  }

  const invoiceNumber = `RO-${repairOrder.roNumber}`;
  const invoiceLines = repairOrder.parts
    .filter((part) => part.quantityRequested > 0)
    .map((part) => {
      const quantity = part.quantityRequested;
      const unitPrice = part.cccListPrice;
      const amount = quantity * Number(unitPrice);

      return {
        amount: amount.toFixed(2),
        description: part.description,
        partNumber: part.partNumber,
        quantity,
        roPartId: part.id,
        unitPrice
      };
    });
  const subtotal = invoiceLines.reduce((total, line) => total + Number(line.amount), 0);

  if (invoiceLines.length === 0) {
    redirectWith({ error: "no-parts", roNumber: repairOrder.roNumber });
  }

  const invoice = await prisma.$transaction(async (tx) => {
    const existingInvoice = await tx.invoice.findUnique({
      where: { invoiceNumber }
    });

    if (existingInvoice) {
      await tx.invoiceLine.deleteMany({
        where: { invoiceId: existingInvoice.id }
      });

      return tx.invoice.update({
        where: { id: existingInvoice.id },
        data: {
          customerName: repairOrder.customerName,
          errorMessage: null,
          lines: {
            create: invoiceLines
          },
          roId: repairOrder.id,
          status: InvoiceStatus.READY,
          subtotal: subtotal.toFixed(2),
          taxAmount: "0",
          total: subtotal.toFixed(2)
        }
      });
    }

    return tx.invoice.create({
      data: {
        customerName: repairOrder.customerName,
        invoiceNumber,
        lines: {
          create: invoiceLines
        },
        roId: repairOrder.id,
        status: InvoiceStatus.READY,
        subtotal: subtotal.toFixed(2),
        taxAmount: "0",
        total: subtotal.toFixed(2)
      }
    });
  });

  revalidateInvoices();
  redirectWith({
    invoiceId: invoice.id,
    invoiceNumber,
    success: "created"
  });
}

export async function syncInvoiceWithQuickBooks(formData: FormData) {
  const invoiceId = readInteger(formData, "invoiceId");

  if (!invoiceId) {
    redirectWith({ error: "missing-invoice" });
  }

  const invoice = await prisma.invoice.findUnique({
    include: {
      lines: true,
      repairOrder: true
    },
    where: { id: invoiceId }
  });

  if (!invoice) {
    return redirectWith({ error: "invoice-not-found" });
  }

  try {
    const synced = await syncInvoiceToQuickBooks(invoice);

    await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        errorMessage: null,
        qbCustomerId: synced.customer.Id,
        qbInvoiceId: synced.invoice.Id,
        qbLastSyncAt: new Date(),
        qbSyncToken: synced.invoice.SyncToken ?? null,
        status: InvoiceStatus.SYNCED
      }
    });

    await notifyRoles([UserRole.OWNER, UserRole.ESTIMATOR], {
      actionUrl: "/invoicing",
      message: `${invoice.invoiceNumber} synced to QuickBooks invoice ${synced.invoice.Id}.`,
      title: "QuickBooks invoice synced",
      type: NotificationType.SUCCESS
    });

    revalidateInvoices();
    redirectWith({
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      success: "synced"
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown QuickBooks sync error";

    await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        errorMessage: message,
        status: InvoiceStatus.ERROR
      }
    });

    await notifyRoles([UserRole.OWNER], {
      actionUrl: "/invoicing",
      message: `${invoice.invoiceNumber} failed QuickBooks sync: ${message}`,
      title: "QuickBooks sync failed",
      type: NotificationType.ALERT
    });

    revalidateInvoices();
    redirectWith({
      error: "quickbooks-sync",
      invoiceId: invoice.id
    });
  }
}
